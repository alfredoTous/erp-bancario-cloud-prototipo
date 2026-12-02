import { generarId } from "./comunes";

export type TipoAlerta = "AML_UMBRAL" | "AML_ACUMULADO_DIA" | "FRAUDE_MONTO_ATIPICO";
export type NivelAlerta = "MEDIO" | "ALTO";
export type EstadoAlerta = "ABIERTA" | "EN_REVISION" | "REPORTADA_UIAF" | "DESCARTADA" | "CERRADA";
export const ESTADOS_ALERTA: EstadoAlerta[] = ["ABIERTA", "EN_REVISION", "REPORTADA_UIAF", "DESCARTADA", "CERRADA"];

export class AlertaAML {
  private constructor(
    public readonly id: string,
    public readonly tipo: TipoAlerta,
    public readonly nivel: NivelAlerta,
    public readonly clienteId: string,
    public readonly transaccionId: string,
    public readonly monto: number,
    public readonly descripcion: string,
    public readonly fecha: Date,
    public estado: EstadoAlerta,
    public gestionadaPor?: string,
  ) {}

  static generar(p: { tipo: TipoAlerta; nivel: NivelAlerta; clienteId: string; transaccionId: string; monto: number; descripcion: string; fecha: Date }): AlertaAML {
    return new AlertaAML(generarId("ALE"), p.tipo, p.nivel, p.clienteId, p.transaccionId, p.monto, p.descripcion, p.fecha, "ABIERTA");
  }

  gestionar(estado: EstadoAlerta, usuario: string): void {
    this.estado = estado;
    this.gestionadaPor = usuario;
  }
}
