import type { ActualizarIncidente, ListarIncidentes, RegistrarIncidente } from "@/application/casos-de-uso/riesgos/RiesgoOperacional";
import type { GenerarInformeRegulatorio, ListarInformes, TipoInforme } from "@/application/casos-de-uso/gobierno/InformesRegulatorios";
import { TIPOS_INFORME } from "@/application/casos-de-uso/gobierno/InformesRegulatorios";
import { ErrorDominio } from "@/domain/comunes";
import { Actor } from "@/domain/Usuario";
import { GestionPresenter } from "../presenters/GestionPresenter";
import { Cuerpo, numero, texto, unoDe } from "./entrada";

/** Riesgo operacional (UC-013) e informes regulatorios (UC-014). */
export class RiesgosController {
  constructor(private readonly uc: { registrarIncidente: RegistrarIncidente; actualizarIncidente: ActualizarIncidente; listarIncidentes: ListarIncidentes; generarInforme: GenerarInformeRegulatorio; listarInformes: ListarInformes }) {}

  async incidentes() {
    return (await this.uc.listarIncidentes.ejecutar()).map(GestionPresenter.incidente);
  }

  async registrarIncidente(b: Cuerpo, actor: Actor) {
    return GestionPresenter.incidente(await this.uc.registrarIncidente.ejecutar({
      categoria: unoDe(b, "categoria", ["FRAUDE_INTERNO", "FRAUDE_EXTERNO", "FALLA_TECNOLOGICA", "ERROR_PROCESO", "EVENTO_EXTERNO", "RELACIONES_LABORALES"] as const),
      descripcion: texto(b, "descripcion"), probabilidad: numero(b, "probabilidad"), impacto: numero(b, "impacto"), perdidaEstimada: numero(b, "perdidaEstimada", false), planTratamiento: texto(b, "planTratamiento", false),
    }, actor));
  }

  async actualizarIncidente(id: string, b: Cuerpo, actor: Actor) {
    return GestionPresenter.incidente(await this.uc.actualizarIncidente.ejecutar({ id, estado: unoDe(b, "estado", ["ABIERTO", "EN_TRATAMIENTO", "CERRADO"] as const), planTratamiento: texto(b, "planTratamiento", false) || undefined }, actor));
  }

  tiposInforme() {
    return Object.entries(TIPOS_INFORME).map(([tipo, v]) => ({ tipo, ...v }));
  }

  async generarInforme(b: Cuerpo, actor: Actor) {
    const tipo = texto(b, "tipo") as TipoInforme;
    if (!(tipo in TIPOS_INFORME)) throw new ErrorDominio("Tipo de informe inválido", "DATO_INVALIDO");
    return GestionPresenter.informe(await this.uc.generarInforme.ejecutar(tipo, actor), true);
  }

  async informes() {
    return (await this.uc.listarInformes.ejecutar()).map((i) => GestionPresenter.informe(i, true));
  }
}
