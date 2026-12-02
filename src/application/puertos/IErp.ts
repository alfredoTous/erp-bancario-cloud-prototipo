import { Ciudad } from "@/domain/comunes";
import { Conciliacion } from "@/domain/Conciliacion";
import { RubroPresupuesto } from "@/domain/Presupuesto";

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

export interface InversionTesoreria {
  id: string;
  fecha: Date;
  titulo: string;
  valorNominal: number;
  tasaEA: number;
  plazoDias: number;
  usuario: string;
  /** Valor a mercado tras las valoraciones diarias. */
  valorActual: number;
}

export interface InformeRegulatorio {
  radicado: string;
  tipo: string;
  nombre: string;
  entidad: string;
  fecha: Date;
  usuario: string;
  registros: number;
  columnas: string[];
  filas: (string | number)[][];
}

/**
 * Puerto hacia el ERP corporativo / gestión financiera: comprobantes por centro de costo,
 * presupuesto, tesorería, conciliaciones e informes regulatorios.
 */
export interface IErp {
  registrarOperacion(op: OperacionErp): Promise<RegistroErp>;
  listarOperaciones(): Promise<RegistroErp[]>;
  obtenerPresupuesto(): Promise<RubroPresupuesto[]>;
  guardarPresupuesto(rubros: RubroPresupuesto[]): Promise<void>;
  registrarInversion(i: InversionTesoreria): Promise<void>;
  listarInversiones(): Promise<InversionTesoreria[]>;
  actualizarInversion(i: InversionTesoreria): Promise<void>;
  registrarConciliacion(c: Conciliacion): Promise<void>;
  listarConciliaciones(): Promise<Conciliacion[]>;
  registrarInforme(i: InformeRegulatorio): Promise<void>;
  listarInformes(): Promise<InformeRegulatorio[]>;
}
