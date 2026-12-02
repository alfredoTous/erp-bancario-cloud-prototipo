import type { IErp, InformeRegulatorio, InversionTesoreria, OperacionErp, RegistroErp } from "@/application/puertos";
import { Conciliacion } from "@/domain/Conciliacion";
import { PRESUPUESTO_POR_DEFECTO, RubroPresupuesto } from "@/domain/Presupuesto";
import { Ciudad } from "@/domain/comunes";

const CENTROS_COSTO: Record<Ciudad, string> = {
  Bogotá: "CC-110-BOG",
  Medellín: "CC-120-MED",
  Cali: "CC-130-CLO",
  Barranquilla: "CC-140-BAQ",
  Cartagena: "CC-150-CTG",
};

/** Gateway simulado hacia el ERP corporativo: asigna centro de costo y comprobante. */
export class ErpGateway implements IErp {
  private registros: RegistroErp[] = [];
  private consecutivo = 0;
  private presupuesto: RubroPresupuesto[] = PRESUPUESTO_POR_DEFECTO.map((r) => ({ ...r }));
  private inversiones: InversionTesoreria[] = [];
  private conciliaciones: Conciliacion[] = [];
  private informes: InformeRegulatorio[] = [];

  async registrarOperacion(op: OperacionErp): Promise<RegistroErp> {
    this.consecutivo += 1;
    const registro: RegistroErp = { ...op, centroCosto: CENTROS_COSTO[op.ciudad], comprobante: `ERP-${String(this.consecutivo).padStart(6, "0")}` };
    this.registros.push(registro);
    return registro;
  }

  async listarOperaciones() {
    return [...this.registros];
  }

  async obtenerPresupuesto() { return this.presupuesto.map((r) => ({ ...r })); }
  async guardarPresupuesto(rubros: RubroPresupuesto[]) { this.presupuesto = rubros.map((r) => ({ ...r })); }
  async registrarInversion(i: InversionTesoreria) { this.inversiones.push({ ...i }); }
  async listarInversiones() { return this.inversiones.map((i) => ({ ...i })); }
  async actualizarInversion(i: InversionTesoreria) { this.inversiones = this.inversiones.map((x) => (x.id === i.id ? { ...i } : x)); }
  async registrarConciliacion(c: Conciliacion) { this.conciliaciones.push(c); }
  async listarConciliaciones() { return [...this.conciliaciones]; }
  async registrarInforme(i: InformeRegulatorio) { this.informes.push(i); }
  async listarInformes() { return [...this.informes]; }
}
