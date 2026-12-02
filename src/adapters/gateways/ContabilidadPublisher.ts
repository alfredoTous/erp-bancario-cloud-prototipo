import type { IBusEventos, IContabilidad } from "@/application/puertos";
import { Asiento, balanceDeComprobacion } from "@/domain/Asiento";
import { ErrorDominio } from "@/domain/comunes";
import { TOPICOS } from "@/domain/Evento";

/**
 * Adaptador contable: mantiene el libro diario y se suscribe al bus para
 * contabilizar el asiento que trae cada evento de negocio.
 */
export class ContabilidadPublisher implements IContabilidad {
  private libro: Asiento[] = [];

  suscribirA(bus: IBusEventos): void {
    for (const topico of TOPICOS) {
      bus.suscribir(topico, "ContabilidadPublisher", async (evento) => {
        if (evento.asiento) await this.contabilizar(evento.asiento);
      });
    }
  }

  async contabilizar(asiento: Asiento): Promise<void> {
    if (!asiento.cuadra) throw new ErrorDominio("Asiento descuadrado rechazado por contabilidad", "ASIENTO_DESCUADRADO");
    if (this.libro.some((a) => a.id === asiento.id)) return; // idempotente ante reentregas
    this.libro.push(asiento);
  }

  async listarAsientos() {
    return [...this.libro];
  }

  async balanceComprobacion() {
    return balanceDeComprobacion(this.libro);
  }
}
