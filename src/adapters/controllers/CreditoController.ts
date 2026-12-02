import type { AdministrarCuotas } from "@/application/casos-de-uso/AdministrarCuotas";
import type { AprobarCredito } from "@/application/casos-de-uso/AprobarCredito";
import type { BandejaCreditos } from "@/application/casos-de-uso/consultas/ConsultasBackoffice";
import type { DesembolsarCredito } from "@/application/casos-de-uso/DesembolsarCredito";
import type { SolicitarCredito } from "@/application/casos-de-uso/SolicitarCredito";
import { Actor } from "@/domain/Usuario";
import { CreditoPresenter } from "../presenters/CreditoPresenter";
import { Cuerpo, numero, texto, unoDe } from "./entrada";

export class CreditoController {
  constructor(
    private readonly uc: {
      solicitarCredito: SolicitarCredito;
      aprobarCredito: AprobarCredito;
      desembolsarCredito: DesembolsarCredito;
      administrarCuotas: AdministrarCuotas;
      bandejaCreditos: BandejaCreditos;
    },
  ) {}

  async bandeja() {
    return (await this.uc.bandejaCreditos.ejecutar()).map(CreditoPresenter.itemBandeja);
  }

  async solicitar(b: Cuerpo, actor: Actor) {
    const { credito, evaluacion } = await this.uc.solicitarCredito.ejecutar({
      clienteId: texto(b, "clienteId"),
      tipo: unoDe(b, "tipo", ["HIPOTECARIO", "VEHICULAR", "EDUCATIVO", "LIBRE_INVERSION"] as const),
      monto: numero(b, "monto"),
      plazoMeses: numero(b, "plazoMeses"),
    }, actor);
    return { credito: CreditoPresenter.credito(credito), evaluacion: CreditoPresenter.evaluacion(evaluacion) };
  }

  async decidir(creditoId: string, b: Cuerpo, actor: Actor) {
    const credito = await this.uc.aprobarCredito.ejecutar({
      creditoId,
      decision: unoDe(b, "decision", ["APROBAR", "RECHAZAR"] as const),
      motivo: texto(b, "motivo", false),
    }, actor);
    return CreditoPresenter.credito(credito);
  }

  async desembolsar(creditoId: string, b: Cuerpo, actor: Actor) {
    const credito = await this.uc.desembolsarCredito.ejecutar({ creditoId, cuentaDestinoId: texto(b, "cuentaDestinoId") }, actor);
    return CreditoPresenter.credito(credito);
  }

  async cuotas(creditoId: string, actor: Actor) {
    return CreditoPresenter.resumenCuotas(await this.uc.administrarCuotas.ejecutar(creditoId, actor));
  }
}
