import { FilaBalance } from "./Asiento";

export interface LineaEstado { codigo: string; nombre: string; valor: number }

export interface EstadosFinancieros {
  activos: LineaEstado[];
  pasivos: LineaEstado[];
  patrimonio: LineaEstado[];
  ingresos: LineaEstado[];
  gastos: LineaEstado[];
  contingentes: LineaEstado[];
  totalActivos: number;
  totalPasivos: number;
  totalPatrimonio: number;
  totalIngresos: number;
  totalGastos: number;
  utilidad: number;
  /** Ecuación contable: Activo = Pasivo + Patrimonio + Utilidad del ejercicio. */
  ecuacionCuadra: boolean;
}

/**
 * Construye el Balance General y el Estado de Resultados desde el balance de comprobación,
 * según la clase PUC (1 activo, 2 pasivo, 3 patrimonio, 4 ingresos, 5 gastos, 6 contingentes).
 * Las cuentas de naturaleza crédito dentro del activo (ej. provisiones 1498) restan.
 */
export function construirEstadosFinancieros(filas: readonly FilaBalance[]): EstadosFinancieros {
  const neto = (f: FilaBalance, naturalezaDebito: boolean) => (naturalezaDebito ? f.debitos - f.creditos : f.creditos - f.debitos);
  const linea = (f: FilaBalance, debito: boolean): LineaEstado => ({ codigo: f.codigoCuenta, nombre: f.nombreCuenta, valor: neto(f, debito) });
  const clase = (c: string) => filas.filter((f) => f.codigoCuenta.startsWith(c));
  const activos = clase("1").map((f) => linea(f, true));
  const pasivos = clase("2").map((f) => linea(f, false));
  const patrimonio = clase("3").map((f) => linea(f, false));
  const ingresos = clase("4").map((f) => linea(f, false));
  const gastos = clase("5").map((f) => linea(f, true));
  const contingentes = clase("6").map((f) => linea(f, f.codigoCuenta.startsWith("62")));
  const suma = (l: LineaEstado[]) => l.reduce((s, x) => s + x.valor, 0);
  const totalActivos = suma(activos);
  const totalPasivos = suma(pasivos);
  const totalPatrimonio = suma(patrimonio);
  const totalIngresos = suma(ingresos);
  const totalGastos = suma(gastos);
  const utilidad = totalIngresos - totalGastos;
  return {
    activos, pasivos, patrimonio, ingresos, gastos, contingentes, totalActivos, totalPasivos, totalPatrimonio, totalIngresos, totalGastos, utilidad,
    ecuacionCuadra: Math.abs(totalActivos - (totalPasivos + totalPatrimonio + utilidad)) < 1,
  };
}

/** Indicadores financieros básicos. */
export function indicadoresFinancieros(e: EstadosFinancieros, cartera: number, depositos: number) {
  const patrimonioTotal = e.totalPatrimonio + e.utilidad;
  return {
    solvencia: e.totalActivos > 0 ? patrimonioTotal / e.totalActivos : 0,
    roe: patrimonioTotal > 0 ? e.utilidad / patrimonioTotal : 0,
    carteraSobreDepositos: depositos > 0 ? cartera / depositos : 0,
    margenFinanciero: e.totalIngresos > 0 ? e.utilidad / e.totalIngresos : 0,
  };
}
