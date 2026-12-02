import { Credito } from "@/domain/Credito";
import { Actor } from "@/domain/Usuario";
import { CasoDeUsoBase, ErrorAplicacion } from "../comunes/CasoDeUsoBase";

export interface ResumenCuotas {
  credito: Credito;
  pagadas: number;
  pendientes: number;
  vencidas: number;
  saldoCapital: number;
  interesesPagados: number;
  nuevasVencidas: number;
}

/** UC-009 Administrar cuotas: consulta la tabla de amortización y actualiza el estado de mora. */
export class AdministrarCuotas extends CasoDeUsoBase {
  async ejecutar(creditoId: string, actor: Actor): Promise<ResumenCuotas> {
    return this.auditado(actor, "UC-009 AdministrarCuotas", "Credito", async () => {
      const credito = await this.d.core.obtenerCredito(creditoId);
      if (!credito) throw new ErrorAplicacion(`Crédito ${creditoId} no existe`, "NO_ENCONTRADO");
      this.asegurarPropiedad(actor, credito.clienteId);
      const nuevasVencidas = credito.actualizarMora(this.ahora());
      if (nuevasVencidas > 0) await this.d.core.guardarCredito(credito);
      const cuotas = credito.cuotas;
      const resumen: ResumenCuotas = {
        credito,
        pagadas: cuotas.filter((c) => c.estado === "PAGADA").length,
        pendientes: cuotas.filter((c) => c.estado === "PENDIENTE").length,
        vencidas: cuotas.filter((c) => c.estado === "VENCIDA").length,
        saldoCapital: credito.saldoCapital,
        interesesPagados: cuotas.filter((c) => c.pagada).reduce((s, c) => s + c.interes, 0),
        nuevasVencidas,
      };
      return { resultado: resumen, entidadId: creditoId, detalle: `Cuotas pagadas ${resumen.pagadas}, pendientes ${resumen.pendientes}, vencidas ${resumen.vencidas}` };
    }, creditoId);
  }
}
