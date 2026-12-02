import { Asiento } from "./Asiento";
import { Ciudad } from "./comunes";

export const TOPICOS = [
  "cliente.registrado",
  "cuenta.abierta",
  "cdt.constituido",
  "credito.solicitado",
  "credito.aprobado",
  "credito.rechazado",
  "credito.desembolsado",
  "pago.registrado",
  "alerta.aml",
] as const;

export type Topico = (typeof TOPICOS)[number];

/** Evento de dominio que viaja por el bus (simulación de Kafka). */
export interface EventoDominio {
  id: string;
  topico: Topico;
  fecha: Date;
  clienteId: string;
  ciudad: Ciudad;
  usuario: string;
  datos: Record<string, string | number | boolean | null>;
  /** Asiento generado por el caso de uso; lo contabiliza el suscriptor de contabilidad. */
  asiento?: Asiento;
}
