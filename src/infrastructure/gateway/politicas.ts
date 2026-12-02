import { Rol } from "@/domain/Usuario";

const CLIENTES: Rol[] = ["CLIENTE_PERSONAL", "CLIENTE_CORPORATIVO"];
const CREDITO: Rol[] = ["ANALISTA_CREDITO", "GERENTE_OFICINA", "DIRECTOR_FINANCIERO"];
const INTERNOS: Rol[] = ["ASESOR_COMERCIAL", "ANALISTA_CREDITO", "CAJERO", "GERENTE_OFICINA", "DIRECTOR_FINANCIERO", "OFICIAL_RIESGOS", "AUDITOR"];

export interface Pagina {
  ruta: string;
  titulo: string;
  descripcion: string;
  roles: Rol[];
}

/** Pantallas del ERP y los roles que pueden verlas (menú lateral + control del gateway). */
export const PAGINAS: Pagina[] = [
  { ruta: "/cliente", titulo: "Mis productos", descripcion: "Portal cliente / empresarial", roles: CLIENTES },
  { ruta: "/backoffice", titulo: "Backoffice", descripcion: "Clientes, KYC, cuentas y CDT", roles: ["ASESOR_COMERCIAL", "GERENTE_OFICINA"] },
  { ruta: "/creditos", titulo: "Bandeja de créditos", descripcion: "Evaluar, aprobar y desembolsar", roles: [...CREDITO, "ASESOR_COMERCIAL"] },
  { ruta: "/caja", titulo: "Caja", descripcion: "Pagos y recaudos", roles: ["CAJERO", "GERENTE_OFICINA"] },
  { ruta: "/contabilidad", titulo: "Contabilidad", descripcion: "Libro diario y balance", roles: ["DIRECTOR_FINANCIERO", "GERENTE_OFICINA", "AUDITOR"] },
  { ruta: "/riesgos", titulo: "Riesgos y AML", descripcion: "Alertas AML y fraude", roles: ["OFICIAL_RIESGOS", "AUDITOR", "DIRECTOR_FINANCIERO"] },
  { ruta: "/auditoria", titulo: "Auditoría", descripcion: "Trazabilidad de operaciones", roles: ["AUDITOR", "ADMIN_TI"] },
  { ruta: "/bi", titulo: "BI / KPIs", descripcion: "Indicadores desde el Data Lake", roles: ["GERENTE_OFICINA", "DIRECTOR_FINANCIERO", "AUDITOR"] },
  { ruta: "/admin", titulo: "Admin TI", descripcion: "Servicios y bus de eventos", roles: ["ADMIN_TI"] },
];

export function paginaInicio(rol: Rol): string {
  return PAGINAS.find((p) => p.roles.includes(rol))?.ruta ?? "/login";
}

interface ReglaApi {
  metodo: "GET" | "POST" | "*";
  patron: RegExp;
  roles: Rol[] | "PUBLICO";
}

/** Políticas del API Gateway: método + ruta -> roles autorizados. Lo no listado se deniega. */
export const REGLAS_API: ReglaApi[] = [
  { metodo: "*", patron: /^\/api\/sesion(\/opciones)?$/, roles: "PUBLICO" },
  { metodo: "GET", patron: /^\/api\/clientes$/, roles: INTERNOS },
  { metodo: "POST", patron: /^\/api\/clientes$/, roles: ["ASESOR_COMERCIAL", "GERENTE_OFICINA"] },
  { metodo: "GET", patron: /^\/api\/clientes\/[^/]+\/posicion$/, roles: [...CLIENTES, ...INTERNOS] },
  { metodo: "POST", patron: /^\/api\/cuentas$/, roles: ["ASESOR_COMERCIAL", "GERENTE_OFICINA"] },
  { metodo: "POST", patron: /^\/api\/cdts$/, roles: [...CLIENTES, "ASESOR_COMERCIAL", "GERENTE_OFICINA"] },
  { metodo: "GET", patron: /^\/api\/creditos$/, roles: [...CREDITO, "ASESOR_COMERCIAL"] },
  { metodo: "POST", patron: /^\/api\/creditos$/, roles: [...CLIENTES, "ASESOR_COMERCIAL"] },
  { metodo: "POST", patron: /^\/api\/creditos\/[^/]+\/(decision|desembolso)$/, roles: CREDITO },
  { metodo: "GET", patron: /^\/api\/creditos\/[^/]+\/cuotas$/, roles: [...CLIENTES, ...CREDITO, "CAJERO", "ASESOR_COMERCIAL", "AUDITOR"] },
  { metodo: "POST", patron: /^\/api\/pagos$/, roles: [...CLIENTES, "CAJERO", "GERENTE_OFICINA"] },
  { metodo: "GET", patron: /^\/api\/contabilidad$/, roles: ["DIRECTOR_FINANCIERO", "GERENTE_OFICINA", "AUDITOR"] },
  { metodo: "GET", patron: /^\/api\/riesgos\/alertas$/, roles: ["OFICIAL_RIESGOS", "AUDITOR", "DIRECTOR_FINANCIERO"] },
  { metodo: "POST", patron: /^\/api\/riesgos\/alertas\/[^/]+$/, roles: ["OFICIAL_RIESGOS"] },
  { metodo: "GET", patron: /^\/api\/auditoria$/, roles: ["AUDITOR", "ADMIN_TI"] },
  { metodo: "GET", patron: /^\/api\/bi$/, roles: ["GERENTE_OFICINA", "DIRECTOR_FINANCIERO", "AUDITOR"] },
  { metodo: "GET", patron: /^\/api\/plataforma$/, roles: ["ADMIN_TI"] },
];

export type Decision = "PERMITIR" | "NO_AUTENTICADO" | "PROHIBIDO";

export function autorizarApi(ruta: string, metodo: string, rol: Rol | null): Decision {
  const regla = REGLAS_API.find((r) => (r.metodo === "*" || r.metodo === metodo) && r.patron.test(ruta));
  if (regla?.roles === "PUBLICO") return "PERMITIR";
  if (!rol) return "NO_AUTENTICADO";
  return regla && regla.roles.includes(rol) ? "PERMITIR" : "PROHIBIDO";
}

export function autorizarPagina(ruta: string, rol: Rol): boolean {
  const pagina = PAGINAS.find((p) => ruta === p.ruta || ruta.startsWith(p.ruta + "/"));
  return !pagina || pagina.roles.includes(rol);
}
