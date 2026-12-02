/** Plan Único de Cuentas (PUC) simplificado para el sector financiero colombiano. */
export const PUC = {
  CAJA: { codigo: "1105", nombre: "Caja" },
  CARTERA_CREDITOS: { codigo: "1411", nombre: "Cartera de créditos" },
  DEPOSITOS_CORRIENTE: { codigo: "2105", nombre: "Depósitos en cuenta corriente" },
  CDT: { codigo: "2107", nombre: "Certificados de depósito a término" },
  DEPOSITOS_AHORRO: { codigo: "2120", nombre: "Depósitos de ahorro" },
  INGRESOS_INTERESES: { codigo: "4102", nombre: "Ingresos por intereses de cartera" },
  CONTINGENTE_DEUDORA: { codigo: "6205", nombre: "Créditos aprobados no desembolsados" },
  CONTINGENTE_ACREEDORA: { codigo: "6305", nombre: "Contingentes por créditos aprobados (contra)" },
} as const;

export type CuentaContable = (typeof PUC)[keyof typeof PUC];

export function cuentaContableDeposito(tipo: "AHORRO" | "CORRIENTE"): CuentaContable {
  return tipo === "AHORRO" ? PUC.DEPOSITOS_AHORRO : PUC.DEPOSITOS_CORRIENTE;
}
