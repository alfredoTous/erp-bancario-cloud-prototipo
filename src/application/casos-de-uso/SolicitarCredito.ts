import { Credito, PRODUCTOS_CREDITO, TipoCredito } from "@/domain/Credito";
import { ErrorDominio } from "@/domain/comunes";
import { Actor } from "@/domain/Usuario";
import { CasoDeUsoBase } from "../comunes/CasoDeUsoBase";
import { EvaluacionCrediticia } from "@/domain/ReglasRiesgo";

export interface SolicitarCreditoEntrada {
  clienteId: string;
  tipo: TipoCredito;
  monto: number;
  plazoMeses: number;
}

/**
 * UC-006 Solicitar crédito. No hay movimiento económico, por eso no genera asiento:
 * se valida, se evalúa en Riesgos (score), se registra en el Core, se publica y se audita.
 */
export class SolicitarCredito extends CasoDeUsoBase {
  async ejecutar(e: SolicitarCreditoEntrada, actor: Actor): Promise<{ credito: Credito; evaluacion: EvaluacionCrediticia }> {
    return this.auditado(actor, "UC-006 SolicitarCredito", "Credito", async () => {
      const producto = PRODUCTOS_CREDITO[e.tipo];
      if (!producto) throw new ErrorDominio("Tipo de crédito inválido", "DATO_INVALIDO");
      const cliente = await this.obtenerClienteValido(e.clienteId, actor);
      const pendientes = (await this.d.core.creditosDeCliente(cliente.id)).filter((c) => c.estado === "SOLICITADO");
      if (pendientes.length >= 3) throw new ErrorDominio("El cliente ya tiene 3 solicitudes en estudio", "NO_CUMPLE_POLITICA");

      const evaluacion = await this.d.riesgos.evaluarCredito(cliente, e.monto, e.plazoMeses, producto.tasaEA);
      const credito = Credito.solicitar({ clienteId: cliente.id, tipo: e.tipo, monto: e.monto, plazoMeses: e.plazoMeses, score: evaluacion.score, fecha: this.ahora() });
      await this.d.core.guardarCredito(credito);
      await this.registrarEnErp("SOLICITUD_CREDITO", credito.id, cliente, e.monto, actor);
      await this.publicar("credito.solicitado", cliente, actor, {
        creditoId: credito.id, tipo: e.tipo, monto: e.monto, plazoMeses: e.plazoMeses, score: evaluacion.score, recomendacion: evaluacion.recomendacion,
      });
      return {
        resultado: { credito, evaluacion },
        entidadId: credito.id,
        detalle: `${e.tipo} por ${e.monto.toLocaleString("es-CO")} COP a ${e.plazoMeses} meses. Score ${evaluacion.score} (${evaluacion.recomendacion})`,
      };
    });
  }
}
