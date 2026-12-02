import { ErrorDominio, generarId } from "./comunes";

export type CategoriaRiesgoOperacional = "FRAUDE_INTERNO" | "FRAUDE_EXTERNO" | "FALLA_TECNOLOGICA" | "ERROR_PROCESO" | "EVENTO_EXTERNO" | "RELACIONES_LABORALES";
export type NivelRiesgo = "BAJO" | "MODERADO" | "ALTO" | "CRITICO";
export type EstadoIncidente = "ABIERTO" | "EN_TRATAMIENTO" | "CERRADO";

/** Nivel de riesgo inherente = probabilidad (1-5) x impacto (1-5), como en una matriz SARO. */
export function nivelRiesgo(probabilidad: number, impacto: number): NivelRiesgo {
  const v = probabilidad * impacto;
  if (v >= 15) return "CRITICO";
  if (v >= 10) return "ALTO";
  if (v >= 5) return "MODERADO";
  return "BAJO";
}

/** Evento de riesgo operacional (SARO) — UC-013. */
export class IncidenteOperacional {
  private constructor(
    public readonly id: string,
    public readonly categoria: CategoriaRiesgoOperacional,
    public readonly descripcion: string,
    public readonly probabilidad: number,
    public readonly impacto: number,
    public readonly perdidaEstimada: number,
    public readonly fecha: Date,
    public readonly reportadoPor: string,
    public estado: EstadoIncidente,
    public planTratamiento: string,
  ) {}

  static registrar(p: { categoria: CategoriaRiesgoOperacional; descripcion: string; probabilidad: number; impacto: number; perdidaEstimada: number; fecha: Date; reportadoPor: string; planTratamiento?: string }): IncidenteOperacional {
    const enRango = (n: number) => Number.isInteger(n) && n >= 1 && n <= 5;
    if (!enRango(p.probabilidad) || !enRango(p.impacto)) throw new ErrorDominio("Probabilidad e impacto deben estar entre 1 y 5", "DATO_INVALIDO");
    if (!p.descripcion?.trim()) throw new ErrorDominio("La descripción es obligatoria", "DATO_INVALIDO");
    if (p.perdidaEstimada < 0) throw new ErrorDominio("La pérdida estimada no puede ser negativa", "DATO_INVALIDO");
    return new IncidenteOperacional(generarId("INC"), p.categoria, p.descripcion.trim(), p.probabilidad, p.impacto, p.perdidaEstimada, p.fecha, p.reportadoPor, "ABIERTO", p.planTratamiento ?? "");
  }

  get nivel(): NivelRiesgo {
    return nivelRiesgo(this.probabilidad, this.impacto);
  }

  cambiarEstado(estado: EstadoIncidente, plan?: string): void {
    if (this.estado === "CERRADO") throw new ErrorDominio("El incidente ya está cerrado", "ESTADO_INVALIDO");
    if (estado === "CERRADO" && !(plan ?? this.planTratamiento).trim()) throw new ErrorDominio("Para cerrar se requiere un plan de tratamiento", "DATO_INVALIDO");
    this.estado = estado;
    if (plan) this.planTratamiento = plan;
  }
}
