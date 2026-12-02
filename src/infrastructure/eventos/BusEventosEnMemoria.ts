import type { IBusEventos, ManejadorEvento, MensajeBus } from "@/application/puertos";
import { EventoDominio, Topico } from "@/domain/Evento";

interface Suscripcion {
  topico: Topico | "*";
  suscriptor: string;
  manejador: ManejadorEvento;
}

/**
 * Bus de eventos en memoria que simula Kafka: log append-only con offset por tópico
 * y suscriptores (grupos de consumo) por tópico. La entrega es síncrona para que el
 * prototipo sea determinista; un fallo en un suscriptor no afecta la operación de negocio.
 */
export class BusEventosEnMemoria implements IBusEventos {
  private suscripcionesActivas: Suscripcion[] = [];
  private log: MensajeBus[] = [];
  private offsets = new Map<Topico, number>();

  suscribir(topico: Topico | "*", suscriptor: string, manejador: ManejadorEvento): void {
    this.suscripcionesActivas.push({ topico, suscriptor, manejador });
  }

  async publicar(evento: EventoDominio): Promise<void> {
    const offset = this.offsets.get(evento.topico) ?? 0;
    this.offsets.set(evento.topico, offset + 1);
    const mensaje: MensajeBus = { offset, topico: evento.topico, eventoId: evento.id, fecha: evento.fecha, clienteId: evento.clienteId, datos: evento.datos, entregas: [] };
    this.log.push(mensaje);
    for (const s of this.suscripcionesActivas.filter((x) => x.topico === evento.topico || x.topico === "*")) {
      try {
        await s.manejador(evento);
        mensaje.entregas.push({ suscriptor: s.suscriptor, ok: true });
      } catch (e) {
        mensaje.entregas.push({ suscriptor: s.suscriptor, ok: false, error: e instanceof Error ? e.message : String(e) });
      }
    }
  }

  async historial(limite = 200): Promise<MensajeBus[]> {
    return this.log.slice(-limite).reverse();
  }

  suscripciones() {
    return this.suscripcionesActivas.map((s) => ({ topico: s.topico, suscriptor: s.suscriptor }));
  }
}
