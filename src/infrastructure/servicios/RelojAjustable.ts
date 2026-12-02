import type { IReloj } from "@/application/puertos";

const DIA_MS = 86_400_000;

/**
 * Reloj de negocio: por defecto la hora real; se puede fijar (carga de datos semilla)
 * o adelantar por días (cierres diarios simulados para demostrar intereses, mora y vencimientos).
 */
export class RelojAjustable implements IReloj {
  private fija: Date | null = null;
  private desfaseDias = 0;

  ahora(): Date {
    if (this.fija) return new Date(this.fija.getTime());
    return new Date(Date.now() + this.desfaseDias * DIA_MS);
  }

  fijar(fecha: Date | null): void {
    this.fija = fecha;
  }

  avanzarDias(dias: number): void {
    this.desfaseDias += dias;
  }

  diasAdelantados(): number {
    return this.desfaseDias;
  }
}
