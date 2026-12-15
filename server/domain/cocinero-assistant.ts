export type CocineroIntent =
  | "HELP"
  | "MENU"
  | "WEEKLY_MENU"
  | "MENU_CHANGES"
  | "RESERVATION_GUIDE"
  | "PAYMENT_GUIDE"
  | "SCHOLARSHIP_STATUS"
  | "PRICE_INFO"
  | "REGISTRATION_REMINDER"
  | "MY_RESERVATIONS"
  | "PENDING_RESERVATIONS"
  | "PAYMENTS"
  | "INCIDENTS"
  | "SYSTEM_STATUS"
  | "MODULE_OVERVIEW"
  | "ACTION_PROPOSAL"
  | "SENSITIVE_ACTION"
  | "UNKNOWN";

export const cocineroToolRegistry = {
  publishedMenu: { id: "menu.published.list", source: "menu_entries" },
  ownReservations: { id: "reservations.own.list", source: "reservations" },
  pendingReservations: { id: "reservations.pending.count", source: "reservations" },
  paymentSummary: { id: "payments.pending.summary", source: "payment_references" },
  incidentSummary: { id: "incidents.open.summary", source: "incidents" },
  systemHealth: { id: "system.database.health", source: "database" },
  moduleOverview: { id: "modules.overview", source: "application_modules" },
  reservationCreateProposal: { id: "reservations.create.proposal", source: "reservations" },
  reservationCancelProposal: { id: "reservations.cancel.proposal", source: "reservations" },
  waitlistJoinProposal: { id: "reservations.waitlist.join.proposal", source: "reservation_waitlist" },
  waitlistCancelProposal: { id: "reservations.waitlist.cancel.proposal", source: "reservation_waitlist" },
  incidentCreateProposal: { id: "incidents.create.proposal", source: "incidents" },
  kitchenProductionProposal: { id: "kitchen.production.proposal", source: "kitchen_production" },
  notificationReadProposal: { id: "notifications.mark_read.proposal", source: "notifications" },
  scholarshipRequestProposal: { id: "scholarships.request.proposal", source: "scholarships" }
} as const;

export type CocineroToolId = (typeof cocineroToolRegistry)[keyof typeof cocineroToolRegistry]["id"];

export type CocineroToolExecution = {
  id: CocineroToolId;
  source: string;
  mode: "READ_ONLY";
  status: "SUCCESS" | "DENIED";
  executedAt: string;
  records: number;
};

function normalizeMessage(message: string): string {
  return message.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es-AR").trim();
}

export function classifyCocineroIntent(message: string): CocineroIntent {
  const normalized = normalizeMessage(message);
  if (/\b(cambiar|modificar|asignar|otorgar|aprobar|aproba|aprueba|autorizar|ejecutar|revertir|reembolsar|devolver|eliminar|borrar|crear usuario|cambiar rol|cambiar permiso|cambiar tarifa|cambiar configuracion|change|modify|assign|grant|approve|authorize|execute|reverse|refund|delete|create user|change role|change permission|change rate|change setting)\b/.test(normalized)) {
    return "SENSITIVE_ACTION";
  }
  if (/\b(cambio|cambios|modificacion|modificaciones|novedad|novedades|actualizado|actualizaron|change|changes|updated)\b/.test(normalized) && /\b(menu|menues|menú|menús|comida|almuerzo|cena)\b/.test(normalized)) return "MENU_CHANGES";
  if (/\b(semanal|esta semana|proxima semana|próxima semana|week|weekly)\b/.test(normalized) && /\b(menu|menues|menú|menús|almuerzo|cena)\b/.test(normalized)) return "WEEKLY_MENU";
  if (/\b(mi|mis|my)\b.{0,30}\b(reserva|reservas|reservation|reservations|ticket|tickets|booking|bookings)\b/.test(normalized)) return "MY_RESERVATIONS";
  if (/\b(reservas?|cupos?|bookings?|reservations?)\b/.test(normalized) && /\b(pendiente|pendientes|estado|resumen|cantidad|cuantas|cuantos|pending|status|summary|how many|count)\b/.test(normalized)) {
    return "PENDING_RESERVATIONS";
  }
  if (/\b(reservar|reserva|reservas|como hago|cómo hago|como reservar|cómo reservar|booking|reserve)\b/.test(normalized)) return "RESERVATION_GUIDE";
  if (/\b(alias|cbu|cb u|transferencia|como pagar|cómo pagar|metodo de pago|método de pago|payment|pay)\b/.test(normalized)) return "PAYMENT_GUIDE";
  if (/\b(beca|becas|scholarship|estipendio|solicitar beca)\b/.test(normalized)) return "SCHOLARSHIP_STATUS";
  if (/\b(precio|precios|tarifa|tarifas|cuanto cuesta|cuánto cuesta|price|cost)\b/.test(normalized)) return "PRICE_INFO";
  if (/\b(registrarme|registracion|registración|crear cuenta|sin cuenta|no estoy registrado|no estoy registrada|registrar|register|sign up|account)\b/.test(normalized)) return "REGISTRATION_REMINDER";
  if (/\b(menu|almuerzo|cena|comida|lunch|dinner|meal)\b/.test(normalized)) return "MENU";
  if (/\b(pagos?|referencias|acreditaciones|devoluciones|ajustes|payments?|references|reconciliation|refunds?)\b/.test(normalized)) return "PAYMENTS";
  if (/\b(incidentes?|reportes?|incidents?|reports?)\b/.test(normalized)) return "INCIDENTS";
  if (/\b(estado|salud|sistema|servicio|conectado|conexion|status|health|system|service|connected|connection)\b/.test(normalized)) return "SYSTEM_STATUS";
  if (/\b(hola|ayuda|ayudame|que podes|que puedes|funciones|opciones|hello|hi|help|what can you do|what can cocineroia do|options)\b/.test(normalized)) return "HELP";
  return "UNKNOWN";
}
