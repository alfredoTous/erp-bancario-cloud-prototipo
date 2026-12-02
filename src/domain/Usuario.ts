export const ROLES = [
  "CLIENTE_PERSONAL",
  "CLIENTE_CORPORATIVO",
  "ASESOR_COMERCIAL",
  "ANALISTA_CREDITO",
  "CAJERO",
  "GERENTE_OFICINA",
  "DIRECTOR_FINANCIERO",
  "OFICIAL_RIESGOS",
  "ANALISTA_CARTERA",
  "OFICIAL_CUMPLIMIENTO",
  "OFICIAL_SEGURIDAD",
  "AUDITOR",
  "ADMIN_TI",
] as const;

export type Rol = (typeof ROLES)[number];

export const NOMBRE_ROL: Record<Rol, string> = {
  CLIENTE_PERSONAL: "Cliente personal",
  CLIENTE_CORPORATIVO: "Cliente corporativo",
  ASESOR_COMERCIAL: "Asesor comercial",
  ANALISTA_CREDITO: "Analista de crédito",
  CAJERO: "Cajero",
  GERENTE_OFICINA: "Gerente de oficina",
  DIRECTOR_FINANCIERO: "Director financiero",
  OFICIAL_RIESGOS: "Oficial de riesgos",
  ANALISTA_CARTERA: "Analista de cartera",
  OFICIAL_CUMPLIMIENTO: "Oficial de cumplimiento",
  OFICIAL_SEGURIDAD: "Oficial de seguridad",
  AUDITOR: "Auditor",
  ADMIN_TI: "Administrador de TI",
};

/** Actor que ejecuta una operación (para trazabilidad y atribuciones). */
export interface Actor {
  usuario: string;
  rol: Rol;
  clienteId?: string;
}
