import { generarId } from "./comunes";
import { Rol } from "./Usuario";

export type ResultadoAuditoria = "EXITO" | "FALLO";

/** Registro inmutable de trazabilidad: quién hizo qué, cuándo y con qué resultado. */
export class Auditoria {
  private constructor(
    public readonly id: string,
    public readonly fecha: Date,
    public readonly usuario: string,
    public readonly rol: Rol,
    public readonly operacion: string,
    public readonly entidad: string,
    public readonly entidadId: string,
    public readonly resultado: ResultadoAuditoria,
    public readonly detalle: string,
  ) {}

  static registrar(p: { fecha: Date; usuario: string; rol: Rol; operacion: string; entidad: string; entidadId: string; resultado: ResultadoAuditoria; detalle: string }): Auditoria {
    return new Auditoria(generarId("AUD"), p.fecha, p.usuario, p.rol, p.operacion, p.entidad, p.entidadId, p.resultado, p.detalle);
  }
}
