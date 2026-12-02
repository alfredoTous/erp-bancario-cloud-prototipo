import { ErrorDominio, generarId } from "./comunes";

export type TipoGestion = "SMS" | "LLAMADA" | "VISITA" | "CARTA" | "ACUERDO_PAGO";
export type ResultadoGestion = "CONTACTADO" | "NO_CONTACTADO" | "PROMESA_PAGO" | "ACUERDO_FIRMADO" | "RENUENTE";

/** Registro de una gestión de cobranza sobre un crédito en mora (UC-011). */
export class GestionCobranza {
  private constructor(
    public readonly id: string,
    public readonly creditoId: string,
    public readonly clienteId: string,
    public readonly tipo: TipoGestion,
    public readonly resultado: ResultadoGestion,
    public readonly observacion: string,
    public readonly fecha: Date,
    public readonly usuario: string,
    public readonly diasMora: number,
    public readonly fechaCompromiso?: Date,
    public readonly valorCompromiso?: number,
  ) {}

  static registrar(p: {
    creditoId: string; clienteId: string; tipo: TipoGestion; resultado: ResultadoGestion; observacion: string;
    fecha: Date; usuario: string; diasMora: number; fechaCompromiso?: Date; valorCompromiso?: number;
  }): GestionCobranza {
    if ((p.resultado === "PROMESA_PAGO" || p.resultado === "ACUERDO_FIRMADO") && (!p.fechaCompromiso || !p.valorCompromiso || p.valorCompromiso <= 0)) {
      throw new ErrorDominio("Una promesa o acuerdo de pago requiere fecha y valor comprometido", "DATO_INVALIDO");
    }
    if (p.fechaCompromiso && p.fechaCompromiso.getTime() < p.fecha.getTime()) {
      throw new ErrorDominio("La fecha de compromiso no puede ser anterior a hoy", "DATO_INVALIDO");
    }
    return new GestionCobranza(generarId("COB"), p.creditoId, p.clienteId, p.tipo, p.resultado, p.observacion, p.fecha, p.usuario, p.diasMora, p.fechaCompromiso, p.valorCompromiso);
  }
}
