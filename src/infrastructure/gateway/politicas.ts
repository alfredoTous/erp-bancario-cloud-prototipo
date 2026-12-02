import { ROLES, Rol } from "@/domain/Usuario";

const CLIENTES: Rol[] = ["CLIENTE_PERSONAL", "CLIENTE_CORPORATIVO"];
const CREDITO: Rol[] = ["ANALISTA_CREDITO", "GERENTE_OFICINA", "DIRECTOR_FINANCIERO"];
const INTERNOS: Rol[] = ROLES.filter((r) => !CLIENTES.includes(r));
const TODOS: Rol[] = [...ROLES];

/** Dominios funcionales del ERP (sección "Arquitectura funcional" del enunciado). */
export const GRUPOS = [
  "Canales digitales",
  "Clientes (CRM)",
  "Captación y colocación",
  "Operaciones",
  "Gestión financiera",
  "Riesgos y cumplimiento",
  "BI y analítica",
  "Gobierno, seguridad y TI",
  "Solución",
] as const;
export type Grupo = (typeof GRUPOS)[number];

export interface Pagina {
  ruta: string;
  titulo: string;
  descripcion: string;
  grupo: Grupo;
  casos: string[];
  roles: Rol[];
}

/** Pantallas del ERP y los roles que pueden verlas (menú lateral + control del gateway). */
export const PAGINAS: Pagina[] = [
  { ruta: "/cliente", titulo: "Portal cliente", descripcion: "Productos, transferencias, CDT y créditos", grupo: "Canales digitales", casos: ["UC-002", "UC-003", "UC-004", "UC-005", "UC-006", "UC-010"], roles: CLIENTES },
  { ruta: "/movil", titulo: "App móvil", descripcion: "Banca móvil simulada", grupo: "Canales digitales", casos: ["UC-005", "UC-010"], roles: CLIENTES },
  { ruta: "/backoffice", titulo: "Vinculación y KYC", descripcion: "Clientes, expediente, cuentas y CDT", grupo: "Clientes (CRM)", casos: ["UC-001", "UC-002", "UC-003", "UC-004"], roles: ["ASESOR_COMERCIAL", "GERENTE_OFICINA"] },
  { ruta: "/creditos", titulo: "Bandeja de créditos", descripcion: "Evaluar, aprobar y desembolsar", grupo: "Captación y colocación", casos: ["UC-006", "UC-007", "UC-008", "UC-009"], roles: [...CREDITO, "ASESOR_COMERCIAL"] },
  { ruta: "/cartera", titulo: "Cartera y cobranza", descripcion: "Mora, calificación y provisiones", grupo: "Captación y colocación", casos: ["UC-011"], roles: ["ANALISTA_CARTERA", "GERENTE_OFICINA", "DIRECTOR_FINANCIERO", "ANALISTA_CREDITO"] },
  { ruta: "/caja", titulo: "Caja", descripcion: "Pagos, recaudos, retiros y traslados", grupo: "Operaciones", casos: ["UC-010"], roles: ["CAJERO", "GERENTE_OFICINA"] },
  { ruta: "/operaciones", titulo: "Operaciones", descripcion: "Transacciones, conciliación y cierre", grupo: "Operaciones", casos: ["UC-009", "UC-010", "UC-012"], roles: ["GERENTE_OFICINA", "DIRECTOR_FINANCIERO", "AUDITOR", "ADMIN_TI"] },
  { ruta: "/contabilidad", titulo: "Contabilidad", descripcion: "Libro, balance y estados financieros", grupo: "Gestión financiera", casos: ["UC-012"], roles: ["DIRECTOR_FINANCIERO", "GERENTE_OFICINA", "AUDITOR"] },
  { ruta: "/tesoreria", titulo: "Tesorería", descripcion: "Liquidez, encaje e inversiones", grupo: "Gestión financiera", casos: ["UC-012"], roles: ["DIRECTOR_FINANCIERO"] },
  { ruta: "/presupuesto", titulo: "Presupuesto", descripcion: "Ejecución presupuestal", grupo: "Gestión financiera", casos: ["UC-012"], roles: ["DIRECTOR_FINANCIERO", "GERENTE_OFICINA"] },
  { ruta: "/riesgos", titulo: "Riesgos", descripcion: "AML, fraude, crédito y operacional", grupo: "Riesgos y cumplimiento", casos: ["UC-013"], roles: ["OFICIAL_RIESGOS", "AUDITOR", "DIRECTOR_FINANCIERO"] },
  { ruta: "/cumplimiento", titulo: "Informes regulatorios", descripcion: "UIAF, Superfinanciera, BanRep", grupo: "Riesgos y cumplimiento", casos: ["UC-014"], roles: ["OFICIAL_CUMPLIMIENTO", "OFICIAL_RIESGOS", "AUDITOR"] },
  { ruta: "/bi", titulo: "Dashboard BI", descripcion: "KPIs desde el Data Lake", grupo: "BI y analítica", casos: ["UC-018"], roles: ["GERENTE_OFICINA", "DIRECTOR_FINANCIERO", "AUDITOR"] },
  { ruta: "/datos", titulo: "Data Lake y modelos", descripcion: "Catálogo, calidad y predicción", grupo: "BI y analítica", casos: ["UC-018"], roles: ["ADMIN_TI", "DIRECTOR_FINANCIERO", "OFICIAL_RIESGOS"] },
  { ruta: "/seguridad", titulo: "Identidades y accesos", descripcion: "Usuarios, MFA y SIEM", grupo: "Gobierno, seguridad y TI", casos: ["UC-015"], roles: ["OFICIAL_SEGURIDAD", "ADMIN_TI"] },
  { ruta: "/auditoria", titulo: "Auditoría", descripcion: "Trazabilidad e integridad", grupo: "Gobierno, seguridad y TI", casos: ["UC-019"], roles: ["AUDITOR", "ADMIN_TI", "OFICIAL_SEGURIDAD"] },
  { ruta: "/infraestructura", titulo: "Infraestructura cloud", descripcion: "Componentes, métricas y trazas", grupo: "Gobierno, seguridad y TI", casos: ["UC-016"], roles: ["ADMIN_TI"] },
  { ruta: "/respaldo", titulo: "Respaldo y DR", descripcion: "Snapshots, restauración y failover", grupo: "Gobierno, seguridad y TI", casos: ["UC-017"], roles: ["ADMIN_TI"] },
  { ruta: "/canales", titulo: "Canales digitales", descripcion: "Habilitación y límites", grupo: "Gobierno, seguridad y TI", casos: ["UC-020"], roles: ["ADMIN_TI"] },
  { ruta: "/admin", titulo: "Bus de eventos", descripcion: "Kafka simulado e integración ERP", grupo: "Gobierno, seguridad y TI", casos: ["UC-016"], roles: ["ADMIN_TI"] },
  { ruta: "/arquitectura", titulo: "Mapa de la solución", descripcion: "Clean Architecture y cobertura", grupo: "Solución", casos: [], roles: TODOS },
];

/** Rutas visibles sin sesión. */
export const PAGINAS_PUBLICAS = ["/login", "/arquitectura"];

const INICIO: Partial<Record<Rol, string>> = {
  DIRECTOR_FINANCIERO: "/contabilidad",
  AUDITOR: "/auditoria",
  ADMIN_TI: "/infraestructura",
  OFICIAL_SEGURIDAD: "/seguridad",
  GERENTE_OFICINA: "/bi",
};

export function paginaInicio(rol: Rol): string {
  return INICIO[rol] ?? PAGINAS.find((p) => p.roles.includes(rol))?.ruta ?? "/login";
}

interface ReglaApi {
  metodo: "GET" | "POST" | "DELETE" | "*";
  patron: RegExp;
  roles: Rol[] | "PUBLICO";
}

const ID = "[^/]+";
const r = (metodo: ReglaApi["metodo"], ruta: string, roles: ReglaApi["roles"]): ReglaApi => ({ metodo, patron: new RegExp(`^/api/${ruta}$`), roles });

/** Políticas del API Gateway: método + ruta -> roles autorizados. Lo no listado se deniega. */
export const REGLAS_API: ReglaApi[] = [
  r("*", "sesion(/opciones)?", "PUBLICO"),
  r("GET", "operaciones/fecha", TODOS),
  // Clientes (CRM) — UC-001
  r("GET", "clientes", INTERNOS),
  r("POST", "clientes", ["ASESOR_COMERCIAL", "GERENTE_OFICINA"]),
  r("GET", `clientes/${ID}/posicion`, TODOS),
  r("POST", `clientes/${ID}/actualizar`, [...CLIENTES, "ASESOR_COMERCIAL", "GERENTE_OFICINA"]),
  r("GET", `clientes/${ID}/expediente`, [...CLIENTES, "ASESOR_COMERCIAL", "GERENTE_OFICINA", "AUDITOR", "OFICIAL_CUMPLIMIENTO"]),
  r("POST", `clientes/${ID}/expediente`, [...CLIENTES, "ASESOR_COMERCIAL", "GERENTE_OFICINA"]),
  r("GET", `documentos/${ID}`, [...CLIENTES, "ASESOR_COMERCIAL", "GERENTE_OFICINA", "AUDITOR", "OFICIAL_CUMPLIMIENTO"]),
  r("GET", `clientes/${ID}/notificaciones`, CLIENTES),
  // Captación — UC-002 a UC-004
  r("POST", "cuentas", ["ASESOR_COMERCIAL", "GERENTE_OFICINA"]),
  r("POST", "cdts", [...CLIENTES, "ASESOR_COMERCIAL", "GERENTE_OFICINA"]),
  r("POST", `cdts/${ID}/redimir`, [...CLIENTES, "ASESOR_COMERCIAL", "GERENTE_OFICINA"]),
  // Colocación — UC-006 a UC-009, UC-011
  r("GET", "creditos", [...CREDITO, "ASESOR_COMERCIAL"]),
  r("POST", "creditos", [...CLIENTES, "ASESOR_COMERCIAL"]),
  r("POST", `creditos/${ID}/(decision|desembolso)`, CREDITO),
  r("GET", `creditos/${ID}/cuotas`, [...CLIENTES, ...CREDITO, "CAJERO", "ASESOR_COMERCIAL", "AUDITOR", "ANALISTA_CARTERA"]),
  r("GET", "cartera", ["ANALISTA_CARTERA", "GERENTE_OFICINA", "DIRECTOR_FINANCIERO", "ANALISTA_CREDITO", "OFICIAL_RIESGOS", "AUDITOR"]),
  r("GET", `cartera/${ID}/gestiones`, ["ANALISTA_CARTERA", "GERENTE_OFICINA", "DIRECTOR_FINANCIERO", "ANALISTA_CREDITO", "AUDITOR"]),
  r("POST", `cartera/${ID}/gestiones`, ["ANALISTA_CARTERA", "GERENTE_OFICINA"]),
  r("POST", "cartera/provisiones", ["ANALISTA_CARTERA", "DIRECTOR_FINANCIERO"]),
  // Operaciones — UC-010
  r("POST", "pagos", [...CLIENTES, "CAJERO", "GERENTE_OFICINA"]),
  r("POST", "transferencias", [...CLIENTES, "CAJERO", "ASESOR_COMERCIAL", "GERENTE_OFICINA"]),
  r("POST", "nomina", ["CLIENTE_CORPORATIVO"]),
  r("GET", "transacciones", ["GERENTE_OFICINA", "DIRECTOR_FINANCIERO", "AUDITOR", "ADMIN_TI", "OFICIAL_RIESGOS", "OFICIAL_CUMPLIMIENTO"]),
  r("GET", "conciliaciones", ["GERENTE_OFICINA", "DIRECTOR_FINANCIERO", "AUDITOR", "ADMIN_TI"]),
  r("POST", "conciliaciones", ["GERENTE_OFICINA", "DIRECTOR_FINANCIERO", "ADMIN_TI"]),
  r("POST", "operaciones/cierre", ["DIRECTOR_FINANCIERO", "ADMIN_TI"]),
  // Gestión financiera — UC-012
  r("GET", "contabilidad", ["DIRECTOR_FINANCIERO", "GERENTE_OFICINA", "AUDITOR"]),
  r("GET", "contabilidad/estados", ["DIRECTOR_FINANCIERO", "GERENTE_OFICINA", "AUDITOR"]),
  r("GET", "contabilidad/catalogo", ["DIRECTOR_FINANCIERO"]),
  r("POST", "contabilidad/asientos", ["DIRECTOR_FINANCIERO"]),
  r("GET", "tesoreria", ["DIRECTOR_FINANCIERO"]),
  r("POST", "tesoreria/inversiones", ["DIRECTOR_FINANCIERO"]),
  r("GET", "presupuesto", ["DIRECTOR_FINANCIERO", "GERENTE_OFICINA"]),
  r("POST", "presupuesto", ["DIRECTOR_FINANCIERO"]),
  // Riesgos y cumplimiento — UC-013, UC-014
  r("GET", "riesgos/alertas", ["OFICIAL_RIESGOS", "AUDITOR", "DIRECTOR_FINANCIERO", "OFICIAL_CUMPLIMIENTO"]),
  r("POST", `riesgos/alertas/${ID}`, ["OFICIAL_RIESGOS"]),
  r("GET", "riesgos/incidentes", ["OFICIAL_RIESGOS", "AUDITOR", "DIRECTOR_FINANCIERO", "ADMIN_TI"]),
  r("POST", "riesgos/incidentes", ["OFICIAL_RIESGOS", "ADMIN_TI", "GERENTE_OFICINA"]),
  r("POST", `riesgos/incidentes/${ID}`, ["OFICIAL_RIESGOS"]),
  r("GET", "cumplimiento/(informes|tipos)", ["OFICIAL_CUMPLIMIENTO", "OFICIAL_RIESGOS", "AUDITOR", "DIRECTOR_FINANCIERO"]),
  r("POST", "cumplimiento/informes", ["OFICIAL_CUMPLIMIENTO", "OFICIAL_RIESGOS"]),
  // BI — UC-018
  r("GET", "bi", ["GERENTE_OFICINA", "DIRECTOR_FINANCIERO", "AUDITOR"]),
  r("GET", "datalake(/modelos)?", ["ADMIN_TI", "DIRECTOR_FINANCIERO", "OFICIAL_RIESGOS", "GERENTE_OFICINA", "AUDITOR"]),
  // Gobierno y TI — UC-015 a UC-020
  r("GET", "seguridad/usuarios", ["OFICIAL_SEGURIDAD", "ADMIN_TI"]),
  r("POST", "seguridad/usuarios", ["OFICIAL_SEGURIDAD"]),
  r("POST", `seguridad/usuarios/${ID}`, ["OFICIAL_SEGURIDAD"]),
  r("GET", "seguridad/accesos", ["OFICIAL_SEGURIDAD", "ADMIN_TI", "AUDITOR"]),
  r("GET", "auditoria", ["AUDITOR", "ADMIN_TI", "OFICIAL_SEGURIDAD"]),
  r("POST", "auditoria/integridad", ["AUDITOR", "OFICIAL_SEGURIDAD"]),
  r("POST", `auditoria/${ID}/prueba`, ["AUDITOR"]),
  r("GET", "infraestructura", ["ADMIN_TI"]),
  r("POST", `infraestructura/${ID}`, ["ADMIN_TI"]),
  r("GET", "respaldos", ["ADMIN_TI"]),
  r("POST", "respaldos(/dr)?", ["ADMIN_TI"]),
  r("POST", `respaldos/${ID}/restaurar`, ["ADMIN_TI"]),
  r("GET", "canales", ["ADMIN_TI"]),
  r("POST", `canales/${ID}`, ["ADMIN_TI"]),
  r("GET", "plataforma", ["ADMIN_TI"]),
];

export type Decision = "PERMITIR" | "NO_AUTENTICADO" | "PROHIBIDO";

export function autorizarApi(ruta: string, metodo: string, rol: Rol | null): Decision {
  const regla = REGLAS_API.find((x) => (x.metodo === "*" || x.metodo === metodo) && x.patron.test(ruta));
  if (regla?.roles === "PUBLICO") return "PERMITIR";
  if (!rol) return "NO_AUTENTICADO";
  return regla && regla.roles.includes(rol) ? "PERMITIR" : "PROHIBIDO";
}

export function esApiPublica(ruta: string): boolean {
  return REGLAS_API.some((x) => x.roles === "PUBLICO" && x.patron.test(ruta));
}

export function autorizarPagina(ruta: string, rol: Rol): boolean {
  const pagina = PAGINAS.find((p) => ruta === p.ruta || ruta.startsWith(p.ruta + "/"));
  return !pagina || pagina.roles.includes(rol);
}

/** Matriz rol x pantalla (se muestra en Identidades y accesos). */
export function matrizPermisos() {
  return PAGINAS.filter((p) => p.grupo !== "Solución").map((p) => ({ ruta: p.ruta, titulo: p.titulo, grupo: p.grupo, roles: p.roles }));
}
