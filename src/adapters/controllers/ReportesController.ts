import type {
  ConsultarAlertas, ConsultarAuditoria, ConsultarEstadoPlataforma, ConsultarLibroContable, GestionarAlerta,
} from "@/application/casos-de-uso/consultas/ConsultasBackoffice";
import type { ConsultarIndicadoresBI } from "@/application/casos-de-uso/consultas/ConsultarIndicadoresBI";
import { Actor } from "@/domain/Usuario";
import { ReportesPresenter } from "../presenters/ReportesPresenter";
import { Cuerpo, unoDe } from "./entrada";

/** Controller de las pantallas de contabilidad, riesgos, auditoría, BI y administración. */
export class ReportesController {
  constructor(
    private readonly uc: {
      consultarLibro: ConsultarLibroContable;
      consultarAlertas: ConsultarAlertas;
      gestionarAlerta: GestionarAlerta;
      consultarAuditoria: ConsultarAuditoria;
      consultarIndicadores: ConsultarIndicadoresBI;
      consultarPlataforma: ConsultarEstadoPlataforma;
    },
  ) {}

  async libroContable() {
    const { asientos, balance } = await this.uc.consultarLibro.ejecutar();
    return { asientos: asientos.map(ReportesPresenter.asiento), balance: ReportesPresenter.balance(balance) };
  }

  async alertas() {
    return (await this.uc.consultarAlertas.ejecutar()).map(({ alerta, cliente }) => ReportesPresenter.alerta(alerta, cliente));
  }

  async gestionarAlerta(id: string, b: Cuerpo, actor: Actor) {
    const a = await this.uc.gestionarAlerta.ejecutar(id, unoDe(b, "estado", ["ABIERTA", "EN_REVISION", "CERRADA"] as const), actor);
    return ReportesPresenter.alerta(a, null);
  }

  async auditoria(f: { usuario?: string; operacion?: string; desde?: string; hasta?: string }) {
    const registros = await this.uc.consultarAuditoria.ejecutar({
      usuario: f.usuario || undefined,
      operacion: f.operacion || undefined,
      desde: f.desde ? new Date(`${f.desde}T00:00:00-05:00`) : undefined,
      hasta: f.hasta ? new Date(`${f.hasta}T23:59:59-05:00`) : undefined,
    });
    return registros.slice(0, 500).map(ReportesPresenter.auditoria);
  }

  async indicadores() {
    return ReportesPresenter.indicadores(await this.uc.consultarIndicadores.ejecutar());
  }

  async plataforma() {
    return ReportesPresenter.plataforma(await this.uc.consultarPlataforma.ejecutar());
  }
}
