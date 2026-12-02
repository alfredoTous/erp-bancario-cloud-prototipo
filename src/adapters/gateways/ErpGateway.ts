import type { IErp, OperacionErp, RegistroErp } from "@/application/puertos";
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

  async registrarOperacion(op: OperacionErp): Promise<RegistroErp> {
    this.consecutivo += 1;
    const registro: RegistroErp = { ...op, centroCosto: CENTROS_COSTO[op.ciudad], comprobante: `ERP-${String(this.consecutivo).padStart(6, "0")}` };
    this.registros.push(registro);
    return registro;
  }

  async listarOperaciones() {
    return [...this.registros];
  }
}
