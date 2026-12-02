import { Ciudad } from "@/domain/comunes";

export interface OperacionErp {
  fecha: Date;
  tipo: string;
  referencia: string;
  ciudad: Ciudad;
  monto: number;
  usuario: string;
}

export interface RegistroErp extends OperacionErp {
  comprobante: string;
  centroCosto: string;
}

/** Puerto hacia el ERP corporativo (centros de costo por oficina, comprobantes administrativos). */
export interface IErp {
  registrarOperacion(op: OperacionErp): Promise<RegistroErp>;
  listarOperaciones(): Promise<RegistroErp[]>;
}
