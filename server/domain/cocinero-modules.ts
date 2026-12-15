import { hasPermission, type Role } from "../../shared/domain";

export const cocineroModuleIds = [
  "GENERAL",
  "RESERVAS",
  "ESPERA",
  "MENU",
  "CATALOGO",
  "COCINA",
  "TICKETS",
  "INCIDENTES",
  "OPERACION",
  "SEGURIDAD",
  "AUDITORIA",
  "PAGOS",
  "TURNOS",
  "FINANZAS",
  "EXPEDIENTES",
  "AGENTES",
  "BECAS",
  "CREDITOS_COMIDA",
  "BENEFICIOS",
  "PERFIL",
  "ACCESIBILIDAD",
  "SESIONES",
  "USUARIOS",
  "INFORMES",
  "TARIFAS",
  "CONFIGURACION",
  "EVENTOS",
  "CARRUSEL",
  "NOTIFICACIONES",
  "OUTBOX",
  "INVENTARIO",
  "TAREAS",
  "REPORTES"
] as const;

export type CocineroModuleId = (typeof cocineroModuleIds)[number];
export type CocineroModuleSelection = CocineroModuleId | "TODOS";

export const cocineroModuleLabels: Record<CocineroModuleId, string> = {
  GENERAL: "Resumen general",
  RESERVAS: "Reservas",
  ESPERA: "Lista de espera",
  MENU: "Menú semanal",
  CATALOGO: "Catálogo de alimentos",
  COCINA: "Cocina y producción",
  TICKETS: "Tickets",
  INCIDENTES: "Incidentes",
  OPERACION: "Operación",
  SEGURIDAD: "Seguridad",
  AUDITORIA: "Auditoría",
  PAGOS: "Pagos y referencias",
  TURNOS: "Turnos",
  FINANZAS: "Conciliación financiera",
  EXPEDIENTES: "Expedientes financieros",
  AGENTES: "Agentes digitales",
  BECAS: "Becas",
  CREDITOS_COMIDA: "Créditos de comida",
  BENEFICIOS: "Beneficios",
  PERFIL: "Perfil",
  ACCESIBILIDAD: "Accesibilidad",
  SESIONES: "Sesiones",
  USUARIOS: "Usuarios",
  INFORMES: "Informes de usuarios",
  TARIFAS: "Tarifas",
  CONFIGURACION: "Configuración",
  EVENTOS: "Eventos y noticias",
  CARRUSEL: "Carrusel institucional",
  NOTIFICACIONES: "Notificaciones",
  OUTBOX: "Cola de notificaciones",
  INVENTARIO: "Inventario",
  TAREAS: "Tareas internas",
  REPORTES: "Informes operativos"
};

const moduleKeywords: ReadonlyArray<[CocineroModuleId, RegExp]> = [
  ["RESERVAS", /\b(reserva|reservas|booking|bookings)\b/],
  ["ESPERA", /\b(lista de espera|lista de espera|waitlist|fila de espera)\b/],
  ["MENU", /\b(menu|menues|menú|menús|almuerzo|cena)\b/],
  ["CATALOGO", /\b(catalogo|catálogo|alimentos|alergenos|alérgenos|comidas)\b/],
  ["COCINA", /\b(cocina|produccion|producción|porciones)\b/],
  ["TICKETS", /\b(ticket|tickets|qr|escaneos)\b/],
  ["INCIDENTES", /\b(incidente|incidentes)\b/],
  ["OPERACION", /\b(operacion|operación|capacidad|estadisticas|estadísticas)\b/],
  ["SEGURIDAD", /\b(seguridad|ciberseguridad|defensa)\b/],
  ["PAGOS", /\b(pago|pagos|referencia|referencias|comprobante)\b/],
  ["TURNOS", /\b(turno|turnos|roster)\b/],
  ["FINANZAS", /\b(finanza|finanzas|conciliacion|conciliación|caja|recaudacion|recaudación)\b/],
  ["EXPEDIENTES", /\b(expediente|expedientes|financiamiento|financiamiento)\b/],
  ["AGENTES", /\b(agente|agentes|delegacion|delegación|automatizacion|automatización)\b/],
  ["BECAS", /\b(beca|becas|estipendio)\b/],
  ["CREDITOS_COMIDA", /\b(credito de comida|creditos de comida|crédito de comida|créditos de comida)\b/],
  ["BENEFICIOS", /\b(beneficio|beneficios)\b/],
  ["PERFIL", /\b(perfil|datos personales)\b/],
  ["ACCESIBILIDAD", /\b(accesibilidad|contraste|lectura asistida)\b/],
  ["SESIONES", /\b(sesion|sesiones|dispositivo|cerrar sesiones)\b/],
  ["USUARIOS", /\b(usuario|usuarios|cuentas)\b/],
  ["INFORMES", /\b(informe de usuarios|informes de usuarios)\b/],
  ["TARIFAS", /\b(tarifa|tarifas|precio|precios)\b/],
  ["CONFIGURACION", /\b(configuracion|configuración|ajustes del sistema|cierres)\b/],
  ["EVENTOS", /\b(evento|eventos|noticia|noticias|comunicado|comunicados)\b/],
  ["CARRUSEL", /\b(carrusel|foto|fotografias|fotografías|imagenes|imágenes)\b/],
  ["NOTIFICACIONES", /\b(notificacion|notificaciones|avisos)\b/],
  ["OUTBOX", /\b(cola de notificaciones|notificaciones fallidas|reintentos)\b/],
  ["INVENTARIO", /\b(inventario|stock|existencias|insumos)\b/],
  ["TAREAS", /\b(tarea interna|tareas internas|pendientes internos)\b/],
  ["REPORTES", /\b(reporte|reportes|estadistica|estadísticas|informe operativo)\b/]
];

export function classifyCocineroModule(message: string): CocineroModuleSelection | null {
  const normalized = message.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es-AR");
  if (/\b(todos los modulos|todos los módulos|todas las areas|todas las áreas|resumen general|estado general|all modules|all areas)\b/.test(normalized)) {
    return "TODOS";
  }
  for (const [module, pattern] of moduleKeywords) {
    if (pattern.test(normalized)) return module;
  }
  return null;
}

export function canReadCocineroModule(module: CocineroModuleId, role: Role): boolean {
  switch (module) {
    case "GENERAL":
    case "EVENTOS":
    case "CARRUSEL":
    case "NOTIFICACIONES":
    case "PERFIL":
    case "ACCESIBILIDAD":
    case "SESIONES":
    case "TARIFAS":
    case "REPORTES":
      return true;
    case "RESERVAS":
    case "ESPERA":
    case "TICKETS":
      return hasPermission(role, "reservations:read:own") || hasPermission(role, "reservations:read:all");
    case "MENU":
      return hasPermission(role, "menu:read");
    case "CATALOGO":
      return hasPermission(role, "menu:manage");
    case "COCINA":
      return hasPermission(role, "kitchen:read");
    case "INCIDENTES":
      return hasPermission(role, "incidents:read") || hasPermission(role, "incidents:create");
    case "OPERACION":
      return hasPermission(role, "statistics:read");
    case "SEGURIDAD":
    case "AUDITORIA":
      return hasPermission(role, "audit:read");
    case "PAGOS":
      return true;
    case "TURNOS":
      return hasPermission(role, "reservations:read:all");
    case "FINANZAS":
      return hasPermission(role, "payments:read");
    case "EXPEDIENTES":
      return role === "SUPERVISOR" || role === "ADMINISTRADOR_LOCAL";
    case "AGENTES":
      return hasPermission(role, "statistics:read");
    case "BECAS":
      return role === "ALUMNO" || hasPermission(role, "scholarships:read");
    case "CREDITOS_COMIDA":
      return role === "ALUMNO" || hasPermission(role, "scholarships:manage");
    case "BENEFICIOS":
      return role === "ALUMNO" || hasPermission(role, "scholarships:manage");
    case "USUARIOS":
    case "INFORMES":
      return hasPermission(role, "users:read");
    case "CONFIGURACION":
      return hasPermission(role, "settings:manage");
    case "OUTBOX":
      return role === "SUPERVISOR" || role === "ADMINISTRADOR_LOCAL";
    case "INVENTARIO":
    case "TAREAS":
      return false;
  }
}
