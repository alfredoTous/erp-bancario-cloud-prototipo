const cop = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const fechaHora = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" });
const fechaCorta = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeZone: "America/Bogota" });

/** Montos en pesos colombianos con formato es-CO (ej. $ 1.250.000). */
export const formatoCOP = (valor: number): string => cop.format(valor);
export const formatoFechaHora = (f: Date): string => fechaHora.format(f);
export const formatoFecha = (f: Date): string => fechaCorta.format(f);
export const formatoPorcentaje = (v: number, decimales = 2): string =>
  `${(v * 100).toLocaleString("es-CO", { minimumFractionDigits: decimales, maximumFractionDigits: decimales })} %`;

export const ETIQUETAS: Record<string, string> = {
  AHORRO: "Cuenta de ahorro",
  CORRIENTE: "Cuenta corriente",
  HIPOTECARIO: "Hipotecario",
  VEHICULAR: "Vehicular",
  EDUCATIVO: "Educativo",
  LIBRE_INVERSION: "Libre inversión",
  NATURAL: "Persona natural",
  JURIDICA: "Persona jurídica",
  APERTURA: "Apertura",
  DEPOSITO: "Depósito",
  RETIRO: "Retiro",
  CONSTITUCION_CDT: "Constitución CDT",
  DESEMBOLSO: "Desembolso",
  PAGO_CUOTA: "Pago de cuota",
  RECAUDO: "Recaudo",
  TRANSFERENCIA: "Transferencia",
  INTERES_AHORRO: "Intereses de ahorro",
  REDENCION_CDT: "Redención de CDT",
  GMF: "GMF 4x1000",
  AML_UMBRAL: "AML: monto sobre umbral",
  AML_ACUMULADO_DIA: "AML: acumulado diario",
  FRAUDE_MONTO_ATIPICO: "Fraude: monto atípico",
};

export const etiqueta = (clave: string): string => ETIQUETAS[clave] ?? clave;
