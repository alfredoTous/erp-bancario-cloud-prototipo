import { AlertaAML, EstadoAlerta } from "@/domain/AlertaAML";
import { Cliente } from "@/domain/Cliente";
import { EvaluacionCrediticia } from "@/domain/ReglasRiesgo";
import { Transaccion } from "@/domain/Transaccion";
import { IncidenteOperacional } from "@/domain/IncidenteOperacional";

/** Puerto del motor de Riesgos / AML (SARLAFT) y prevención de fraude. */
export interface IRiesgos {
  evaluarCredito(cliente: Cliente, monto: number, plazoMeses: number, tasaEA: number): Promise<EvaluacionCrediticia>;
  /** Evalúa la transacción contra el historial; registra y devuelve las alertas generadas. */
  evaluarTransaccion(tx: Transaccion, historial: Transaccion[]): Promise<AlertaAML[]>;
  listarAlertas(): Promise<AlertaAML[]>;
  gestionarAlerta(id: string, estado: EstadoAlerta, usuario: string): Promise<AlertaAML>;
  /** Riesgo operacional (SARO). */
  guardarIncidente(i: IncidenteOperacional): Promise<void>;
  obtenerIncidente(id: string): Promise<IncidenteOperacional | null>;
  listarIncidentes(): Promise<IncidenteOperacional[]>;
}
