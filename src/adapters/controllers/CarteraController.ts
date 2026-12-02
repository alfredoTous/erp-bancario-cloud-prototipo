import type { ConstituirProvisiones, ConsultarCartera, RegistrarGestionCobranza } from "@/application/casos-de-uso/cartera/GestionarCartera";
import type { CoreConsultas } from "./tipos";
import { Actor } from "@/domain/Usuario";
import { GestionPresenter } from "../presenters/GestionPresenter";
import { formatoCOP } from "../presenters/formato";
import { Cuerpo, numero, texto, unoDe } from "./entrada";

export class CarteraController {
  constructor(private readonly uc: { consultarCartera: ConsultarCartera; registrarGestionCobranza: RegistrarGestionCobranza; constituirProvisiones: ConstituirProvisiones; consultas: CoreConsultas }) {}

  async resumen() {
    return GestionPresenter.cartera(await this.uc.consultarCartera.ejecutar());
  }

  async gestiones(creditoId: string) {
    return (await this.uc.consultas.gestionesCobranza(creditoId)).map(GestionPresenter.gestion);
  }

  async registrarGestion(creditoId: string, b: Cuerpo, actor: Actor) {
    const fecha = texto(b, "fechaCompromiso", false);
    const g = await this.uc.registrarGestionCobranza.ejecutar({
      creditoId,
      tipo: unoDe(b, "tipo", ["SMS", "LLAMADA", "VISITA", "CARTA", "ACUERDO_PAGO"] as const),
      resultado: unoDe(b, "resultado", ["CONTACTADO", "NO_CONTACTADO", "PROMESA_PAGO", "ACUERDO_FIRMADO", "RENUENTE"] as const),
      observacion: texto(b, "observacion", false),
      fechaCompromiso: fecha ? new Date(`${fecha}T12:00:00-05:00`) : undefined,
      valorCompromiso: numero(b, "valorCompromiso", false) || undefined,
    }, actor);
    return GestionPresenter.gestion(g);
  }

  async provisionar(actor: Actor) {
    const r = await this.uc.constituirProvisiones.ejecutar(actor);
    return { ...r, requeridaTexto: formatoCOP(r.requerida), ajusteTexto: formatoCOP(r.ajuste) };
  }
}
