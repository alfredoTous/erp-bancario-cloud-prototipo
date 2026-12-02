/** Plan Único de Cuentas (PUC) simplificado para el sector financiero colombiano. */
export const PUC = {
  CAJA: { codigo: "1105", nombre: "Caja" },
  BANCO_REPUBLICA: { codigo: "1110", nombre: "Banco de la República" },
  INVERSIONES_TES: { codigo: "1302", nombre: "Inversiones en TES" },
  PROVISION_CARTERA: { codigo: "1498", nombre: "Provisión de cartera (CR)" },
  CARTERA_CREDITOS: { codigo: "1411", nombre: "Cartera de créditos" },
  DEPOSITOS_CORRIENTE: { codigo: "2105", nombre: "Depósitos en cuenta corriente" },
  CDT: { codigo: "2107", nombre: "Certificados de depósito a término" },
  DEPOSITOS_AHORRO: { codigo: "2120", nombre: "Depósitos de ahorro" },
  GMF_POR_PAGAR: { codigo: "2442", nombre: "GMF 4x1000 por pagar" },
  CAPITAL_SOCIAL: { codigo: "3105", nombre: "Capital suscrito y pagado" },
  INGRESOS_INTERESES: { codigo: "4102", nombre: "Ingresos por intereses de cartera" },
  INGRESOS_INVERSIONES: { codigo: "4108", nombre: "Ingresos por valoración de inversiones" },
  GASTO_INTERESES: { codigo: "5102", nombre: "Gastos por intereses de depósitos" },
  GASTO_PROVISIONES: { codigo: "5190", nombre: "Gasto por provisión de cartera" },
  GASTO_OPERATIVO: { codigo: "5195", nombre: "Gastos operativos diversos" },
  CONTINGENTE_DEUDORA: { codigo: "6205", nombre: "Créditos aprobados no desembolsados" },
  CONTINGENTE_ACREEDORA: { codigo: "6305", nombre: "Contingentes por créditos aprobados (contra)" },
} as const;

export type CuentaContable = (typeof PUC)[keyof typeof PUC];

export function cuentaContableDeposito(tipo: "AHORRO" | "CORRIENTE"): CuentaContable {
  return tipo === "AHORRO" ? PUC.DEPOSITOS_AHORRO : PUC.DEPOSITOS_CORRIENTE;
}

/** Catálogo navegable (para asientos manuales de ajuste). */
export const CATALOGO_PUC: CuentaContable[] = Object.values(PUC);

export function cuentaPorCodigo(codigo: string): CuentaContable | undefined {
  return CATALOGO_PUC.find((c) => c.codigo === codigo);
}
