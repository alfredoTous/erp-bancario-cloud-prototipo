import type { EventoCrudo, IBusEventos, IDataLake } from "@/application/puertos";

/** Adaptador del Data Lake: suscriptor de todos los tópicos que persiste el evento crudo (zona raw). */
export class DataLakePublisher implements IDataLake {
  private zonaRaw: EventoCrudo[] = [];

  suscribirA(bus: IBusEventos): void {
    bus.suscribir("*", "DataLakePublisher", async (e) => {
      await this.guardarEvento({ id: e.id, topico: e.topico, fecha: e.fecha.toISOString(), clienteId: e.clienteId, ciudad: e.ciudad, usuario: e.usuario, datos: { ...e.datos } });
    });
  }

  async guardarEvento(evento: EventoCrudo) {
    this.zonaRaw.push(evento);
  }

  async listarEventos() {
    return [...this.zonaRaw];
  }
}
