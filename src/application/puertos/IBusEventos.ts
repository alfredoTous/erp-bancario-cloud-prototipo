import { EventoDominio, Topico } from "@/domain/Evento";

export type ManejadorEvento = (evento: EventoDominio) => Promise<void> | void;

/** Puerto del bus de eventos (implementado en infraestructura simulando Kafka). */
export interface IBusEventos {
  publicar(evento: EventoDominio): Promise<void>;
  suscribir(topico: Topico | "*", suscriptor: string, manejador: ManejadorEvento): void;
}
