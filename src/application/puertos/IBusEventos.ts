import { EventoDominio, Topico } from "@/domain/Evento";

export type ManejadorEvento = (evento: EventoDominio) => Promise<void> | void;

/** Mensaje tal como queda en el log del bus (offset por tópico, como Kafka). */
export interface MensajeBus {
  offset: number;
  topico: Topico;
  eventoId: string;
  fecha: Date;
  clienteId: string;
  datos: EventoDominio["datos"];
  entregas: { suscriptor: string; ok: boolean; error?: string }[];
}

/** Puerto del bus de eventos (implementado en infraestructura simulando Kafka). */
export interface IBusEventos {
  publicar(evento: EventoDominio): Promise<void>;
  suscribir(topico: Topico | "*", suscriptor: string, manejador: ManejadorEvento): void;
  historial(limite?: number): Promise<MensajeBus[]>;
  suscripciones(): { topico: string; suscriptor: string }[];
}
