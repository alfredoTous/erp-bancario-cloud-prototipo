import { Ciudad } from "@/domain/comunes";
import { Topico } from "@/domain/Evento";

/** Evento crudo tal como se persiste en la zona raw del Data Lake. */
export interface EventoCrudo {
  id: string;
  topico: Topico;
  fecha: string; // ISO
  clienteId: string;
  ciudad: Ciudad;
  usuario: string;
  datos: Record<string, string | number | boolean | null>;
}

/** Puerto del Data Lake analítico (fuente del BI). */
export interface IDataLake {
  guardarEvento(evento: EventoCrudo): Promise<void>;
  listarEventos(): Promise<EventoCrudo[]>;
}
