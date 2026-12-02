import type { ConsultarTransacciones, EjecutarCierreDiario, EjecutarConciliacion, ListarConciliaciones } from "@/application/casos-de-uso/operaciones/Operaciones";
import { Actor } from "@/domain/Usuario";
import { GestionPresenter } from "../presenters/GestionPresenter";
import { formatoCOP, formatoFecha } from "../presenters/formato";
import { Cuerpo, numero } from "./entrada";

/** Operaciones: transacciones, conciliaciones y procesos batch (cierre diario). */
export class OperacionesController {
  constructor(private readonly uc: { ejecutarConciliacion: EjecutarConciliacion; listarConciliaciones: ListarConciliaciones; consultarTransacciones: ConsultarTransacciones; ejecutarCierreDiario: EjecutarCierreDiario; reloj: { ahora(): Date; diasAdelantados(): number } }) {}

  async conciliar(actor: Actor) {
    return GestionPresenter.conciliacion(await this.uc.ejecutarConciliacion.ejecutar(actor));
  }

  async conciliaciones() {
    return (await this.uc.listarConciliaciones.ejecutar()).map(GestionPresenter.conciliacion);
  }

  async transacciones(q: URLSearchParams) {
    const r = await this.uc.consultarTransacciones.ejecutar({ ciudad: q.get("ciudad") || undefined, canal: q.get("canal") || undefined, tipo: q.get("tipo") || undefined, texto: q.get("texto") || undefined });
    return { ...r, volumenTexto: formatoCOP(r.volumen), transacciones: r.transacciones.map(GestionPresenter.transaccion) };
  }

  async cierre(b: Cuerpo, actor: Actor) {
    return GestionPresenter.cierre(await this.uc.ejecutarCierreDiario.ejecutar(numero(b, "dias", false) || 1, actor));
  }

  fechaNegocio() {
    const f = this.uc.reloj.ahora();
    return { fecha: formatoFecha(f), fechaISO: f.toISOString(), diasAdelantados: this.uc.reloj.diasAdelantados() };
  }
}
