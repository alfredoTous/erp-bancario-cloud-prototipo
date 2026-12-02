import { Asiento } from "@/domain/Asiento";
import { topeAtribucion, verificarAtribucion } from "@/domain/Atribuciones";
import { ErrorDominio } from "@/domain/comunes";
import { Credito } from "@/domain/Credito";
import { PUC } from "@/domain/PlanDeCuentas";
import { Actor } from "@/domain/Usuario";
import { CasoDeUsoBase, ErrorAplicacion } from "../comunes/CasoDeUsoBase";

export const SCORE_MINIMO_APROBACION = 500;

export interface AprobarCreditoEntrada {
  creditoId: string;
  decision: "APROBAR" | "RECHAZAR";
  motivo?: string;
}

/**
 * UC-007 Aprobar (o rechazar) crédito según atribuciones:
 * analista hasta 100M, gerente de oficina hasta 500M, por encima comité (director financiero).
 * La aprobación genera un asiento en cuentas contingentes (crédito aprobado no desembolsado).
 */
export class AprobarCredito extends CasoDeUsoBase {
  async ejecutar(e: AprobarCreditoEntrada, actor: Actor): Promise<Credito> {
    const op = e.decision === "APROBAR" ? "UC-007 AprobarCredito" : "UC-007 RechazarCredito";
    return this.auditado(actor, op, "Credito", async () => {
      const credito = await this.d.core.obtenerCredito(e.creditoId);
      if (!credito) throw new ErrorAplicacion(`Crédito ${e.creditoId} no existe`, "NO_ENCONTRADO");
      const cliente = await this.obtenerClienteValido(credito.clienteId, actor, false);
      const fecha = this.ahora();

      if (e.decision === "RECHAZAR") {
        if (topeAtribucion(actor.rol) === 0) throw new ErrorDominio("Su rol no tiene atribuciones sobre créditos", "SIN_ATRIBUCION");
        credito.rechazar(e.motivo ?? "");
        await this.d.core.guardarCredito(credito);
        await this.registrarEnErp("RECHAZO_CREDITO", credito.id, cliente, credito.monto, actor);
        await this.publicar("credito.rechazado", cliente, actor, { creditoId: credito.id, tipo: credito.tipo, monto: credito.monto, motivo: e.motivo ?? "" });
        await this.d.cloud.notificar(cliente.id, "Solicitud de crédito", `Su solicitud ${credito.id} no fue aprobada: ${e.motivo}`);
        return { resultado: credito, entidadId: credito.id, detalle: `Rechazado: ${e.motivo}` };
      }

      verificarAtribucion(actor.rol, credito.monto);
      if (credito.score < SCORE_MINIMO_APROBACION) {
        throw new ErrorDominio(`Score ${credito.score} inferior al mínimo (${SCORE_MINIMO_APROBACION}). Riesgos recomienda rechazar`, "SCORE_INSUFICIENTE");
      }
      credito.aprobar(actor.usuario);
      await this.d.core.guardarCredito(credito);
      const asiento = Asiento.crear({
        fecha, descripcion: `Aprobación ${credito.id} (${credito.tipo}) - contingente`, referencia: credito.id,
        lineas: [Asiento.debe(PUC.CONTINGENTE_DEUDORA, credito.monto), Asiento.haber(PUC.CONTINGENTE_ACREEDORA, credito.monto)],
      });
      await this.registrarEnErp("APROBACION_CREDITO", credito.id, cliente, credito.monto, actor);
      await this.publicar("credito.aprobado", cliente, actor, { creditoId: credito.id, tipo: credito.tipo, monto: credito.monto, aprobadoPor: actor.usuario, rol: actor.rol }, asiento);
      return { resultado: credito, entidadId: credito.id, detalle: `Aprobado por ${actor.rol} (${credito.monto.toLocaleString("es-CO")} COP, score ${credito.score})` };
    }, e.creditoId);
  }
}
