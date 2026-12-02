import { ErrorDominio } from "./comunes";

export type TipoRubro = "INGRESO" | "GASTO" | "META_COMERCIAL";

export interface RubroPresupuesto {
  codigo: string;
  nombre: string;
  tipo: TipoRubro;
  /** Cuenta PUC (para ingresos/gastos) o indicador comercial (desembolsos, captación). */
  fuente: string;
  presupuestado: number;
}

export const PRESUPUESTO_POR_DEFECTO: RubroPresupuesto[] = [
  { codigo: "P-01", nombre: "Ingresos por intereses de cartera", tipo: "INGRESO", fuente: "4102", presupuestado: 40_000_000 },
  { codigo: "P-02", nombre: "Ingresos por valoración de inversiones", tipo: "INGRESO", fuente: "4108", presupuestado: 25_000_000 },
  { codigo: "P-03", nombre: "Gastos por intereses de depósitos", tipo: "GASTO", fuente: "5102", presupuestado: 30_000_000 },
  { codigo: "P-04", nombre: "Gasto por provisiones de cartera", tipo: "GASTO", fuente: "5190", presupuestado: 15_000_000 },
  { codigo: "P-05", nombre: "Gastos operativos", tipo: "GASTO", fuente: "5195", presupuestado: 10_000_000 },
  { codigo: "P-06", nombre: "Meta de desembolsos (colocación)", tipo: "META_COMERCIAL", fuente: "DESEMBOLSOS", presupuestado: 1_000_000_000 },
  { codigo: "P-07", nombre: "Meta de captación", tipo: "META_COMERCIAL", fuente: "CAPTACION", presupuestado: 1_500_000_000 },
];

export type Semaforo = "VERDE" | "AMARILLO" | "ROJO";

/** Semáforo de ejecución: en gastos, superar el presupuesto es malo; en ingresos/metas, quedarse corto. */
export function semaforoEjecucion(tipo: TipoRubro, ejecutado: number, presupuestado: number): { porcentaje: number; semaforo: Semaforo } {
  const porcentaje = presupuestado > 0 ? ejecutado / presupuestado : 0;
  if (tipo === "GASTO") return { porcentaje, semaforo: porcentaje <= 0.9 ? "VERDE" : porcentaje <= 1 ? "AMARILLO" : "ROJO" };
  return { porcentaje, semaforo: porcentaje >= 0.9 ? "VERDE" : porcentaje >= 0.5 ? "AMARILLO" : "ROJO" };
}

export function validarRubro(r: RubroPresupuesto): void {
  if (!Number.isFinite(r.presupuestado) || r.presupuestado < 0) throw new ErrorDominio(`Valor presupuestado inválido en ${r.nombre}`, "DATO_INVALIDO");
}
