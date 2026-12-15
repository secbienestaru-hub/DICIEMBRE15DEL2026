import "dotenv/config";
import { randomUUID } from "node:crypto";
import express from "express";
import packageJson from "../package.json";
import session from "express-session";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { z } from "zod";
import { config, featureFlags, isDemoMode, isGuestDemoMode } from "./config";
import { pool } from "./db";
import { appRouter } from "./routers";
import { createContext } from "./trpc";
import passport from "./auth/passport";
import { consumeOAuthState, getOAuthStartRedirect, isAllowedDevelopmentLoopbackOrigin, isAppOrigin, issueOAuthState } from "./auth/oauth-state";
import { sessionStore } from "./db/session-store";
import { hashPassword, verifyPassword } from "./auth/password";
import { getAdminTwoFactorStep } from "./auth/admin-two-factor-flow";
import { getSafeOAuthErrorCode } from "./auth/oauth-error-code";
import {
  createRecoveryCodes, createTotpSecret, createTotpUri, decryptTotpSecret,
  encryptTotpSecret, hashRecoveryCode, matchesRecoveryCode, verifyTotp
} from "./auth/totp";
import { writeAudit } from "./db/audit";
import { expireReservations } from "./domain/reservations";
import { expireWaitlistOffers } from "./domain/waitlist";
import { hasPermission, isCalendarDate, roles, type Role } from "../shared/domain";
import { manualPaymentProvider, paymentMethodValues, type PaymentMethod } from "../shared/payment-methods";
import { moneyCentsToDecimal, parseMoneyToCents, sumMoneyToCents } from "../shared/finance";
import { bankAccountSettingFields, parseBankAccountSettings } from "./payments/bank-account";
import { isValidPaymentQrImage, paymentQrMimeTypes } from "./payments/qr-image";
import { canViewEventsNewsEntry } from "../shared/events-news";
import { createFoodCreditKey, isEligibleFoodCreditStudent } from "./domain/food-credits";
import {
  foodCreditDocumentMaxBytes, foodCreditDocumentExtension,
  isFoodCreditDocumentMimeType, isValidFoodCreditDocument, sanitizeFoodCreditDocumentName
} from "./domain/food-credit-evidence";
import type { AuthUser } from "./trpc";
import { scanBufferWithClamAV } from "./security/attachment-validation";

const app = express();

type WeatherSnapshot = {
  location: { name: string; region: string | null; country: string; latitude: number; longitude: number };
  current: {
    temperatureC: number;
    feelsLikeC: number;
    humidityPercent: number;
    windKmh: number;
    weatherCode: number;
    precipitationProbabilityPercent: number | null;
    observedAt: string;
  };
  fetchedAt: string;
  source: "Open-Meteo";
};

const weatherCache = new Map<string, { snapshot: WeatherSnapshot; expiresAt: number }>();
const weatherCacheLifetimeMs = 5 * 60 * 1000;

async function rollbackSafely(connection: Awaited<ReturnType<typeof pool.getConnection>>, operation: string): Promise<boolean> {
  try {
    await connection.rollback();
    return true;
  } catch (error) {
    connection.destroy();
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "UNKNOWN";
    console.error(JSON.stringify({
      level: "ERROR", event: "transaction_rollback_failed", operation,
      errorType: error instanceof Error ? error.name : "UnknownError", code
    }));
    return false;
  }
}

app.disable("x-powered-by");
app.set("trust proxy", config.NODE_ENV === "production" ? 1 : false);
app.use((_req, res, next) => {
  const requestId = randomUUID();
  res.locals.requestId = requestId;
  res.setHeader("X-Request-ID", requestId);
  next();
});
app.use((req, res, next) => {
  const socket = req.socket;
  const handleSocketError = (error: NodeJS.ErrnoException) => {
    if (error.code === "ECONNRESET" || error.code === "EPIPE") return;
    console.error(JSON.stringify({
      level: "ERROR", event: "client_socket_error", errorType: error.name, code: error.code ?? "UNKNOWN"
    }));
  };
  socket.once("error", handleSocketError);
  res.once("finish", () => socket.off("error", handleSocketError));
  next();
});
app.use(helmet({
  contentSecurityPolicy: config.NODE_ENV === "production" ? {
    directives: {
      defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "blob:"], connectSrc: ["'self'"], objectSrc: ["'none'"],
      frameAncestors: ["'none'"], baseUri: ["'self'"], formAction: ["'self'"]
    }
  } : false,
  crossOriginEmbedderPolicy: false
}));
app.use(cors({
  origin: (origin, callback) => {
    callback(null, origin && isAllowedOrigin(origin) ? origin : false);
  },
  credentials: true
}));
app.use(express.json({ limit: "64kb" }));
app.use(session({
  name: "unca.sid",
  secret: config.SESSION_SECRET,
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 12 * 60 * 60 * 1000
  }
}));
app.use(passport.initialize());
app.use(passport.session());
app.use((req, _res, next) => {
  const user = req.user as AuthUser | undefined;
  if (user) {
    const lastActivity = Date.parse(req.session.sessionLastActivityAt ?? "");
    if (Number.isFinite(lastActivity) && Date.now() - lastActivity > sessionIdleLifetimeMs) {
      req.logout((logoutError) => {
        if (logoutError) return next(logoutError);
        req.session.destroy((sessionError) => {
          if (sessionError) return next(sessionError);
          _res.clearCookie("unca.sid", { httpOnly: true, sameSite: "lax", secure: config.NODE_ENV === "production" });
          _res.status(401).json({ error: "SESSION_IDLE_TIMEOUT" });
        });
      });
      return;
    }
    const agent = req.get("user-agent") ?? "";
    const address = req.ip ?? "";
    const normalizedAddress = address.startsWith("::ffff:") ? address.slice(7) : address;
    const ipv4 = normalizedAddress.match(/^(?:\d{1,3}\.){3}\d{1,3}$/);
    const ipv6Prefix = normalizedAddress.split("::")[0]?.split(":").filter(Boolean).slice(0, 4).join(":") ?? "";
    const device = /Android|iPhone|iPad|Mobile/i.test(agent)
      ? "Móvil"
      : /Windows/i.test(agent)
        ? "Windows"
        : /Macintosh|Mac OS/i.test(agent)
          ? "Mac"
          : /Linux/i.test(agent)
            ? "Linux"
            : "Dispositivo";
    const browser = /Edg\//i.test(agent)
      ? "Edge"
      : /Firefox\//i.test(agent)
        ? "Firefox"
        : /Chrome\//i.test(agent)
          ? "Chrome"
          : /Safari\//i.test(agent)
            ? "Safari"
            : "Navegador";
    req.session.sessionDevice = `${device} · ${browser}`;
    req.session.sessionUserAgent = agent.slice(0, 500);
    req.session.sessionIpPartial = ipv4
      ? `${normalizedAddress.split(".").slice(0, 3).join(".")}.0/24`
      : normalizedAddress === "::1"
        ? "IPv6 local"
        : ipv6Prefix
          ? `${ipv6Prefix}::/64`
          : "No disponible";
    req.session.sessionCreatedAt ??= new Date().toISOString();
    req.session.sessionLastActivityAt = new Date().toISOString();
  }
  next();
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Demasiados intentos. Esperá unos minutos antes de volver a intentar." }
});
const bookingLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false
});
const ticketValidationLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false
});
const cashReceiptVerificationLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false
});
const accountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Demasiados intentos. Esperá unos minutos antes de volver a intentar." }
});
const carouselUploadLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Se alcanzó el límite temporal de cargas de fotos." }
});
const profilePhotoUploadLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false
});
const foodCreditDocumentUploadLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 6,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Se alcanzó el límite temporal de solicitudes de crédito con documentación." }
});
const foodCreditDocumentBodyParser = express.raw({
  type: () => true,
  limit: foodCreditDocumentMaxBytes
});
const parseFoodCreditDocumentBody: express.RequestHandler = (req, res, next) => {
  foodCreditDocumentBodyParser(req, res, (error) => {
    if (error && typeof error === "object" && "status" in error && error.status === 413) {
      return res.status(413).json({ error: "El documento no puede superar los 5 MB." });
    }
    return next(error);
  });
};
const weatherLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Se alcanzó el límite temporal de consultas meteorológicas. Intentá nuevamente más tarde." }
});

const privilegedRoles: Role[] = ["ADMINISTRADOR_LOCAL", "SUPERVISOR"];
const twoFactorPendingLifetimeMs = 10 * 60 * 1000;
const sessionIdleLifetimeMs = 30 * 60 * 1000;

function saveSession(req: express.Request): Promise<void> {
  return new Promise((resolve, reject) => req.session.save((error) => error ? reject(error) : resolve()));
}

function regenerateSession(req: express.Request): Promise<void> {
  return new Promise((resolve, reject) => req.session.regenerate((error) => error ? reject(error) : resolve()));
}

function loginUser(req: express.Request, user: AuthUser): Promise<void> {
  return new Promise((resolve, reject) => req.logIn(user, (error) => error ? reject(error) : resolve()));
}

function toAuthUser(row: import("mysql2").RowDataPacket): AuthUser {
  return {
    id: String(row.id),
    email: String(row.email),
    dni: row.dni ? String(row.dni) : null,
    matriculaUniversitaria: row.matriculaUniversitaria ? String(row.matriculaUniversitaria) : null,
    carrera: row.carrera ? String(row.carrera) : null,
    phone: row.phone ? String(row.phone) : null,
    firstName: String(row.firstName),
    lastName: String(row.lastName),
    role: row.role as Role,
    status: row.status,
    isDemo: Boolean(row.isDemo),
    twoFactorEnabled: Boolean(row.twoFactorEnabled),
    twoFactorVerified: false
  };
}

async function getMfaUser(userId: string) {
  const [rows] = await pool.execute<import("mysql2").RowDataPacket[]>(
    `SELECT id, email, role, status, password_hash AS passwordHash,
            totp_secret AS totpSecret, totp_enabled_at AS totpEnabledAt,
            totp_last_used_step AS totpLastUsedStep, totp_recovery_codes AS totpRecoveryCodes
     FROM users WHERE id = ? LIMIT 1`,
    [userId]
  );
  return rows[0];
}

function mfaUserId(req: express.Request): string | null {
  const sessionUserId = req.session.pendingTwoFactorUserId;
  if (sessionUserId && (req.session.pendingTwoFactorExpiresAt ?? 0) > Date.now()) return sessionUserId;
  const user = req.user as AuthUser | undefined;
  if (user?.twoFactorVerified) return null;
  return user && privilegedRoles.includes(user.role) ? user.id : null;
}

async function beginTwoFactorChallenge(req: express.Request, userId: string, primaryAuthVerified = false): Promise<void> {
  await regenerateSession(req);
  req.session.pendingTwoFactorUserId = userId;
  req.session.pendingTwoFactorExpiresAt = Date.now() + twoFactorPendingLifetimeMs;
  req.session.adminPrimaryAuthVerified = primaryAuthVerified;
  await saveSession(req);
}

async function completeAuthentication(req: express.Request, user: AuthUser): Promise<void> {
  await regenerateSession(req);
  await loginUser(req, user);
  req.session.twoFactorVerified = privilegedRoles.includes(user.role) && user.twoFactorEnabled;
  req.session.adminPrimaryAuthVerified = false;
  if (req.session.twoFactorVerified) await saveSession(req);
}

app.get("/auth/google", authLimiter, (req, res, next) => {
  if (!config.GOOGLE_CLIENT_ID || !config.GOOGLE_CLIENT_SECRET) {
    return res.status(503).send("Google OAuth todavía no está configurado.");
  }
  const requestOrigin = req.get("origin") ?? req.get("referer") ?? req.get("x-forwarded-host") ?? req.hostname;
  const canonicalLoginUrl = getOAuthStartRedirect(requestOrigin, config.APP_URL);
  if (canonicalLoginUrl) return res.redirect(302, canonicalLoginUrl);
  const issued = issueOAuthState(req.session.oauthStates);
  req.session.oauthStates = issued.states;
  req.session.save((error) => {
    if (error) return next(error);
    passport.authenticate("google", { scope: ["profile", "email"], state: issued.state })(req, res, next);
  });
});
app.get("/auth/google/callback", authLimiter, (req, res, next) => {
  if (!config.GOOGLE_CLIENT_ID || !config.GOOGLE_CLIENT_SECRET) {
    return res.status(503).send("Google OAuth todavía no está configurado.");
  }
  const actualState = typeof req.query.state === "string" ? req.query.state : "";
  const consumed = consumeOAuthState(req.session.oauthStates, actualState);
  if (!consumed.matched) {
    console.warn(JSON.stringify({
      level: "WARN", event: "oauth_state_rejected", reason: consumed.reason
    }));
    const message = consumed.reason === "expired"
      ? "El intento de inicio de sesión venció. Volvé al Comedor e iniciá sesión nuevamente."
      : "La validación de seguridad del inicio de sesión falló. Volvé al Comedor e intentá nuevamente.";
    return res.status(403).send(message);
  }
  req.session.oauthStates = consumed.states;
  req.session.save((saveError) => {
    if (saveError) return next(saveError);
    passport.authenticate("google", { failureRedirect: `${config.APP_URL}/?auth=error`, session: true }, (error: Error | null, user: AuthUser | false) => {
      if (error) {
        const oauthErrorCode = getSafeOAuthErrorCode(error);
        console.error(JSON.stringify({
          level: "ERROR", event: "oauth_callback", errorType: error.name,
          oauthErrorCode
        }));
        const authResult = oauthErrorCode === "invalid_client" ? "oauth-config" : "error";
        return res.redirect(`${config.APP_URL}/?auth=${authResult}`);
      }
      if (!user) return res.redirect(`${config.APP_URL}/?auth=error`);
      const pendingGuest = user.status === "PENDING" && user.role === "INVITADO_ESPECIAL";
      if (user.status !== "ACTIVE" && !pendingGuest) return res.redirect(`${config.APP_URL}/?auth=pending`);
      const finish = !privilegedRoles.includes(user.role)
        ? completeAuthentication(req, user)
        : beginTwoFactorChallenge(req, user.id, true);
      void finish.then(() => res.redirect(config.APP_URL)).catch((loginError: Error) => {
        console.error(JSON.stringify({ level: "ERROR", event: "oauth_session", errorType: loginError.name }));
        res.redirect(`${config.APP_URL}/?auth=error`);
      });
    })(req, res, next);
  });
});

function isAllowedOrigin(origin: string): boolean {
  if (isAppOrigin(origin, config.APP_URL)) return true;
  if (config.NODE_ENV === "production") return false;
  if (isAllowedDevelopmentLoopbackOrigin(origin, config.APP_URL)) return true;
  return false;
}

const sameOrigin = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const origin = req.get("origin");
  if (origin && !isAllowedOrigin(origin)) return res.status(403).json({ error: "Origen no permitido." });
  next();
};
app.get("/auth/2fa/status", async (req, res, next) => {
  const userId = mfaUserId(req);
  if (!userId) return res.json({ step: null });
  try {
    const user = await getMfaUser(userId);
    if (!user || user.status !== "ACTIVE" || !privilegedRoles.includes(user.role as Role)) {
      return res.status(401).json({ error: "Iniciá sesión nuevamente." });
    }
    const step = getAdminTwoFactorStep({
      passwordConfigured: Boolean(user.passwordHash),
      primaryAuthVerified: req.session.adminPrimaryAuthVerified === true,
      totpEnabled: Boolean(user.totpEnabledAt)
    });
    if (step === "password" || step === "password-setup") {
      return res.json({ step, requiresTotp: Boolean(user.totpEnabledAt) });
    }
    if (step === "verify") return res.json({ step });
    if (!req.session.totpSetupSecret || (req.session.totpSetupExpiresAt ?? 0) <= Date.now()) {
      req.session.totpSetupSecret = createTotpSecret();
      req.session.totpSetupExpiresAt = Date.now() + twoFactorPendingLifetimeMs;
      await saveSession(req);
    }
    return res.json({
      step: "enroll",
      setupSecret: req.session.totpSetupSecret,
      otpauthUrl: createTotpUri(req.session.totpSetupSecret, String(user.email)),
      accountLabel: String(user.email)
    });
  } catch (error) {
    next(error);
  }
});
app.post("/auth/2fa/password", sameOrigin, accountLimiter, async (req, res, next) => {
  const parsed = z.object({ password: z.string().min(1).max(128) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Ingresá tu contraseña administrativa." });
  const userId = req.session.pendingTwoFactorUserId;
  if (!userId || (req.session.pendingTwoFactorExpiresAt ?? 0) <= Date.now()) {
    return res.status(401).json({ error: "La sesión de acceso venció. Iniciá sesión nuevamente." });
  }
  try {
    const user = await getMfaUser(userId);
    if (!user || user.status !== "ACTIVE" || !privilegedRoles.includes(user.role as Role)) {
      return res.status(401).json({ error: "Iniciá sesión nuevamente." });
    }
    if (!user.passwordHash || !await verifyPassword(parsed.data.password, String(user.passwordHash))) {
      const connection = await pool.getConnection();
      try {
        await writeAudit(connection, {
          actorId: userId, action: "ADMIN_PASSWORD_LOGIN_FAILED", resourceType: "USER", resourceId: userId, outcome: "DENIED"
        });
      } finally {
        connection.release();
      }
      return res.status(401).json({ error: "La contraseña no es correcta." });
    }
    req.session.adminPrimaryAuthVerified = true;
    await saveSession(req);
    const connection = await pool.getConnection();
    try {
      await writeAudit(connection, {
        actorId: userId, action: "ADMIN_PASSWORD_LOGIN_VERIFIED", resourceType: "USER", resourceId: userId
      });
    } finally {
      connection.release();
    }
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});
app.post("/auth/2fa/password-setup", sameOrigin, accountLimiter, async (req, res, next) => {
  const parsed = z.object({
    password: z.string().min(12).max(128),
    code: z.string().trim().min(6).max(32).optional()
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "La contraseña debe tener entre 12 y 128 caracteres." });
  const userId = req.session.pendingTwoFactorUserId;
  if (!userId || (req.session.pendingTwoFactorExpiresAt ?? 0) <= Date.now()) {
    return res.status(401).json({ error: "La sesión de acceso venció. Iniciá sesión nuevamente." });
  }
  let connection: Awaited<ReturnType<typeof pool.getConnection>> | undefined;
  let transactionCommitted = false;
  try {
    const passwordHash = await hashPassword(parsed.data.password);
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [rows] = await connection.execute<import("mysql2").RowDataPacket[]>(
      `SELECT role, status, password_hash AS passwordHash, totp_secret AS totpSecret,
              totp_enabled_at AS totpEnabledAt, totp_last_used_step AS totpLastUsedStep,
              totp_recovery_codes AS totpRecoveryCodes
       FROM users WHERE id = ? FOR UPDATE`,
      [userId]
    );
    const user = rows[0];
    if (!user || user.status !== "ACTIVE" || !privilegedRoles.includes(user.role as Role)) {
      await connection.rollback();
      return res.status(401).json({ error: "Iniciá sesión nuevamente." });
    }
    if (user.passwordHash) {
      await connection.rollback();
      return res.status(409).json({ error: "La contraseña administrativa ya está configurada." });
    }
    if (user.totpEnabledAt) {
      if (!parsed.data.code || !user.totpSecret) {
        await connection.rollback();
        return res.status(400).json({ error: "Ingresá el código vigente de la app autenticadora de Comedor." });
      }
      const secret = decryptTotpSecret(String(user.totpSecret), config.TOTP_ENCRYPTION_SECRET);
      const usedStep = verifyTotp(secret, parsed.data.code);
      let recoveryCodes: string[] = [];
      if (Array.isArray(user.totpRecoveryCodes)) recoveryCodes = user.totpRecoveryCodes.map(String);
      else if (typeof user.totpRecoveryCodes === "string") recoveryCodes = JSON.parse(user.totpRecoveryCodes) as string[];
      const recoveryIndex = usedStep === null
        ? recoveryCodes.findIndex((hash) => matchesRecoveryCode(parsed.data.code!, hash, config.TOTP_ENCRYPTION_SECRET))
        : -1;
      if ((usedStep === null && recoveryIndex < 0) ||
          (usedStep !== null && usedStep <= Number(user.totpLastUsedStep ?? -1))) {
        await writeAudit(connection, {
          actorId: userId, action: "ADMIN_PASSWORD_SETUP_FAILED", resourceType: "USER", resourceId: userId, outcome: "DENIED"
        });
        await connection.commit();
        return res.status(401).json({ error: "El código no es válido o ya fue utilizado." });
      }
      if (usedStep !== null) {
        await connection.execute("UPDATE users SET totp_last_used_step = ? WHERE id = ?", [usedStep, userId]);
      } else {
        recoveryCodes.splice(recoveryIndex, 1);
        await connection.execute("UPDATE users SET totp_recovery_codes = ? WHERE id = ?", [JSON.stringify(recoveryCodes), userId]);
      }
    }
    await connection.execute("UPDATE users SET password_hash = ? WHERE id = ? AND password_hash IS NULL", [passwordHash, userId]);
    await writeAudit(connection, {
      actorId: userId, action: "ADMIN_PASSWORD_ENROLLED", resourceType: "USER", resourceId: userId
    });
    await connection.commit();
    transactionCommitted = true;
    if (user.totpEnabledAt) {
      const [userRows] = await pool.execute<import("mysql2").RowDataPacket[]>(
        `SELECT id, email, dni, matricula_universitaria AS matriculaUniversitaria, carrera, phone,
                first_name AS firstName, last_name AS lastName, role, status,
                is_demo AS isDemo, (totp_enabled_at IS NOT NULL) AS twoFactorEnabled
         FROM users WHERE id = ?`,
        [userId]
      );
      if (!userRows[0]) return res.status(401).json({ error: "Iniciá sesión nuevamente." });
      await completeAuthentication(req, toAuthUser(userRows[0]));
      return res.json({ success: true });
    }
    req.session.adminPrimaryAuthVerified = true;
    await saveSession(req);
    return res.json({ success: true });
  } catch (error) {
    if (connection && !transactionCommitted) await connection.rollback();
    return next(error);
  } finally {
    connection?.release();
  }
});
app.post("/auth/2fa/password-reset", sameOrigin, accountLimiter, async (req, res, next) => {
  const parsed = z.object({
    password: z.string().min(12).max(128),
    code: z.string().trim().min(6).max(32)
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Ingresá una contraseña de 12 a 128 caracteres y tu código de Comedor." });
  const userId = req.session.pendingTwoFactorUserId;
  if (!userId || (req.session.pendingTwoFactorExpiresAt ?? 0) <= Date.now()) {
    return res.status(401).json({ error: "La sesión de acceso venció. Iniciá sesión nuevamente." });
  }
  let connection: Awaited<ReturnType<typeof pool.getConnection>> | undefined;
  let transactionCommitted = false;
  try {
    const passwordHash = await hashPassword(parsed.data.password);
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [rows] = await connection.execute<import("mysql2").RowDataPacket[]>(
      `SELECT role, status, password_hash AS passwordHash, totp_secret AS totpSecret,
              totp_enabled_at AS totpEnabledAt, totp_last_used_step AS totpLastUsedStep,
              totp_recovery_codes AS totpRecoveryCodes
       FROM users WHERE id = ? FOR UPDATE`,
      [userId]
    );
    const user = rows[0];
    if (!user || user.status !== "ACTIVE" || !privilegedRoles.includes(user.role as Role)) {
      await connection.rollback();
      return res.status(401).json({ error: "Iniciá sesión nuevamente." });
    }
    if (!user.passwordHash || !user.totpEnabledAt || !user.totpSecret) {
      await connection.rollback();
      return res.status(409).json({ error: "La cuenta no tiene una contraseña y verificación en dos pasos configuradas." });
    }
    const secret = decryptTotpSecret(String(user.totpSecret), config.TOTP_ENCRYPTION_SECRET);
    const usedStep = verifyTotp(secret, parsed.data.code);
    let recoveryCodes: string[] = [];
    if (Array.isArray(user.totpRecoveryCodes)) recoveryCodes = user.totpRecoveryCodes.map(String);
    else if (typeof user.totpRecoveryCodes === "string") recoveryCodes = JSON.parse(user.totpRecoveryCodes) as string[];
    const recoveryIndex = usedStep === null
      ? recoveryCodes.findIndex((hash) => matchesRecoveryCode(parsed.data.code, hash, config.TOTP_ENCRYPTION_SECRET))
      : -1;
    if ((usedStep === null && recoveryIndex < 0) ||
        (usedStep !== null && usedStep <= Number(user.totpLastUsedStep ?? -1))) {
      await writeAudit(connection, {
        actorId: userId, action: "ADMIN_PASSWORD_RESET_FAILED", resourceType: "USER", resourceId: userId, outcome: "DENIED"
      });
      await connection.commit();
      transactionCommitted = true;
      return res.status(401).json({ error: "El código no es válido o ya fue utilizado." });
    }
    if (usedStep !== null) {
      await connection.execute("UPDATE users SET totp_last_used_step = ? WHERE id = ?", [usedStep, userId]);
    } else {
      recoveryCodes.splice(recoveryIndex, 1);
      await connection.execute("UPDATE users SET totp_recovery_codes = ? WHERE id = ?", [JSON.stringify(recoveryCodes), userId]);
    }
    await connection.execute("UPDATE users SET password_hash = ? WHERE id = ?", [passwordHash, userId]);
    await writeAudit(connection, {
      actorId: userId, action: "ADMIN_PASSWORD_RESET", resourceType: "USER", resourceId: userId
    });
    await connection.commit();
    transactionCommitted = true;
    const [userRows] = await pool.execute<import("mysql2").RowDataPacket[]>(
      `SELECT id, email, dni, matricula_universitaria AS matriculaUniversitaria, carrera, phone,
              first_name AS firstName, last_name AS lastName, role, status,
              is_demo AS isDemo, (totp_enabled_at IS NOT NULL) AS twoFactorEnabled
       FROM users WHERE id = ?`,
      [userId]
    );
    if (!userRows[0]) return res.status(401).json({ error: "Iniciá sesión nuevamente." });
    await completeAuthentication(req, toAuthUser(userRows[0]));
    return res.json({ success: true });
  } catch (error) {
    if (connection && !transactionCommitted) await connection.rollback();
    return next(error);
  } finally {
    connection?.release();
  }
});
app.post("/auth/2fa/enroll", sameOrigin, accountLimiter, async (req, res, next) => {
  const parsed = z.object({ code: z.string().trim().regex(/^\d{6}$/) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Ingresá el código de seis dígitos de tu app autenticadora." });
  const userId = mfaUserId(req);
  if (!userId) return res.status(401).json({ error: "La sesión de configuración venció. Iniciá sesión nuevamente." });
  let mfaUser: Awaited<ReturnType<typeof getMfaUser>>;
  try {
    mfaUser = await getMfaUser(userId);
  } catch (error) {
    return next(error);
  }
  if (!mfaUser || mfaUser.status !== "ACTIVE" || !privilegedRoles.includes(mfaUser.role as Role)) {
    return res.status(401).json({ error: "Iniciá sesión nuevamente." });
  }
  if (!req.session.adminPrimaryAuthVerified) {
    return res.status(403).json({ error: "Completá primero la autenticación de tu cuenta." });
  }
  if (!req.session.totpSetupSecret || (req.session.totpSetupExpiresAt ?? 0) <= Date.now()) {
    return res.status(400).json({ error: "La configuración venció. Actualizá la página para generar un nuevo código QR." });
  }
  const acceptedStep = verifyTotp(req.session.totpSetupSecret, parsed.data.code);
  if (acceptedStep === null) return res.status(400).json({ error: "El código no es válido o venció. Revisá la hora del dispositivo e intentá nuevamente." });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<import("mysql2").RowDataPacket[]>(
      "SELECT role, status, totp_enabled_at AS totpEnabledAt FROM users WHERE id = ? FOR UPDATE",
      [userId]
    );
    const row = rows[0];
    if (!row || row.status !== "ACTIVE" || !privilegedRoles.includes(row.role as Role)) {
      await connection.rollback();
      return res.status(401).json({ error: "Iniciá sesión nuevamente." });
    }
    if (row.totpEnabledAt) {
      await connection.rollback();
      return res.status(409).json({ error: "La verificación en dos pasos ya está configurada." });
    }
    const recoveryCodes = createRecoveryCodes();
    await connection.execute(
      `UPDATE users
       SET totp_secret = ?, totp_enabled_at = CURRENT_TIMESTAMP, totp_last_used_step = ?,
           totp_recovery_codes = ?
       WHERE id = ?`,
      [
        encryptTotpSecret(req.session.totpSetupSecret, config.TOTP_ENCRYPTION_SECRET),
        acceptedStep,
        JSON.stringify(recoveryCodes.map((code) => hashRecoveryCode(code, config.TOTP_ENCRYPTION_SECRET))),
        userId
      ]
    );
    await writeAudit(connection, {
      actorId: userId, action: "MFA_ENROLLED", resourceType: "USER", resourceId: userId
    });
    await connection.commit();
    const [userRows] = await pool.execute<import("mysql2").RowDataPacket[]>(
      `SELECT id, email, dni, matricula_universitaria AS matriculaUniversitaria, carrera, phone,
              first_name AS firstName, last_name AS lastName, role, status,
              is_demo AS isDemo, (totp_enabled_at IS NOT NULL) AS twoFactorEnabled
       FROM users WHERE id = ?`,
      [userId]
    );
    await completeAuthentication(req, toAuthUser(userRows[0]!));
    return res.json({ success: true, recoveryCodes });
  } catch (error) {
    await connection.rollback();
    return next(error);
  } finally {
    connection.release();
  }
});
app.post("/auth/2fa/verify", sameOrigin, accountLimiter, async (req, res, next) => {
  const parsed = z.object({ code: z.string().trim().min(6).max(32) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Ingresá un código válido de tu app o de recuperación." });
  const userId = req.session.pendingTwoFactorUserId ?? mfaUserId(req);
  if (!userId) return res.status(401).json({ error: "La sesión de verificación venció. Iniciá sesión nuevamente." });
  if (!req.session.adminPrimaryAuthVerified) {
    return res.status(403).json({ error: "Completá primero la autenticación de tu cuenta." });
  }
  const connection = await pool.getConnection();
  let authenticated = false;
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<import("mysql2").RowDataPacket[]>(
      `SELECT role, status, totp_secret AS totpSecret, totp_enabled_at AS totpEnabledAt,
              totp_last_used_step AS totpLastUsedStep, totp_recovery_codes AS totpRecoveryCodes
       FROM users WHERE id = ? FOR UPDATE`,
      [userId]
    );
    const user = rows[0];
    if (!user || user.status !== "ACTIVE" || !privilegedRoles.includes(user.role as Role)) {
      await connection.rollback();
      return res.status(401).json({ error: "Iniciá sesión nuevamente." });
    }
    if (!user.totpEnabledAt || !user.totpSecret) {
      await connection.rollback();
      return res.status(409).json({ error: "La cuenta debe completar la configuración en dos pasos." });
    }
    const secret = decryptTotpSecret(String(user.totpSecret), config.TOTP_ENCRYPTION_SECRET);
    const usedStep = verifyTotp(secret, parsed.data.code);
    let recoveryCodes: string[] = [];
    if (Array.isArray(user.totpRecoveryCodes)) recoveryCodes = user.totpRecoveryCodes.map(String);
    else if (typeof user.totpRecoveryCodes === "string") recoveryCodes = JSON.parse(user.totpRecoveryCodes) as string[];
    const recoveryIndex = usedStep === null
      ? recoveryCodes.findIndex((hash) => matchesRecoveryCode(parsed.data.code, hash, config.TOTP_ENCRYPTION_SECRET))
      : -1;
    if (usedStep === null && recoveryIndex < 0) {
      await writeAudit(connection, {
        actorId: userId, action: "MFA_LOGIN_FAILED", resourceType: "USER", resourceId: userId, outcome: "DENIED"
      });
      await connection.commit();
      return res.status(401).json({ error: "El código no es válido o ya fue utilizado." });
    }
    if (usedStep !== null && usedStep <= Number(user.totpLastUsedStep ?? -1)) {
      await writeAudit(connection, {
        actorId: userId, action: "MFA_LOGIN_FAILED", resourceType: "USER", resourceId: userId, outcome: "DENIED"
      });
      await connection.commit();
      return res.status(401).json({ error: "El código ya fue utilizado. Esperá el siguiente código e intentá nuevamente." });
    }
    if (usedStep !== null) {
      await connection.execute(
        "UPDATE users SET totp_last_used_step = ?, last_login_at = CURRENT_TIMESTAMP WHERE id = ?",
        [usedStep, userId]
      );
    } else {
      recoveryCodes.splice(recoveryIndex, 1);
      await connection.execute(
        "UPDATE users SET totp_recovery_codes = ?, last_login_at = CURRENT_TIMESTAMP WHERE id = ?",
        [JSON.stringify(recoveryCodes), userId]
      );
    }
    await writeAudit(connection, {
      actorId: userId,
      action: usedStep === null ? "MFA_RECOVERY_USED" : "MFA_LOGIN_VERIFIED",
      resourceType: "USER",
      resourceId: userId
    });
    await connection.commit();
    authenticated = true;
  } catch (error) {
    await connection.rollback();
    return next(error);
  } finally {
    connection.release();
  }
  if (!authenticated) return res.status(401).json({ error: "No se pudo verificar el acceso." });
  try {
    const [userRows] = await pool.execute<import("mysql2").RowDataPacket[]>(
      `SELECT id, email, dni, matricula_universitaria AS matriculaUniversitaria, carrera, phone,
              first_name AS firstName, last_name AS lastName, role, status,
              is_demo AS isDemo, (totp_enabled_at IS NOT NULL) AS twoFactorEnabled
       FROM users WHERE id = ?`,
      [userId]
    );
    if (!userRows[0]) return res.status(401).json({ error: "Iniciá sesión nuevamente." });
    await completeAuthentication(req, toAuthUser(userRows[0]));
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});
app.post("/auth/register", sameOrigin, (_req, res) => res.status(410).json({ error: "El registro se realiza mediante Google y validación institucional." }));
app.post("/auth/login", sameOrigin, accountLimiter, async (req, res, next) => {
  const parsed = z.object({
    identifier: z.string().trim().min(1).max(254),
    password: z.string().min(1).max(128)
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Ingresá tu correo o usuario administrativo y contraseña." });
  try {
    const identifier = parsed.data.identifier.trim().toLowerCase();
    const [rows] = await pool.execute<import("mysql2").RowDataPacket[]>(
      `SELECT id, email, dni, matricula_universitaria AS matriculaUniversitaria, carrera, phone,
              first_name AS firstName, last_name AS lastName, role, status,
              is_demo AS isDemo, password_hash AS passwordHash, (totp_enabled_at IS NOT NULL) AS twoFactorEnabled
       FROM users
       WHERE status = 'ACTIVE' AND role IN ('ADMINISTRADOR_LOCAL','SUPERVISOR')
         AND (LOWER(email) = ? OR LOWER(username) = ?)
       LIMIT 1`,
      [identifier, identifier]
    );
    const account = rows[0];
    if (account?.isDemo && !isDemoMode) {
      const connection = await pool.getConnection();
      try {
        await writeAudit(connection, {
          actorId: null,
          action: "login.failed",
          resourceType: "authentication",
          outcome: "DENIED",
          metadata: { knownAccount: false }
        });
      } finally {
        connection.release();
      }
      return res.status(401).json({ error: "Usuario o contraseña incorrectos." });
    }
    if (!account?.passwordHash || !await verifyPassword(parsed.data.password, String(account.passwordHash))) {
      const connection = await pool.getConnection();
      try {
        await writeAudit(connection, {
          actorId: null,
          action: "login.failed",
          resourceType: "authentication",
          outcome: "DENIED",
          metadata: { knownAccount: Boolean(account?.passwordHash) }
        });
      } finally {
        connection.release();
      }
      return res.status(401).json({ error: "Usuario o contraseña incorrectos." });
    }
    const user = toAuthUser(account);
    if (privilegedRoles.includes(user.role)) {
      await beginTwoFactorChallenge(req, user.id);
      req.session.adminPrimaryAuthVerified = true;
      await saveSession(req);
      const connection = await pool.getConnection();
      try {
        await writeAudit(connection, {
          actorId: user.id, action: "ADMIN_PASSWORD_LOGIN_VERIFIED", resourceType: "USER", resourceId: user.id
        });
      } finally {
        connection.release();
      }
      return res.json({ twoFactorRequired: true });
    }
    await completeAuthentication(req, user);
    return res.json({ success: true });
  } catch (error) {
    next(error);
  }
});
app.post("/auth/demo", sameOrigin, authLimiter, async (req, res, next) => {
  if (!isDemoMode) return res.status(404).json({ error: "Ruta no disponible." });
  const parsed = z.object({ role: z.enum(roles) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Rol demo no válido." });
  try {
    const [rows] = await pool.execute<import("mysql2").RowDataPacket[]>(
      `SELECT id, email, dni, matricula_universitaria AS matriculaUniversitaria, carrera, phone,
              first_name AS firstName, last_name AS lastName, role, status,
              is_demo AS isDemo, (totp_enabled_at IS NOT NULL) AS twoFactorEnabled
       FROM users WHERE role = ? AND is_demo = 1 AND status = 'ACTIVE' LIMIT 1`,
      [parsed.data.role]
    );
    if (!rows[0]) return res.status(404).json({ error: "No hay un usuario demo de ese rol. Ejecutá npm run db:seed con DEMO_MODE=true." });
    const user = toAuthUser(rows[0]);
    if (privilegedRoles.includes(user.role)) {
      await beginTwoFactorChallenge(req, user.id);
      return res.json({ twoFactorRequired: true });
    }
    await completeAuthentication(req, user);
    return res.json({ success: true });
  } catch (error) {
    next(error);
  }
});
app.post("/auth/demo/guest", sameOrigin, authLimiter, async (req, res, next) => {
  if (!isGuestDemoMode) return res.status(404).json({ error: "Ruta no disponible." });
  try {
    const [rows] = await pool.execute<import("mysql2").RowDataPacket[]>(
      `SELECT id, email, dni, matricula_universitaria AS matriculaUniversitaria, carrera, phone,
              first_name AS firstName, last_name AS lastName, role, status,
              is_demo AS isDemo, (totp_enabled_at IS NOT NULL) AS twoFactorEnabled
       FROM users WHERE role = 'INVITADO_ESPECIAL' AND is_demo = 1 AND status = 'ACTIVE' LIMIT 1`
    );
    if (!rows[0]) return res.status(404).json({ error: "No hay cuenta demo de invitado. Ejecutá npm run db:seed con DEMO_GUEST_MODE=true." });
    await completeAuthentication(req, toAuthUser(rows[0]));
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

app.post("/auth/logout", sameOrigin, (req, res, next) => {
  req.logout((error) => {
    if (error) return next(error);
    req.session.destroy((sessionError) => {
      if (sessionError) return next(sessionError);
      res.clearCookie("unca.sid", { httpOnly: true, sameSite: "lax", secure: config.NODE_ENV === "production" });
      res.status(204).end();
    });
  });
});

app.get("/api/profile/photo", async (req, res, next) => {
  const user = req.user as AuthUser | undefined;
  if (!user || user.status !== "ACTIVE" || (privilegedRoles.includes(user.role) && (!user.twoFactorEnabled || !req.session.twoFactorVerified))) {
    return res.status(404).end();
  }
  try {
    const [rows] = await pool.execute<import("mysql2").RowDataPacket[]>(
      "SELECT mime_type AS mimeType, image_data AS imageData FROM profile_photos WHERE user_id = ? LIMIT 1",
      [user.id]
    );
    const photo = rows[0];
    if (!photo) return res.status(204).end();
    if (!Buffer.isBuffer(photo.imageData)) return res.status(404).end();
    res.setHeader("Content-Type", String(photo.mimeType));
    res.setHeader("Content-Length", photo.imageData.length);
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.status(200).send(photo.imageData);
  } catch (error) {
    return next(error);
  }
});

app.get("/api/payments/bank-qr", async (req, res, next) => {
  const user = req.user as AuthUser | undefined;
  if (!user || user.status !== "ACTIVE" || (privilegedRoles.includes(user.role) && (!user.twoFactorEnabled || !req.session.twoFactorVerified))) {
    return res.status(404).end();
  }
  try {
    const [rows] = await pool.execute<import("mysql2").RowDataPacket[]>(
      "SELECT mime_type AS mimeType, image_data AS imageData FROM payment_qr_assets WHERE id = 'nacion' LIMIT 1"
    );
    const qr = rows[0];
    if (!qr || !Buffer.isBuffer(qr.imageData) || !paymentQrMimeTypes.includes(String(qr.mimeType) as (typeof paymentQrMimeTypes)[number])) {
      return res.status(404).end();
    }
    res.setHeader("Content-Type", String(qr.mimeType));
    res.setHeader("Content-Length", qr.imageData.length);
    res.setHeader("Content-Disposition", "inline");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.status(200).send(qr.imageData);
  } catch (error) {
    return next(error);
  }
});

app.post(
  "/api/payments/bank-qr",
  sameOrigin,
  profilePhotoUploadLimiter,
  express.raw({ type: [...paymentQrMimeTypes], limit: "1mb" }),
  async (req, res, next) => {
    const user = req.user as AuthUser | undefined;
    if (!user || user.status !== "ACTIVE") return res.status(401).json({ error: "Iniciá sesión para continuar." });
    if (!hasPermission(user.role, "settings:manage") || !user.twoFactorEnabled || !req.session.twoFactorVerified) {
      return res.status(403).json({ error: "Solo un Supervisor con verificación en dos pasos puede configurar el QR bancario." });
    }
    const mimeType = req.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
    const image = req.body;
    if (!Buffer.isBuffer(image) || image.length === 0 || !isValidPaymentQrImage(image, mimeType)) {
      return res.status(415).json({ error: "El archivo debe ser un QR oficial en formato PNG, JPEG o WebP válido." });
    }

    let connection: Awaited<ReturnType<typeof pool.getConnection>> | undefined;
    let transactionStarted = false;
    try {
      connection = await pool.getConnection();
      await connection.beginTransaction();
      transactionStarted = true;
      await connection.execute(
        `INSERT INTO payment_qr_assets (id, mime_type, image_data, updated_by)
         VALUES ('nacion', ?, ?, ?)
         ON DUPLICATE KEY UPDATE mime_type = VALUES(mime_type), image_data = VALUES(image_data),
           updated_by = VALUES(updated_by), updated_at = CURRENT_TIMESTAMP`,
        [mimeType, image, user.id]
      );
      await writeAudit(connection, {
        actorId: user.id, action: "payment.bank_qr_updated", resourceType: "payment_account", resourceId: "nacion",
        metadata: { mimeType, bytes: image.length }
      });
      await connection.commit();
      transactionStarted = false;
      return res.status(201).json({ success: true });
    } catch (error) {
      if (transactionStarted && connection && !(await rollbackSafely(connection, "payment.bank_qr_update"))) connection = undefined;
      return next(error);
    } finally {
      connection?.release();
    }
  }
);

app.delete("/api/payments/bank-qr", sameOrigin, async (req, res, next) => {
  const user = req.user as AuthUser | undefined;
  if (!user || user.status !== "ACTIVE") return res.status(401).json({ error: "Iniciá sesión para continuar." });
  if (!hasPermission(user.role, "settings:manage") || !user.twoFactorEnabled || !req.session.twoFactorVerified) {
    return res.status(403).json({ error: "Solo un Supervisor con verificación en dos pasos puede configurar el QR bancario." });
  }
  let connection: Awaited<ReturnType<typeof pool.getConnection>> | undefined;
  let transactionStarted = false;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;
    await connection.execute("DELETE FROM payment_qr_assets WHERE id = 'nacion'");
    await writeAudit(connection, {
      actorId: user.id, action: "payment.bank_qr_removed", resourceType: "payment_account", resourceId: "nacion"
    });
    await connection.commit();
    transactionStarted = false;
    return res.status(200).json({ success: true });
  } catch (error) {
    if (transactionStarted && connection && !(await rollbackSafely(connection, "payment.bank_qr_remove"))) connection = undefined;
    return next(error);
  } finally {
    connection?.release();
  }
});

app.post(
  "/api/profile/photo",
  sameOrigin,
  profilePhotoUploadLimiter,
  express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "5mb" }),
  async (req, res, next) => {
    const user = req.user as AuthUser | undefined;
    if (!user || user.status !== "ACTIVE") return res.status(401).json({ error: "Iniciá sesión para continuar." });
    if (privilegedRoles.includes(user.role) && (!user.twoFactorEnabled || !req.session.twoFactorVerified)) {
      return res.status(403).json({ error: "Configurá la verificación en dos pasos para continuar." });
    }

    const mimeType = req.get("content-type")?.split(";")[0]?.trim().toLowerCase();
    const image = req.body;
    if (!Buffer.isBuffer(image) || image.length === 0) {
      return res.status(400).json({ error: "Seleccioná una imagen PNG, JPEG o WebP de hasta 5 MB." });
    }
    if (mimeType !== "image/jpeg" && mimeType !== "image/png" && mimeType !== "image/webp") {
      return res.status(415).json({ error: "El formato debe ser PNG, JPEG o WebP." });
    }
    const isPng = mimeType === "image/png" && image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const isJpeg = mimeType === "image/jpeg" && image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff;
    const isWebp = mimeType === "image/webp" && image.toString("ascii", 0, 4) === "RIFF" && image.toString("ascii", 8, 12) === "WEBP";
    if (!isPng && !isJpeg && !isWebp) {
      return res.status(415).json({ error: "El contenido no coincide con una imagen PNG, JPEG o WebP válida." });
    }
    const malwareScan = await scanBufferWithClamAV({
      data: image,
      clamScanPath: config.CLAMSCAN_PATH,
      databasePath: config.CLAMAV_DATABASE_PATH
    });
    if (malwareScan.status !== "CLEAN") {
      return res.status(422).json({
        error: malwareScan.status === "INFECTED"
          ? "ClamAV detectó una amenaza. La comprobación fue rechazada."
          : "No fue posible completar el análisis antimalware. La comprobación quedó rechazada."
      });
    }

    let connection: Awaited<ReturnType<typeof pool.getConnection>> | undefined;
    let transactionStarted = false;
    try {
      connection = await pool.getConnection();
      await connection.beginTransaction();
      transactionStarted = true;
      await connection.execute(
        `INSERT INTO profile_photos (user_id, mime_type, image_data) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE mime_type = VALUES(mime_type), image_data = VALUES(image_data)`,
        [user.id, mimeType, image]
      );
      await writeAudit(connection, {
        actorId: user.id, action: "profile.photo_updated", resourceType: "user", resourceId: user.id,
        metadata: { mimeType, bytes: image.length }
      });
      await connection.commit();
      transactionStarted = false;
      return res.status(201).json({ success: true });
    } catch (error) {
      if (transactionStarted && connection && !(await rollbackSafely(connection, "profile.photo_update"))) connection = undefined;
      return next(error);
    } finally {
      connection?.release();
    }
  }
);

app.post(
  "/api/food-credits/request",
  sameOrigin,
  foodCreditDocumentUploadLimiter,
  parseFoodCreditDocumentBody,
  async (req, res, next) => {
    const user = req.user as AuthUser | undefined;
    if (!user || user.status !== "ACTIVE") return res.status(401).json({ error: "Iniciá sesión para continuar." });
    if (privilegedRoles.includes(user.role) && (!user.twoFactorEnabled || !req.session.twoFactorVerified)) {
      return res.status(403).json({ error: "Configurá la verificación en dos pasos para continuar." });
    }
    if (user.role !== "ALUMNO") return res.status(403).json({ error: "Solo los estudiantes pueden solicitar créditos de comida." });

    const encodedMetadata = req.get("x-food-credit-metadata");
    if (!encodedMetadata || encodedMetadata.length > 4096 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encodedMetadata)) {
      return res.status(400).json({ error: "No se pudieron validar los datos de la solicitud." });
    }

    let metadataValue: unknown;
    try {
      const metadataBytes = Buffer.from(encodedMetadata, "base64");
      if (metadataBytes.toString("base64") !== encodedMetadata) {
        return res.status(400).json({ error: "No se pudieron validar los datos de la solicitud." });
      }
      metadataValue = JSON.parse(metadataBytes.toString("utf8"));
    } catch {
      return res.status(400).json({ error: "No se pudieron validar los datos de la solicitud." });
    }

    const metadata = z.object({
      amount: z.number().int().min(1).max(2000),
      reason: z.string().trim().max(500).optional(),
      serviceDate: z.string().refine(isCalendarDate).optional(),
      fileName: z.string().trim().min(1).max(180)
    }).strict().safeParse(metadataValue);
    if (!metadata.success) return res.status(400).json({ error: "Revisá el monto, la fecha y el motivo de la solicitud." });

    const mimeType = req.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
    if (!isFoodCreditDocumentMimeType(mimeType)) {
      return res.status(415).json({ error: "Adjuntá una imagen PNG, JPEG o WebP, un PDF o un DOCX." });
    }
    const file = req.body;
    if (!Buffer.isBuffer(file) || file.length === 0) {
      return res.status(400).json({ error: "El archivo está vacío o supera el límite de 5 MB." });
    }
    if (file.length > foodCreditDocumentMaxBytes) {
      return res.status(413).json({ error: "El documento no puede superar los 5 MB." });
    }
    if (!isValidFoodCreditDocument(file, mimeType)) {
      return res.status(415).json({ error: "El contenido no coincide con un archivo válido del formato seleccionado." });
    }
    const malwareScan = await scanBufferWithClamAV({
      data: file,
      clamScanPath: config.CLAMSCAN_PATH,
      databasePath: config.CLAMAV_DATABASE_PATH
    });
    if (malwareScan.status !== "CLEAN") {
      return res.status(422).json({
        error: malwareScan.status === "INFECTED"
          ? "ClamAV detectó una amenaza. El archivo fue rechazado."
          : "No fue posible completar el análisis antimalware. El archivo quedó rechazado."
      });
    }

    try {
      const [scholarshipRows] = await pool.execute<import("mysql2").RowDataPacket[]>(
        `SELECT scholarship_type AS scholarshipType
         FROM scholarships
         WHERE user_id = ? AND status = 'APROBADA'
         ORDER BY valid_from DESC, created_at DESC LIMIT 1`,
        [user.id]
      );
      const scholarshipType = scholarshipRows[0]?.scholarshipType == null
        ? "SIN_BECA"
        : String(scholarshipRows[0].scholarshipType);
      if (!isEligibleFoodCreditStudent(user.role, scholarshipType)) {
        return res.status(403).json({ error: "Tu perfil no tiene crédito de comida habilitado." });
      }

      const serviceDate = metadata.data.serviceDate ??
        new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
      const creditKey = createFoodCreditKey(user.id, serviceDate);
      const requestId = randomUUID();
      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const [existing] = await connection.execute<import("mysql2").RowDataPacket[]>(
          "SELECT id FROM food_credit_requests WHERE credit_key = ? FOR UPDATE",
          [creditKey]
        );
        if (existing.length) {
          await connection.rollback();
          transactionStarted = false;
          return res.status(409).json({ error: "Ese crédito de comida ya fue registrado." });
        }

        const fileName = sanitizeFoodCreditDocumentName(metadata.data.fileName, mimeType);
        await connection.execute(
          `INSERT INTO food_credit_requests
           (id, user_id, service_date, amount, reason, credit_key, status)
           VALUES (?, ?, ?, ?, ?, ?, 'PENDIENTE')`,
          [requestId, user.id, serviceDate, metadata.data.amount, metadata.data.reason || null, creditKey]
        );
        await connection.execute(
          `INSERT INTO food_credit_evidence
           (request_id, uploaded_by, file_name, mime_type, file_size, file_data)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [requestId, user.id, fileName, mimeType, file.length, file]
        );
        await connection.execute(
          "INSERT INTO notifications (id, user_id, title, body) VALUES (?, ?, ?, ?)",
          [randomUUID(), user.id, "Solicitud de crédito de comida", "Tu solicitud y documentación quedaron pendientes de revisión por el Supervisor. Serás notificado cuando se resuelva."]
        );
        await writeAudit(connection, {
          actorId: user.id,
          action: "food_credit.request",
          resourceType: "food_credit_request",
          resourceId: requestId,
          metadata: { amount: metadata.data.amount, scholarshipType, creditKey, evidenceMimeType: mimeType, evidenceBytes: file.length }
        });
        await connection.commit();
        transactionStarted = false;
        return res.status(201).json({ id: requestId, status: "PENDIENTE" });
      } catch (error) {
        if (transactionStarted) await rollbackSafely(connection, "food_credit_request");
        if (typeof error === "object" && error !== null && "code" in error && error.code === "ER_DUP_ENTRY") {
          return res.status(409).json({ error: "Ese crédito de comida ya fue registrado." });
        }
        throw error;
      } finally {
        connection.release();
      }
    } catch (error) {
      return next(error);
    }
  }
);

app.get("/api/food-credits/:requestId/evidence", async (req, res, next) => {
  const user = req.user as AuthUser | undefined;
  if (!user || user.status !== "ACTIVE") return res.status(401).json({ error: "Iniciá sesión para continuar." });
  if (privilegedRoles.includes(user.role) && (!user.twoFactorEnabled || !req.session.twoFactorVerified)) {
    return res.status(403).json({ error: "Configurá la verificación en dos pasos para continuar." });
  }
  const requestId = req.params.requestId;
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(requestId)) {
    return res.status(404).json({ error: "El documento no está disponible." });
  }

  try {
    const [rows] = await pool.execute<import("mysql2").RowDataPacket[]>(
      `SELECT fce.file_data AS fileData, fce.mime_type AS mimeType, fcr.user_id AS userId
       FROM food_credit_evidence fce
       INNER JOIN food_credit_requests fcr ON fcr.id = fce.request_id
       WHERE fce.request_id = ? LIMIT 1`,
      [requestId]
    );
    const evidence = rows[0];
    const isOwner = evidence && user.role === "ALUMNO" && String(evidence.userId) === user.id;
    const canReview = hasPermission(user.role, "scholarships:manage");
    if (!evidence || (!isOwner && !canReview) || !Buffer.isBuffer(evidence.fileData)) {
      return res.status(404).json({ error: "El documento no está disponible." });
    }
    const mimeType = String(evidence.mimeType);
    const extension = foodCreditDocumentExtension(mimeType);
    if (!extension) return res.status(404).json({ error: "El documento no está disponible." });

    res.setHeader("Content-Type", mimeType);
    res.setHeader("Content-Length", evidence.fileData.length);
    res.setHeader("Content-Disposition", `attachment; filename="documentacion-creditos-${requestId}${extension}"`);
    res.setHeader("Cache-Control", "private, no-store, max-age=0");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
    res.setHeader("Referrer-Policy", "no-referrer");
    return res.status(200).send(evidence.fileData);
  } catch (error) {
    return next(error);
  }
});

app.post(
  "/api/payments/proof",
  sameOrigin,
  profilePhotoUploadLimiter,
  express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "5mb" }),
  async (req, res, next) => {
    const user = req.user as AuthUser | undefined;
    if (!user || user.status !== "ACTIVE") return res.status(401).json({ error: "Iniciá sesión para continuar." });
    if (privilegedRoles.includes(user.role) && (!user.twoFactorEnabled || !req.session.twoFactorVerified)) {
      return res.status(403).json({ error: "Configurá la verificación en dos pasos para continuar." });
    }
    const rawReservationIds = req.query.reservationIds;
    const reservationIds = typeof rawReservationIds === "string" ? rawReservationIds.split(",") : [];
    const reservationIdPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
    if (reservationIds.length === 0 || reservationIds.length > 100 ||
        new Set(reservationIds).size !== reservationIds.length || reservationIds.some((id) => !reservationIdPattern.test(id))) {
      return res.status(400).json({ error: "Seleccioná reservas válidas para informar el pago." });
    }

    const mimeType = req.get("content-type")?.split(";")[0]?.trim().toLowerCase();
    const image = req.body;
    const method = String(req.query.method ?? "");
    if (!paymentMethodValues.includes(method as (typeof paymentMethodValues)[number])) {
      return res.status(400).json({ error: "Elegí un medio de pago válido." });
    }
    const provider = manualPaymentProvider(method as PaymentMethod);
    const providerReference = typeof req.query.reference === "string" ? req.query.reference.trim() : "";
    if (providerReference.length < 3 || providerReference.length > 191 || !/^[\p{L}\p{N}._/-]+$/u.test(providerReference)) {
      return res.status(400).json({ error: "Ingresá una referencia válida de la operación." });
    }
    const declaredCents = typeof req.query.amount === "string" ? parseMoneyToCents(req.query.amount.trim()) : null;
    if (declaredCents === null) return res.status(400).json({ error: "Ingresá el importe declarado con hasta dos decimales." });
    const declaredAmount = moneyCentsToDecimal(declaredCents);
    if (!Buffer.isBuffer(image) || image.length === 0) {
      return res.status(400).json({ error: "Seleccioná una imagen PNG, JPEG o WebP de hasta 5 MB." });
    }
    const isPng = mimeType === "image/png" && image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const isJpeg = mimeType === "image/jpeg" && image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff;
    const isWebp = mimeType === "image/webp" && image.toString("ascii", 0, 4) === "RIFF" && image.toString("ascii", 8, 12) === "WEBP";
    if (!isPng && !isJpeg && !isWebp) {
      return res.status(415).json({ error: "El contenido no coincide con una imagen PNG, JPEG o WebP válida." });
    }

    let connection: Awaited<ReturnType<typeof pool.getConnection>> | undefined;
    let transactionStarted = false;
    try {
      connection = await pool.getConnection();
      await connection.beginTransaction();
      transactionStarted = true;
      if (method === "TRANSFERENCIA") {
        const settingKeys = bankAccountSettingFields.map(([, key]) => key);
        const placeholders = settingKeys.map(() => "?").join(", ");
        const [accountRows] = await connection.execute<import("mysql2").RowDataPacket[]>(
          `SELECT setting_key AS settingKey, setting_value AS value
           FROM app_settings WHERE setting_key IN (${placeholders})`,
          settingKeys
        );
        const account = parseBankAccountSettings(accountRows.map((row) => ({
          settingKey: String(row.settingKey),
          value: String(row.value)
        })));
        if (!account) {
          await connection.rollback();
          transactionStarted = false;
          return res.status(503).json({ error: "La cuenta institucional todavía no está configurada." });
        }
      }
      const placeholders = reservationIds.map(() => "?").join(", ");
      const [reservationRows] = await connection.execute<import("mysql2").RowDataPacket[]>(
        `SELECT id, price_amount AS amount, price_currency AS currency, payment_status AS paymentStatus, status
         FROM reservations WHERE id IN (${placeholders}) AND user_id = ? ORDER BY id FOR UPDATE`,
        [...reservationIds, user.id]
      );
      if (reservationRows.length !== reservationIds.length) {
        await connection.rollback();
        transactionStarted = false;
        return res.status(404).json({ error: "No encontramos una o más reservas seleccionadas." });
      }
      if (reservationRows.some((reservation) => reservation.status !== "PENDIENTE" || Number(reservation.amount) <= 0 ||
          !["PENDIENTE", "RECHAZADO"].includes(String(reservation.paymentStatus)))) {
        await connection.rollback();
        transactionStarted = false;
        return res.status(409).json({ error: "Una o más reservas no admiten pagos en su estado actual." });
      }
      const currencies = new Set(reservationRows.map((reservation) => String(reservation.currency)));
      if (currencies.size !== 1) {
        await connection.rollback();
        transactionStarted = false;
        return res.status(409).json({ error: "Las reservas tienen monedas distintas y no se pueden agrupar." });
      }
      const totalCents = sumMoneyToCents(reservationRows.map((reservation) => String(reservation.amount)));
      if (totalCents === null) throw new Error("No se pudo calcular el importe histórico de las reservas.");
      const totalAmount = moneyCentsToDecimal(totalCents);
      const currency = String(reservationRows[0].currency);
      const [directPaymentRows] = await connection.execute<import("mysql2").RowDataPacket[]>(
        `SELECT id, status, reservation_id AS reservationId FROM payment_references
         WHERE reservation_id IN (${placeholders}) FOR UPDATE`,
        reservationIds
      );
      const [linkedPaymentRows] = await connection.execute<import("mysql2").RowDataPacket[]>(
        `SELECT p.id, p.status, p.reservation_id AS reservationId
         FROM payment_reference_reservations pr JOIN payment_references p ON p.id = pr.payment_reference_id
         WHERE pr.reservation_id IN (${placeholders}) FOR UPDATE`,
        reservationIds
      );
      const existingPayments = new Map([...directPaymentRows, ...linkedPaymentRows].map((payment) => [String(payment.id), payment]));
      if ([...existingPayments.values()].some((payment) => payment.status !== "RECHAZADO")) {
        await connection.rollback();
        transactionStarted = false;
        return res.status(409).json({ error: "Ya se informó un pago para una o más reservas seleccionadas." });
      }

      const anchorReservationId = reservationIds[0];
      const existingAnchor = directPaymentRows.find((payment) => String(payment.reservationId) === anchorReservationId);
      const paymentId = existingAnchor ? String(existingAnchor.id) : randomUUID();
      const [duplicateReferences] = await connection.execute<import("mysql2").RowDataPacket[]>(
        `SELECT id FROM payment_references
         WHERE provider = ? AND method = ? AND provider_reference = ? AND id <> ? FOR UPDATE`,
        [provider, method, providerReference, paymentId]
      );
      if (duplicateReferences.length) {
        await connection.rollback();
        transactionStarted = false;
        return res.status(409).json({ error: "Ya existe una operación con esa referencia para el mismo medio de pago. Verificá el identificador exacto de esta transferencia." });
      }
      if (existingAnchor) {
        await connection.execute(
          `UPDATE payment_references SET provider = ?, provider_reference = ?, method = ?, proof_mime_type = ?, proof_image = ?,
           amount = ?, currency = ?, status = 'PENDIENTE', reviewed_by = NULL, reviewed_at = NULL,
           created_at = CURRENT_TIMESTAMP WHERE id = ?`,
          [provider, providerReference, method, mimeType, image, declaredAmount, currency, paymentId]
        );
        await connection.execute("DELETE FROM payment_reference_reservations WHERE payment_reference_id = ?", [paymentId]);
      } else {
        await connection.execute(
          `INSERT INTO payment_references
           (id, user_id, reservation_id, provider, provider_reference, method, proof_mime_type, proof_image, amount, currency, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDIENTE')`,
          [paymentId, user.id, anchorReservationId, provider, providerReference, method, mimeType, image, declaredAmount, currency]
        );
      }
      const associationPlaceholders = reservationIds.map(() => "(?, ?)").join(", ");
      await connection.execute(
        `INSERT INTO payment_reference_reservations (payment_reference_id, reservation_id) VALUES ${associationPlaceholders}`,
        reservationIds.flatMap((reservationId) => [paymentId, reservationId])
      );
      await connection.execute(
        `UPDATE reservations SET payment_status = 'PENDIENTE' WHERE id IN (${placeholders})`,
        reservationIds
      );
      await connection.execute(
        `INSERT INTO payment_evidence
         (id, payment_reference_id, submitted_by, provider_reference, method, declared_amount, currency, mime_type, image_data)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [randomUUID(), paymentId, user.id, providerReference, method, declaredAmount, currency, mimeType, image]
      );
      await connection.execute(
        `INSERT INTO payment_finance_events
         (id, payment_reference_id, event_type, amount, currency, reference, actor_id)
         VALUES (?, ?, 'COMPROBANTE_PRESENTADO', ?, ?, ?, ?)`,
        [randomUUID(), paymentId, declaredAmount, currency, providerReference, user.id]
      );
      await writeAudit(connection, {
        actorId: user.id, action: "payment.proof_submit", resourceType: "payment_reference", resourceId: paymentId,
        metadata: { method, mimeType, bytes: image.length, reservationCount: reservationIds.length, totalAmount, declaredAmount, currency }
      });
      await connection.commit();
      transactionStarted = false;
      return res.status(201).json({ id: paymentId });
    } catch (error) {
      if (transactionStarted && connection && !(await rollbackSafely(connection, "payment.proof_submit"))) connection = undefined;
      return next(error);
    } finally {
      connection?.release();
    }
  }
);

app.get("/api/payments/:id/proof", async (req, res, next) => {
  const user = req.user as AuthUser | undefined;
  if (!user || user.status !== "ACTIVE" || (privilegedRoles.includes(user.role) && (!user.twoFactorEnabled || !req.session.twoFactorVerified))) {
    return res.status(404).end();
  }
  if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) return res.status(404).end();
  try {
    const [rows] = await pool.execute<import("mysql2").RowDataPacket[]>(
      `SELECT user_id AS userId, proof_mime_type AS mimeType, proof_image AS imageData
       FROM payment_references WHERE id = ? LIMIT 1`,
      [req.params.id]
    );
    const proof = rows[0];
    if (!proof || (String(proof.userId) !== user.id && !hasPermission(user.role, "payments:read")) ||
        !Buffer.isBuffer(proof.imageData) || !["image/jpeg", "image/png", "image/webp"].includes(String(proof.mimeType))) {
      return res.status(404).end();
    }
    res.setHeader("Content-Type", String(proof.mimeType));
    res.setHeader("Content-Length", proof.imageData.length);
    res.setHeader("Content-Disposition", "inline");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.status(200).send(proof.imageData);
  } catch (error) {
    return next(error);
  }
});

app.get("/api/payments/:id/evidence/:evidenceId", async (req, res, next) => {
  const user = req.user as AuthUser | undefined;
  if (!user || user.status !== "ACTIVE" || (privilegedRoles.includes(user.role) && (!user.twoFactorEnabled || !req.session.twoFactorVerified))) {
    return res.status(404).end();
  }
  if (!/^[0-9a-f-]{36}$/i.test(req.params.id) || !/^[0-9a-f-]{36}$/i.test(req.params.evidenceId)) return res.status(404).end();
  try {
    const [rows] = await pool.execute<import("mysql2").RowDataPacket[]>(
      `SELECT p.user_id AS userId, e.mime_type AS mimeType, e.image_data AS imageData
       FROM payment_evidence e JOIN payment_references p ON p.id = e.payment_reference_id
       WHERE p.id = ? AND e.id = ? LIMIT 1`,
      [req.params.id, req.params.evidenceId]
    );
    const evidence = rows[0];
    if (!evidence || (String(evidence.userId) !== user.id && !hasPermission(user.role, "payments:read")) ||
        !Buffer.isBuffer(evidence.imageData) || !["image/jpeg", "image/png", "image/webp"].includes(String(evidence.mimeType))) {
      return res.status(404).end();
    }
    res.setHeader("Content-Type", String(evidence.mimeType));
    res.setHeader("Content-Length", evidence.imageData.length);
    res.setHeader("Content-Disposition", "inline");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.status(200).send(evidence.imageData);
  } catch (error) {
    return next(error);
  }
});

app.get("/api/cash/receipts/:receiptNumber", cashReceiptVerificationLimiter, async (req, res, next) => {
  const receiptNumber = Array.isArray(req.params.receiptNumber) ? req.params.receiptNumber[0] : req.params.receiptNumber;
  if (typeof receiptNumber !== "string" || !/^[1-9]\d{0,8}$/.test(receiptNumber)) return res.status(404).end();
  try {
    const [rows] = await pool.execute<import("mysql2").RowDataPacket[]>(
      `SELECT receipt_number AS receiptNumber, amount, currency, status, received_at AS receivedAt
       FROM cash_receipts WHERE receipt_number = ? LIMIT 1`,
      [Number(receiptNumber)]
    );
    const receipt = rows[0];
    if (!receipt) return res.status(404).json({ valid: false });
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.json({
      valid: receipt.status === "CONFIRMADO",
      receiptNumber: Number(receipt.receiptNumber),
      status: String(receipt.status),
      amount: String(receipt.amount),
      currency: String(receipt.currency),
      receivedAt: receipt.receivedAt
    });
  } catch (error) {
    return next(error);
  }
});

app.delete("/api/profile/photo", sameOrigin, async (req, res, next) => {
  const user = req.user as AuthUser | undefined;
  if (!user || user.status !== "ACTIVE") return res.status(401).json({ error: "Iniciá sesión para continuar." });
  if (privilegedRoles.includes(user.role) && (!user.twoFactorEnabled || !req.session.twoFactorVerified)) {
    return res.status(403).json({ error: "Configurá la verificación en dos pasos para continuar." });
  }
  let connection: Awaited<ReturnType<typeof pool.getConnection>> | undefined;
  let transactionStarted = false;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;
    await connection.execute("DELETE FROM profile_photos WHERE user_id = ?", [user.id]);
    await writeAudit(connection, { actorId: user.id, action: "profile.photo_removed", resourceType: "user", resourceId: user.id });
    await connection.commit();
    transactionStarted = false;
    return res.status(204).end();
  } catch (error) {
    if (transactionStarted && connection) await connection.rollback();
    return next(error);
  } finally {
    connection?.release();
  }
});

app.get("/api/carousel/photos/:id", async (req, res, next) => {
  if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) return res.status(404).end();
  try {
    const [rows] = await pool.execute<import("mysql2").RowDataPacket[]>(
      "SELECT mime_type AS mimeType, image_data AS imageData FROM carousel_photos WHERE id = ? LIMIT 1",
      [req.params.id]
    );
    const photo = rows[0];
    if (!photo || !Buffer.isBuffer(photo.imageData)) return res.status(404).end();
    res.setHeader("Content-Type", String(photo.mimeType));
    res.setHeader("Content-Length", photo.imageData.length);
    res.setHeader("Cache-Control", "public, max-age=86400, immutable");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.status(200).send(photo.imageData);
  } catch (error) {
    return next(error);
  }
});

app.post(
  "/api/carousel/photos",
  sameOrigin,
  carouselUploadLimiter,
  express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "5mb" }),
  async (req, res, next) => {
    const user = req.user as AuthUser | undefined;
    if (!user || user.status !== "ACTIVE") return res.status(401).json({ error: "Iniciá sesión para continuar." });
    if (user.role !== "ADMINISTRADOR_LOCAL" || user.isDemo || !user.twoFactorEnabled || !req.session.twoFactorVerified) {
      return res.status(403).json({ error: "Solo el Administrador Local con verificación en dos pasos puede subir fotos." });
    }

    const mimeType = req.get("content-type")?.split(";")[0]?.trim().toLowerCase();
    const image = req.body;
    if (!Buffer.isBuffer(image) || image.length === 0) {
      return res.status(400).json({ error: "Seleccioná una imagen PNG, JPEG o WebP de hasta 5 MB." });
    }
    if (mimeType !== "image/jpeg" && mimeType !== "image/png" && mimeType !== "image/webp") {
      return res.status(415).json({ error: "El formato debe ser PNG, JPEG o WebP." });
    }
    if (image.length > 5 * 1024 * 1024) {
      return res.status(413).json({ error: "Cada imagen puede pesar hasta 5 MB." });
    }
    const isPng = mimeType === "image/png" && image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const isJpeg = mimeType === "image/jpeg" && image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff;
    const isWebp = mimeType === "image/webp" && image.toString("ascii", 0, 4) === "RIFF" && image.toString("ascii", 8, 12) === "WEBP";
    if (!isPng && !isJpeg && !isWebp) {
      return res.status(415).json({ error: "El contenido del archivo no coincide con una imagen PNG, JPEG o WebP válida." });
    }

    const rawCaption = typeof req.query.caption === "string" ? req.query.caption : "";
    const caption = rawCaption.replace(/\.[^.]+$/, "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 100) || "Foto del comedor";
    let connection: Awaited<ReturnType<typeof pool.getConnection>> | undefined;
    let transactionStarted = false;
    let uploadLockAcquired = false;
    try {
      connection = await pool.getConnection();
      const [lockRows] = await connection.execute<import("mysql2").RowDataPacket[]>(
        "SELECT GET_LOCK('comedor_carousel_upload', 5) AS acquired"
      );
      if (Number(lockRows[0]?.acquired) !== 1) {
        return res.status(503).json({ error: "No se pudo reservar el espacio de carga. Intentá nuevamente." });
      }
      uploadLockAcquired = true;

      const [countRows] = await connection.execute<import("mysql2").RowDataPacket[]>(
        "SELECT COUNT(*) AS total FROM carousel_photos"
      );
      if (Number(countRows[0]?.total ?? 0) >= 17) {
        return res.status(409).json({ error: "El carrusel ya tiene 20 fotos. Quitá una antes de agregar otra." });
      }

      const id = randomUUID();
      await connection.beginTransaction();
      transactionStarted = true;
      await connection.execute(
        `INSERT INTO carousel_photos (id, caption, mime_type, image_data, created_by)
         VALUES (?, ?, ?, ?, ?)`,
        [id, caption, mimeType, image, user.id]
      );
      await writeAudit(connection, {
        actorId: user.id,
        action: "carousel.photo_added",
        resourceType: "carousel_photo",
        resourceId: id,
        metadata: { caption, bytes: image.length }
      });
      await connection.commit();
      transactionStarted = false;
      return res.status(201).json({ id, caption });
    } catch (error) {
      if (transactionStarted && connection) {
        try {
          await connection.rollback();
        } catch (rollbackError) {
          console.error(JSON.stringify({ level: "ERROR", event: "carousel_upload_rollback_failed", errorType: rollbackError instanceof Error ? rollbackError.name : "UnknownError" }));
          connection.destroy();
          connection = undefined;
        }
      }
      return next(error);
    } finally {
      if (connection && uploadLockAcquired) {
        try {
          await connection.execute("SELECT RELEASE_LOCK('comedor_carousel_upload')");
        } catch (releaseError) {
          console.error(JSON.stringify({ level: "ERROR", event: "carousel_upload_lock_release_failed", errorType: releaseError instanceof Error ? releaseError.name : "UnknownError" }));
          connection.destroy();
          connection = undefined;
        }
      }
      connection?.release();
    }
  }
);

app.get("/api/events-news/photos/:id", async (req, res, next) => {
  const photoId = req.params.id;
  if (typeof photoId !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(photoId)) return res.status(404).end();
  try {
    const [rows] = await pool.execute<import("mysql2").RowDataPacket[]>(
      `SELECT p.mime_type AS mimeType, p.image_data AS imageData, n.published, n.visibility
       FROM events_news_photos p
       INNER JOIN events_news n ON n.id = p.entry_id
       WHERE p.id = ? LIMIT 1`,
      [photoId]
    );
    const photo = rows[0];
    if (!photo || !Buffer.isBuffer(photo.imageData)) return res.status(404).end();
    const user = req.user as AuthUser | undefined;
    if (!user || user.status !== "ACTIVE") return res.status(404).end();
    const published = Number(photo.published) === 1;
    const visibility = String(photo.visibility) === "PRIVADO" ? "PRIVADO" : "PUBLICO";
    const canViewPhoto = canViewEventsNewsEntry({
      role: user.role,
      isDemo: user.isDemo,
      twoFactorVerified: user.twoFactorEnabled && req.session.twoFactorVerified === true,
      published,
      visibility
    });
    if (!canViewPhoto) return res.status(404).end();
    res.setHeader("Content-Type", String(photo.mimeType));
    res.setHeader("Content-Length", photo.imageData.length);
    res.setHeader("Cache-Control", published && visibility === "PUBLICO" ? "private, max-age=300" : "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.status(200).send(photo.imageData);
  } catch (error) {
    return next(error);
  }
});

app.post(
  "/api/events-news/:entryId/photos",
  sameOrigin,
  carouselUploadLimiter,
  express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "5mb" }),
  async (req, res, next) => {
    const user = req.user as AuthUser | undefined;
    if (!user || user.status !== "ACTIVE") return res.status(401).json({ error: "Iniciá sesión para continuar." });
    if (user.role !== "ADMINISTRADOR_LOCAL" || user.isDemo || !user.twoFactorEnabled || !req.session.twoFactorVerified) {
      return res.status(403).json({ error: "Solo el Administrador Local con verificación en dos pasos puede subir fotos." });
    }
    const entryId = req.params.entryId;
    if (typeof entryId !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(entryId)) return res.status(404).json({ error: "La publicación no está disponible." });

    const mimeType = req.get("content-type")?.split(";")[0]?.trim().toLowerCase();
    const image = req.body;
    if (!Buffer.isBuffer(image) || image.length === 0) {
      return res.status(400).json({ error: "Seleccioná una imagen PNG, JPEG o WebP de hasta 5 MB." });
    }
    if (mimeType !== "image/jpeg" && mimeType !== "image/png" && mimeType !== "image/webp") {
      return res.status(415).json({ error: "El formato debe ser PNG, JPEG o WebP." });
    }
    const isPng = mimeType === "image/png" && image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const isJpeg = mimeType === "image/jpeg" && image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff;
    const isWebp = mimeType === "image/webp" && image.toString("ascii", 0, 4) === "RIFF" && image.toString("ascii", 8, 12) === "WEBP";
    if (!isPng && !isJpeg && !isWebp) {
      return res.status(415).json({ error: "El contenido del archivo no coincide con una imagen PNG, JPEG o WebP válida." });
    }

    let connection: Awaited<ReturnType<typeof pool.getConnection>> | undefined;
    let transactionStarted = false;
    let uploadLockAcquired = false;
    try {
      connection = await pool.getConnection();
      const [lockRows] = await connection.execute<import("mysql2").RowDataPacket[]>(
        "SELECT GET_LOCK(?, 5) AS acquired",
        [`events_news_photo_${entryId}`]
      );
      if (Number(lockRows[0]?.acquired) !== 1) {
        return res.status(503).json({ error: "No se pudo reservar el espacio de carga. Intentá nuevamente." });
      }
      uploadLockAcquired = true;
      const [entryRows] = await connection.execute<import("mysql2").RowDataPacket[]>(
        "SELECT id FROM events_news WHERE id = ? LIMIT 1",
        [entryId]
      );
      if (!entryRows.length) return res.status(404).json({ error: "La publicación ya no está disponible." });
      const [countRows] = await connection.execute<import("mysql2").RowDataPacket[]>(
        "SELECT COUNT(*) AS total FROM events_news_photos WHERE entry_id = ?",
        [entryId]
      );
      if (Number(countRows[0]?.total ?? 0) >= 10) {
        return res.status(409).json({ error: "Cada publicación admite hasta 10 fotos." });
      }

      const id = randomUUID();
      await connection.beginTransaction();
      transactionStarted = true;
      await connection.execute(
        `INSERT INTO events_news_photos (id, entry_id, mime_type, image_data, created_by)
         VALUES (?, ?, ?, ?, ?)`,
        [id, entryId, mimeType, image, user.id]
      );
      await writeAudit(connection, {
        actorId: user.id,
        action: "events_news.photo_added",
        resourceType: "events_news_photo",
        resourceId: id,
        metadata: { entryId, bytes: image.length }
      });
      await connection.commit();
      transactionStarted = false;
      return res.status(201).json({ id });
    } catch (error) {
      if (transactionStarted && connection) {
        try {
          await connection.rollback();
        } catch (rollbackError) {
          console.error(JSON.stringify({ level: "ERROR", event: "events_news_photo_rollback_failed", errorType: rollbackError instanceof Error ? rollbackError.name : "UnknownError" }));
          connection.destroy();
          connection = undefined;
        }
      }
      return next(error);
    } finally {
      if (connection && uploadLockAcquired) {
        try {
          await connection.execute("SELECT RELEASE_LOCK(?)", [`events_news_photo_${entryId}`]);
        } catch (releaseError) {
          console.error(JSON.stringify({ level: "ERROR", event: "events_news_photo_lock_release_failed", errorType: releaseError instanceof Error ? releaseError.name : "UnknownError" }));
          connection.destroy();
          connection = undefined;
        }
      }
      connection?.release();
    }
  }
);

app.use("/trpc/reservations.create", bookingLimiter);
app.use("/trpc/reservations.createMany", bookingLimiter);
app.use("/trpc/reservations.cancel", bookingLimiter);
app.use("/trpc/reservations.validateTicket", ticketValidationLimiter);
app.use("/trpc", (req, res, next) => {
  const origin = req.get("origin");
  if (origin && !isAllowedOrigin(origin)) return res.status(403).json({ error: "Origen no permitido." });
  next();
}, createExpressMiddleware({ router: appRouter, createContext }));

async function getHealthStatus() {
  try {
    await pool.query("SELECT 1");
    return { status: "ok", database: "connected" };
  } catch {
    return { status: "degraded", database: "unavailable" };
  }
}

app.get("/api/access-url", (_req, res) => {
  const canonicalUrl = new URL(config.APP_URL);
  res.setHeader("Cache-Control", "no-store");
  if (canonicalUrl.protocol !== "https:"
    || ["localhost", "127.0.0.1", "::1", "[::1]"].includes(canonicalUrl.hostname)
    || canonicalUrl.username || canonicalUrl.password || canonicalUrl.search || canonicalUrl.hash) {
    return res.status(503).json({ error: "Configurá APP_URL con el dominio HTTPS oficial antes de generar un QR de invitación." });
  }
  return res.json({ url: config.APP_URL });
});

app.get("/api/weather", weatherLimiter, async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const parsed = z.object({ city: z.string().trim().min(2).max(80) }).safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: "Indicá una localidad válida." });

  const city = parsed.data.city;
  const cacheKey = city.toLocaleLowerCase("es-AR");
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return res.json({
      ...cached.snapshot,
      cacheHit: true,
      cacheAgeSeconds: Math.floor((Date.now() - Date.parse(cached.snapshot.fetchedAt)) / 1000)
    });
  }
  if (cached) weatherCache.delete(cacheKey);

  try {
    const geocodingUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
    geocodingUrl.searchParams.set("name", city);
    geocodingUrl.searchParams.set("count", "1");
    geocodingUrl.searchParams.set("language", "es");
    geocodingUrl.searchParams.set("format", "json");
    geocodingUrl.searchParams.set("countryCode", "AR");
    const geocodingResponse = await fetch(geocodingUrl, { signal: AbortSignal.timeout(8_000) });
    if (!geocodingResponse.ok) throw new Error("weather_geocoding_unavailable");
    const geocoding = await geocodingResponse.json() as {
      results?: Array<{ name: string; admin1?: string; country?: string; latitude: number; longitude: number }>;
    };
    const location = geocoding.results?.[0];
    if (!location) return res.status(404).json({ error: "No se encontró esa localidad en Argentina." });

    const forecastUrl = new URL("https://api.open-meteo.com/v1/forecast");
    forecastUrl.searchParams.set("latitude", String(location.latitude));
    forecastUrl.searchParams.set("longitude", String(location.longitude));
    forecastUrl.searchParams.set("current", "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m");
    forecastUrl.searchParams.set("hourly", "precipitation_probability");
    forecastUrl.searchParams.set("timezone", "America/Argentina/Catamarca");
    forecastUrl.searchParams.set("forecast_days", "1");
    const forecastResponse = await fetch(forecastUrl, { signal: AbortSignal.timeout(8_000) });
    if (!forecastResponse.ok) throw new Error("weather_forecast_unavailable");
    const forecast = await forecastResponse.json() as {
      current?: {
        time?: string; temperature_2m?: number; apparent_temperature?: number;
        relative_humidity_2m?: number; weather_code?: number; wind_speed_10m?: number;
      };
      hourly?: { time?: string[]; precipitation_probability?: Array<number | null> };
    };
    const current = forecast.current;
    if (!current || !current.time || ![
      current.temperature_2m, current.apparent_temperature, current.relative_humidity_2m,
      current.weather_code, current.wind_speed_10m
    ].every((value) => typeof value === "number" && Number.isFinite(value))) {
      throw new Error("weather_current_values_missing");
    }
    const currentHour = current.time.slice(0, 13);
    const precipitationIndex = forecast.hourly?.time?.findIndex((time) => time.slice(0, 13) === currentHour) ?? -1;
    const probability = precipitationIndex >= 0
      ? forecast.hourly?.precipitation_probability?.[precipitationIndex]
      : null;
    const fetchedAt = new Date().toISOString();
    const snapshot: WeatherSnapshot = {
      location: {
        name: location.name, region: location.admin1 ?? null,
        country: location.country ?? "Argentina", latitude: location.latitude, longitude: location.longitude
      },
      current: {
        temperatureC: current.temperature_2m!, feelsLikeC: current.apparent_temperature!,
        humidityPercent: current.relative_humidity_2m!, windKmh: current.wind_speed_10m!,
        weatherCode: current.weather_code!,
        precipitationProbabilityPercent: typeof probability === "number" && Number.isFinite(probability) ? probability : null,
        observedAt: current.time
      },
      fetchedAt,
      source: "Open-Meteo"
    };
    weatherCache.set(cacheKey, { snapshot, expiresAt: Date.now() + weatherCacheLifetimeMs });
    while (weatherCache.size > 20) {
      const oldestKey = weatherCache.keys().next().value;
      if (!oldestKey) break;
      weatherCache.delete(oldestKey);
    }
    return res.json({ ...snapshot, cacheHit: false, cacheAgeSeconds: 0 });
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    const errorCode = error instanceof Error ? error.message : "weather_unavailable";
    console.error(JSON.stringify({ level: "WARN", event: "weather_fetch_failed", errorCode }));
    return res.status(timeout ? 504 : 502).json({
      error: timeout ? "El servicio meteorológico tardó demasiado en responder." : "No se pudieron obtener datos meteorológicos actuales."
    });
  }
});

app.get("/health", async (_req, res) => {
  const status = await getHealthStatus();
  const httpStatus = status.status === "ok" ? 200 : 503;
  res.status(httpStatus).json(status);
});

app.get("/ready", async (_req, res) => {
  const status = await getHealthStatus();
  const httpStatus = status.status === "ok" ? 200 : 503;
  res.status(httpStatus).json({
    ...status,
    ready: status.status === "ok",
    environment: config.NODE_ENV,
    version: packageJson.version
  });
});

app.get("/version", (_req, res) => {
  res.json({
    name: packageJson.name,
    version: packageJson.version,
    environment: config.NODE_ENV,
    featureFlags
  });
});

app.get("/api/health", async (_req, res) => {
  const status = await getHealthStatus();
  const httpStatus = status.status === "ok" ? 200 : 503;
  res.status(httpStatus).json(status);
});

if (config.NODE_ENV === "production") {
  app.use(express.static("dist"));
  app.get("*", (_req, res) => res.sendFile("index.html", { root: "dist" }));
}

app.use((error: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  const errorType = error instanceof Error ? error.name : "UnknownError";
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "UNKNOWN";
  const requestId = String(res.locals.requestId ?? "");
  console.error(JSON.stringify({ level: "ERROR", errorType, code, requestId }));
  if (res.headersSent) return next(error);
  res.status(500).json({ error: "Ocurrió un error inesperado. Intentá nuevamente.", requestId });
});

const server = app.listen(config.PORT, config.HOST, () => {
  console.info(JSON.stringify({ level: "INFO", event: "server_started", port: config.PORT, environment: config.NODE_ENV }));
});

let expiryRunning = false;
async function runReservationExpiry() {
  if (expiryRunning) return;
  expiryRunning = true;
  try {
    await expireReservations();
  } catch (error) {
    console.error(JSON.stringify({
      level: "ERROR",
      event: "reservation_expiry_failed",
      errorType: error instanceof Error ? error.name : "UnknownError"
    }));
  } finally {
    expiryRunning = false;
  }
}
void runReservationExpiry();
const reservationExpiryTimer = setInterval(() => void runReservationExpiry(), 30_000);

let waitlistExpiryRunning = false;
async function runWaitlistExpiry() {
  if (waitlistExpiryRunning) return;
  waitlistExpiryRunning = true;
  try {
    await expireWaitlistOffers();
  } catch (error) {
    console.error(JSON.stringify({
      level: "ERROR",
      event: "waitlist_expiry_failed",
      errorType: error instanceof Error ? error.name : "UnknownError"
    }));
  } finally {
    waitlistExpiryRunning = false;
  }
}
void runWaitlistExpiry();
const waitlistExpiryTimer = setInterval(() => void runWaitlistExpiry(), 30_000);

let outboxRunning = false;
async function runNotificationOutbox() {
  if (outboxRunning) return;
  outboxRunning = true;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<import("mysql2").RowDataPacket[]>(
      `SELECT id, event_id AS eventId, user_id AS userId, channel, title, body, status, attempts
       FROM notification_outbox
       WHERE channel = 'IN_APP'
         AND (status = 'PENDIENTE'
          OR (status = 'FALLIDA' AND attempts < 5
              AND (next_attempt_at IS NULL OR next_attempt_at <= NOW())))
       ORDER BY created_at, id
       LIMIT 50
       FOR UPDATE`
    );
    for (const row of rows) {
      const attempts = Number(row.attempts ?? 0) + 1;
      try {
        await connection.execute(
          "INSERT INTO notifications (id, user_id, title, body) VALUES (?, ?, ?, ?)",
          [randomUUID(), String(row.userId), String(row.title), String(row.body)]
        );
        await connection.execute(
          `UPDATE notification_outbox
           SET status = 'ENVIADA', attempts = ?, sent_at = NOW(), last_error = NULL, updated_at = NOW()
           WHERE id = ?`,
          [attempts, String(row.id)]
        );
      } catch (error) {
        const delaySeconds = Math.min(300, 30 * 2 ** Math.max(0, attempts - 1));
        await connection.execute(
          `UPDATE notification_outbox
           SET status = 'FALLIDA', attempts = ?, last_error = ?, next_attempt_at = DATE_ADD(NOW(), INTERVAL ? SECOND), updated_at = NOW()
           WHERE id = ?`,
          [attempts, error instanceof Error ? error.name : "UnknownError", delaySeconds, String(row.id)]
        );
      }
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    if (typeof error !== "object" || error === null || !("code" in error) || error.code !== "ER_NO_SUCH_TABLE") {
      console.error(JSON.stringify({
        level: "ERROR",
        event: "notification_outbox_failed",
        errorType: error instanceof Error ? error.name : "UnknownError"
      }));
    }
  } finally {
    connection.release();
    outboxRunning = false;
  }
}
void runNotificationOutbox();
const notificationOutboxTimer = setInterval(() => void runNotificationOutbox(), 30_000);

let digitalAgentRunning = false;
async function runDigitalSupervision() {
  if (digitalAgentRunning) return;
  digitalAgentRunning = true;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [agents] = await connection.execute<import("mysql2").RowDataPacket[]>(
      `SELECT id, agent_type AS agentType, status FROM digital_agent_identities`
    );
    for (const agent of agents) {
      if (String(agent.status) === "DETENIDO" || String(agent.status) === "SUSPENDIDO") continue;
      const readOnly = String(agent.status) === "SOLO_LECTURA";
      const supervisor = String(agent.agentType) === "SUPERVISOR";
      const administrator = String(agent.agentType) === "ADMINISTRADOR";
      const [delegations] = await connection.execute<import("mysql2").RowDataPacket[]>(
        `SELECT scope FROM digital_agent_delegations
         WHERE agent_id = ? AND revoked_at IS NULL AND expires_at > UTC_TIMESTAMP()
         FOR UPDATE`,
        [String(agent.id)]
      );
      const scopes = new Set(delegations.map((delegation) => String(delegation.scope)));
      if (scopes.size === 0) continue;

      const evidence: Record<string, unknown> = {
        delegatedScopes: Array.from(scopes),
        mode: readOnly ? "SOLO_LECTURA" : "ACTIVO"
      };
      if (scopes.has("HEALTH_CHECK")) {
        await connection.execute("SELECT 1");
        evidence.health = { status: "ok", database: "connected" };
      }
      if (supervisor || administrator) {
        if (scopes.has("RESERVATION_SUMMARY")) {
          const [reservations] = await connection.execute<import("mysql2").RowDataPacket[]>(
            `SELECT COUNT(*) AS count FROM reservations
             WHERE approval_status = 'PENDIENTE' AND service_date >= CURRENT_DATE`
          );
          evidence.pendingReservations = Number(reservations[0]?.count ?? 0);
        }
        if (scopes.has("PAYMENT_SUMMARY")) {
          const [payments] = await connection.execute<import("mysql2").RowDataPacket[]>(
            "SELECT COUNT(*) AS count FROM payment_references WHERE status = 'PENDIENTE'"
          );
          evidence.pendingPayments = Number(payments[0]?.count ?? 0);
        }
        if (scopes.has("NOTIFICATION_SUMMARY")) {
          const [failures] = await connection.execute<import("mysql2").RowDataPacket[]>(
            `SELECT COUNT(*) AS count FROM notification_outbox
             WHERE status = 'PENDIENTE' OR status = 'FALLIDA'`
          );
          evidence.pendingNotifications = Number(failures[0]?.count ?? 0);
        }
        if (scopes.has("INCIDENT_SUMMARY")) {
          const [incidents] = await connection.execute<import("mysql2").RowDataPacket[]>(
            "SELECT COUNT(*) AS count FROM incidents WHERE status IN ('ABIERTO','EN_INVESTIGACION')"
          );
          evidence.openIncidents = Number(incidents[0]?.count ?? 0);
        }
      }
      if (supervisor && scopes.has("FINANCE_SUMMARY")) {
        const [adjustments] = await connection.execute<import("mysql2").RowDataPacket[]>(
          `SELECT COUNT(*) AS count FROM finance_adjustments WHERE status IN ('SOLICITADA','AUTORIZADA')`
        );
        evidence.openAdjustments = Number(adjustments[0]?.count ?? 0);
      }
      await connection.execute(
        `INSERT INTO digital_agent_actions
         (id, agent_id, action, resource_type, resource_id, outcome, evidence)
         VALUES (?, ?, 'PERIODIC_CHECK', 'system', NULL, 'SUCCESS', ?)`,
        [randomUUID(), String(agent.id), JSON.stringify(evidence)]
      );
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    console.error(JSON.stringify({
      level: "ERROR",
      event: "digital_agent_check_failed",
      errorType: error instanceof Error ? error.name : "UnknownError"
    }));
  } finally {
    connection.release();
    digitalAgentRunning = false;
  }
}
void runDigitalSupervision();
const digitalAgentTimer = setInterval(() => void runDigitalSupervision(), 60_000);

async function shutdown() {
  clearInterval(reservationExpiryTimer);
  clearInterval(waitlistExpiryTimer);
  clearInterval(notificationOutboxTimer);
  clearInterval(digitalAgentTimer);
  server.close();
  sessionStore.close();
  await pool.end();
}
process.on("SIGTERM", () => void shutdown());
process.on("SIGINT", () => void shutdown());
