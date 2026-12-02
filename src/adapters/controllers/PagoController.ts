import type { GestionarPago } from "@/application/casos-de-uso/GestionarPago";
import { Actor } from "@/domain/Usuario";
import { PagoPresenter } from "../presenters/PagoPresenter";
import { Cuerpo, numero, texto, unoDe } from "./entrada";

export class PagoController {
  constructor(private readonly uc: { gestionarPago: GestionarPago }) {}

  async registrar(b: Cuerpo, actor: Actor) {
    const esCliente = actor.rol.startsWith("CLIENTE");
    const tipo = unoDe(b, "tipo", ["PAGO_CUOTA", "RECAUDO", "RETIRO"] as const);
    const r = await this.uc.gestionarPago.ejecutar({
      tipo,
      creditoId: texto(b, "creditoId", false) || undefined,
      cuentaId: texto(b, "cuentaId", false) || undefined,
      origen: tipo === "PAGO_CUOTA" ? unoDe(b, "origen", ["CUENTA", "EFECTIVO"] as const) : undefined,
      monto: tipo === "PAGO_CUOTA" ? undefined : numero(b, "monto"),
      canal: esCliente ? (b.canal === "MOVIL" ? "MOVIL" : "WEB") : "CAJA",
    }, actor);
    return PagoPresenter.resultado(r);
  }
}
