import { Credito } from "./Credito";

/**
 * Calificación de cartera por altura de mora (modelo simplificado inspirado en la
 * Superintendencia Financiera): A normal, B aceptable, C apreciable, D significativo, E incobrabilidad.
 */
export type Calificacion = "A" | "B" | "C" | "D" | "E";

export const RANGOS_CALIFICACION: { calificacion: Calificacion; desde: number; hasta: number; provision: number; descripcion: string }[] = [
  { calificacion: "A", desde: 0, hasta: 30, provision: 0.01, descripcion: "Riesgo normal" },
  { calificacion: "B", desde: 31, hasta: 60, provision: 0.05, descripcion: "Riesgo aceptable" },
  { calificacion: "C", desde: 61, hasta: 90, provision: 0.2, descripcion: "Riesgo apreciable" },
  { calificacion: "D", desde: 91, hasta: 180, provision: 0.5, descripcion: "Riesgo significativo" },
  { calificacion: "E", desde: 181, hasta: Number.POSITIVE_INFINITY, provision: 1, descripcion: "Riesgo de incobrabilidad" },
];

export function calificarPorMora(diasMora: number): Calificacion {
  return RANGOS_CALIFICACION.find((r) => diasMora >= r.desde && diasMora <= r.hasta)!.calificacion;
}

export function porcentajeProvision(c: Calificacion): number {
  return RANGOS_CALIFICACION.find((r) => r.calificacion === c)!.provision;
}

/** Bandas de edad de cartera (aging) usadas en cobranza. */
export const BANDAS_MORA = ["Al día", "1-30", "31-60", "61-90", "91-180", "> 180"] as const;
export type BandaMora = (typeof BANDAS_MORA)[number];

export function bandaMora(dias: number): BandaMora {
  if (dias <= 0) return "Al día";
  if (dias <= 30) return "1-30";
  if (dias <= 60) return "31-60";
  if (dias <= 90) return "61-90";
  if (dias <= 180) return "91-180";
  return "> 180";
}

export interface PosicionCartera {
  credito: Credito;
  diasMora: number;
  calificacion: Calificacion;
  saldoCapital: number;
  valorVencido: number;
  provisionRequerida: number;
  banda: BandaMora;
}

export function evaluarCredito(credito: Credito, hoy: Date): PosicionCartera {
  const diasMora = credito.diasMora(hoy);
  const calificacion = calificarPorMora(diasMora);
  const saldoCapital = credito.saldoCapital;
  return {
    credito, diasMora, calificacion, saldoCapital, valorVencido: credito.valorVencido(hoy),
    provisionRequerida: Math.round(saldoCapital * porcentajeProvision(calificacion)), banda: bandaMora(diasMora),
  };
}

/** Estrategia de cobranza sugerida según la altura de mora. */
export function estrategiaCobranza(diasMora: number): string {
  if (diasMora <= 0) return "Sin gestión";
  if (diasMora <= 30) return "Cobranza preventiva: SMS y push recordatorio";
  if (diasMora <= 60) return "Cobranza administrativa: llamada del call center";
  if (diasMora <= 90) return "Cobranza prejurídica: carta y propuesta de acuerdo de pago";
  return "Cobranza jurídica: traslado a abogado externo";
}
