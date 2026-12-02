import { generarId } from "./comunes";

export interface PartidaConciliacion {
  concepto: string;
  fuenteA: string;
  valorA: number;
  fuenteB: string;
  valorB: number;
  diferencia: number;
  conciliada: boolean;
}

/** Resultado de una conciliación entre sistemas (Core Banking vs Contabilidad vs ERP). */
export class Conciliacion {
  private constructor(
    public readonly id: string,
    public readonly fecha: Date,
    public readonly usuario: string,
    public readonly partidas: PartidaConciliacion[],
  ) {}

  static ejecutar(fecha: Date, usuario: string, comparaciones: Omit<PartidaConciliacion, "diferencia" | "conciliada">[]): Conciliacion {
    const partidas = comparaciones.map((c) => {
      const diferencia = c.valorA - c.valorB;
      return { ...c, diferencia, conciliada: Math.abs(diferencia) < 1 };
    });
    return new Conciliacion(generarId("CON"), fecha, usuario, partidas);
  }

  get conciliada(): boolean {
    return this.partidas.every((p) => p.conciliada);
  }

  get partidasConDiferencia(): number {
    return this.partidas.filter((p) => !p.conciliada).length;
  }
}
