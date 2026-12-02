import { ErrorDominio, generarId } from "./comunes";
import { CuentaContable } from "./PlanDeCuentas";

export interface LineaAsiento {
  codigoCuenta: string;
  nombreCuenta: string;
  debito: number;
  credito: number;
}

/** Asiento contable de partida doble. Invariante: total débitos = total créditos. */
export class Asiento {
  private constructor(
    public readonly id: string,
    public readonly fecha: Date,
    public readonly descripcion: string,
    public readonly referencia: string, // id de la transacción / producto origen
    public readonly lineas: readonly LineaAsiento[],
  ) {}

  static debe(cuenta: CuentaContable, valor: number): LineaAsiento {
    return { codigoCuenta: cuenta.codigo, nombreCuenta: cuenta.nombre, debito: valor, credito: 0 };
  }

  static haber(cuenta: CuentaContable, valor: number): LineaAsiento {
    return { codigoCuenta: cuenta.codigo, nombreCuenta: cuenta.nombre, debito: 0, credito: valor };
  }

  static crear(p: { fecha: Date; descripcion: string; referencia: string; lineas: LineaAsiento[] }): Asiento {
    const lineas = p.lineas.filter((l) => l.debito !== 0 || l.credito !== 0);
    if (lineas.length < 2) throw new ErrorDominio("Un asiento requiere al menos dos líneas", "ASIENTO_INVALIDO");
    for (const l of lineas) {
      if (l.debito < 0 || l.credito < 0) throw new ErrorDominio("Los valores de un asiento no pueden ser negativos", "ASIENTO_INVALIDO");
      if (l.debito > 0 && l.credito > 0) throw new ErrorDominio("Una línea no puede tener débito y crédito a la vez", "ASIENTO_INVALIDO");
    }
    const debitos = lineas.reduce((s, l) => s + l.debito, 0);
    const creditos = lineas.reduce((s, l) => s + l.credito, 0);
    if (Math.abs(debitos - creditos) > 0.0001) {
      throw new ErrorDominio(`El asiento no cuadra: débitos ${debitos} ≠ créditos ${creditos}`, "ASIENTO_DESCUADRADO");
    }
    return new Asiento(generarId("ASI"), p.fecha, p.descripcion, p.referencia, lineas);
  }

  get totalDebitos(): number {
    return this.lineas.reduce((s, l) => s + l.debito, 0);
  }

  get totalCreditos(): number {
    return this.lineas.reduce((s, l) => s + l.credito, 0);
  }

  get cuadra(): boolean {
    return this.totalDebitos === this.totalCreditos;
  }
}

export interface FilaBalance {
  codigoCuenta: string;
  nombreCuenta: string;
  debitos: number;
  creditos: number;
  saldoDeudor: number;
  saldoAcreedor: number;
}

/** Balance de comprobación: sumas y saldos por cuenta. */
export function balanceDeComprobacion(asientos: readonly Asiento[]): { filas: FilaBalance[]; totalDebitos: number; totalCreditos: number; cuadra: boolean } {
  const mapa = new Map<string, FilaBalance>();
  for (const a of asientos) {
    for (const l of a.lineas) {
      const fila = mapa.get(l.codigoCuenta) ?? { codigoCuenta: l.codigoCuenta, nombreCuenta: l.nombreCuenta, debitos: 0, creditos: 0, saldoDeudor: 0, saldoAcreedor: 0 };
      fila.debitos += l.debito;
      fila.creditos += l.credito;
      mapa.set(l.codigoCuenta, fila);
    }
  }
  const filas = [...mapa.values()].sort((a, b) => a.codigoCuenta.localeCompare(b.codigoCuenta));
  for (const f of filas) {
    const neto = f.debitos - f.creditos;
    f.saldoDeudor = neto > 0 ? neto : 0;
    f.saldoAcreedor = neto < 0 ? -neto : 0;
  }
  const totalDebitos = filas.reduce((s, f) => s + f.debitos, 0);
  const totalCreditos = filas.reduce((s, f) => s + f.creditos, 0);
  return { filas, totalDebitos, totalCreditos, cuadra: totalDebitos === totalCreditos };
}
