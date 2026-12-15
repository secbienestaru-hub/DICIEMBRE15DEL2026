import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { randomUUID } from "node:crypto";
import { pool } from "../db";
import { config } from "../config";
import type { AuthUser } from "../trpc";
import { writeAudit } from "../db/audit";
import {
  canLinkGoogleAccountByVerifiedEmail,
  isGoogleAccountLinkedToSubject,
  privilegedGoogleRoleForEmail,
  shouldMigratePendingGoogleStudent
} from "./google-account";

passport.serializeUser((user, done) => done(null, (user as AuthUser).id));
passport.deserializeUser(async (id: string, done) => {
  try {
    const [rows] = await pool.execute<import("mysql2").RowDataPacket[]>(
      `SELECT id, email, dni, matricula_universitaria AS matriculaUniversitaria, carrera, phone,
              first_name AS firstName, last_name AS lastName, role, status,
              is_demo AS isDemo, (totp_enabled_at IS NOT NULL) AS twoFactorEnabled
       FROM users WHERE id = ?`,
      [id]
    );
    const row = rows[0];
    const pendingGuest = row?.status === "PENDING" && row.role === "INVITADO_ESPECIAL";
    if (!row || (row.status !== "ACTIVE" && !pendingGuest)) return done(null, false);
    return done(null, {
      ...row,
      isDemo: Boolean(row.isDemo),
      twoFactorEnabled: Boolean(row.twoFactorEnabled),
      twoFactorVerified: false
    } as AuthUser);
  } catch (error) {
    return done(error);
  }
});

if (config.GOOGLE_CLIENT_ID && config.GOOGLE_CLIENT_SECRET) {
  passport.use(new GoogleStrategy(
    {
      clientID: config.GOOGLE_CLIENT_ID,
      clientSecret: config.GOOGLE_CLIENT_SECRET,
      callbackURL: config.GOOGLE_CALLBACK_URL,
      passReqToCallback: false
    },
    async (_accessToken, _refreshToken, profile, done) => {
      try {
        const email = profile.emails?.find((item) => item.verified)?.value?.toLowerCase();
        if (!email) return done(null, false, { message: "Google no proporcionó un correo verificado." });
        const privilegedRole = privilegedGoogleRoleForEmail(email);
        const givenName = profile.name?.givenName?.trim() || "Usuario";
        const familyName = profile.name?.familyName?.trim() || "UNCA";
        const [linkedAccounts] = await pool.execute<import("mysql2").RowDataPacket[]>(
          "SELECT id, email, google_subject AS googleSubject, role, status FROM users WHERE google_subject = ? LIMIT 1",
          [profile.id]
        );
        let existing = linkedAccounts[0];
        if (!existing) {
          const [emailAccounts] = await pool.execute<import("mysql2").RowDataPacket[]>(
            "SELECT id, email, google_subject AS googleSubject, role, status FROM users WHERE LOWER(email) = ? LIMIT 1",
            [email]
          );
          existing = emailAccounts[0];
        }
        let id: string = randomUUID();
        if (existing) {
          const existingSubject = existing.googleSubject ? String(existing.googleSubject) : null;
          if (!isGoogleAccountLinkedToSubject(existingSubject, profile.id)) {
            if (!canLinkGoogleAccountByVerifiedEmail({
              accountGoogleSubject: existingSubject,
              accountEmail: String(existing.email),
              profileEmail: email,
              profileEmailVerified: true
            })) {
              return done(null, false, {
                message: "La cuenta existente está vinculada a otra identidad Google. Contactá al soporte institucional para revisarla."
              });
            }
            const connection = await pool.getConnection();
            let linked = false;
            try {
              await connection.beginTransaction();
              const [result] = await connection.execute<import("mysql2").ResultSetHeader>(
                "UPDATE users SET google_subject = ? WHERE id = ? AND google_subject IS NULL AND LOWER(email) = ?",
                [profile.id, existing.id, email]
              );
              if (result.affectedRows === 1) {
                await writeAudit(connection, {
                  actorId: null,
                  action: "user.google_account_linked",
                  resourceType: "user",
                  resourceId: String(existing.id),
                  metadata: { method: "VERIFIED_GOOGLE_EMAIL" }
                });
                linked = true;
              }
              await connection.commit();
            } catch (error) {
              await connection.rollback();
              throw error;
            } finally {
              connection.release();
            }
            if (!linked) {
              return done(null, false, {
                message: "No se pudo vincular la cuenta institucional. Volvé a intentarlo o contactá al soporte."
              });
            }
          }
          id = String(existing.id);
          if (!privilegedRole && shouldMigratePendingGoogleStudent({
            role: String(existing.role), status: String(existing.status),
            googleSubject: existingSubject
          }, profile.id)) {
            const connection = await pool.getConnection();
            try {
              await connection.beginTransaction();
              const [result] = await connection.execute<import("mysql2").ResultSetHeader>(
                `UPDATE users SET role = 'INVITADO_ESPECIAL'
                 WHERE id = ? AND google_subject = ? AND status = 'PENDING' AND role = 'ALUMNO'`,
                [id, profile.id]
              );
              if (result.affectedRows === 1) {
                await writeAudit(connection, {
                  actorId: null, action: "user.google_pending_guest", resourceType: "user", resourceId: id,
                  metadata: { previousRole: "ALUMNO", newRole: "INVITADO_ESPECIAL", status: "PENDING" }
                });
              }
              await connection.commit();
            } catch (error) {
              await connection.rollback();
              throw error;
            } finally {
              connection.release();
            }
          }
          if (
            privilegedRole &&
            existing.status !== "SUSPENDED" &&
            (existing.role !== privilegedRole || existing.status !== "ACTIVE")
          ) {
            const connection = await pool.getConnection();
            try {
              await connection.beginTransaction();
              const [result] = await connection.execute<import("mysql2").ResultSetHeader>(
                `UPDATE users SET role = ?, status = 'ACTIVE'
                 WHERE id = ? AND status <> 'SUSPENDED'`,
                [privilegedRole, id]
              );
              if (result.affectedRows === 1) {
                await writeAudit(connection, {
                  actorId: null, action: "user.google_privileged_assignment", resourceType: "user", resourceId: id,
                  metadata: {
                    previousRole: String(existing.role),
                    newRole: privilegedRole,
                    previousStatus: String(existing.status),
                    newStatus: "ACTIVE",
                    method: "GOOGLE_ALLOWLIST"
                  }
                });
              }
              await connection.commit();
            } catch (error) {
              await connection.rollback();
              throw error;
            } finally {
              connection.release();
            }
          }
          const [update] = await pool.execute<import("mysql2").ResultSetHeader>(
            `UPDATE users SET google_subject = ?, first_name = ?, last_name = ?, last_login_at = CURRENT_TIMESTAMP
             WHERE id = ? AND (google_subject = ? OR google_subject IS NULL)`,
            [profile.id, givenName, familyName, id, profile.id]
          );
          if (update.affectedRows !== 1) {
            return done(null, false, {
              message: "La identidad Google cambió durante el acceso. Volvé a intentarlo."
            });
          }
        } else {
          const connection = await pool.getConnection();
          try {
            await connection.beginTransaction();
            await connection.execute(
              `INSERT INTO users (id, google_subject, email, first_name, last_name, role, status, is_demo, last_login_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL)`,
              [
                id, profile.id, email, givenName, familyName,
                privilegedRole ?? "INVITADO_ESPECIAL",
                privilegedRole ? "ACTIVE" : "PENDING"
              ]
            );
            await writeAudit(connection, {
              actorId: null,
              action: privilegedRole ? "user.google_privileged_registration" : "user.registration_pending",
              resourceType: "user",
              resourceId: id,
              metadata: privilegedRole
                ? { role: privilegedRole, status: "ACTIVE", method: "GOOGLE_ALLOWLIST" }
                : { role: "INVITADO_ESPECIAL", method: "GOOGLE" }
            });
            await connection.commit();
          } catch (error) {
            await connection.rollback();
            throw error;
          } finally {
            connection.release();
          }
        }
        const [rows] = await pool.execute<import("mysql2").RowDataPacket[]>(
          `SELECT id, email, dni, phone, first_name AS firstName, last_name AS lastName, role, status,
                  is_demo AS isDemo, (totp_enabled_at IS NOT NULL) AS twoFactorEnabled
           FROM users WHERE id = ?`,
          [id]
        );
        return done(null, {
          ...rows[0],
          twoFactorEnabled: Boolean(rows[0]?.twoFactorEnabled),
          twoFactorVerified: false
        } as AuthUser);
      } catch (error) {
        return done(error as Error);
      }
    }
  ));
}

export default passport;
