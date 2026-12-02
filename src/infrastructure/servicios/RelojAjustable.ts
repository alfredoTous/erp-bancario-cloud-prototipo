import type { IReloj } from "@/application/puertos";

/** Reloj del sistema; permite fijar una fecha para cargar datos semilla con historia. */
export class RelojAjustable implements IReloj {
  private fija: Date | null = null;

  ahora(): Date {
    return this.fija ? new Date(this.fija.getTime()) : new Date();
  }

  fijar(fecha: Date | null): void {
    this.fija = fecha;
  }
}
