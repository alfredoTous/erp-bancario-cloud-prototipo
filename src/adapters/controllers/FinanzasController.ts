import type {
  ActualizarPresupuesto, ConsultarEstadosFinancieros, ConsultarPresupuesto, ConsultarTesoreria, InvertirExcedentes, RegistrarAsientoManual,
} from "@/application/casos-de-uso/finanzas/GestionFinanciera";
import { TITULOS_TES } from "@/application/casos-de-uso/finanzas/GestionFinanciera";
import { CATALOGO_PUC } from "@/domain/PlanDeCuentas";
import { ErrorDominio } from "@/domain/comunes";
import { Actor } from "@/domain/Usuario";
import { GestionPresenter } from "../presenters/GestionPresenter";
import { ReportesPresenter } from "../presenters/ReportesPresenter";
import { Cuerpo, numero, texto } from "./entrada";

/** Gestión financiera: contabilidad (UC-012), tesorería y presupuesto. */
export class FinanzasController {
  constructor(private readonly uc: {
    registrarAsientoManual: RegistrarAsientoManual; consultarEstadosFinancieros: ConsultarEstadosFinancieros; consultarTesoreria: ConsultarTesoreria;
    invertirExcedentes: InvertirExcedentes; consultarPresupuesto: ConsultarPresupuesto; actualizarPresupuesto: ActualizarPresupuesto;
  }) {}

  catalogo() {
    return CATALOGO_PUC;
  }

  async estados() {
    const r = await this.uc.consultarEstadosFinancieros.ejecutar();
    return GestionPresenter.estados(r.estados, r.indicadores, r.fechaCorte);
  }

  async asientoManual(b: Cuerpo, actor: Actor) {
    if (!Array.isArray(b.lineas)) throw new ErrorDominio("Debe enviar las líneas del asiento", "DATO_INVALIDO");
    const lineas = (b.lineas as Cuerpo[]).map((l) => ({ codigoCuenta: texto(l, "codigoCuenta"), debito: numero(l, "debito", false), credito: numero(l, "credito", false) }));
    return ReportesPresenter.asiento(await this.uc.registrarAsientoManual.ejecutar({ descripcion: texto(b, "descripcion"), lineas }, actor));
  }

  async tesoreria() {
    return { ...GestionPresenter.tesoreria(await this.uc.consultarTesoreria.ejecutar()), titulos: TITULOS_TES };
  }

  async invertir(b: Cuerpo, actor: Actor) {
    const i = await this.uc.invertirExcedentes.ejecutar({ titulo: texto(b, "titulo"), monto: numero(b, "monto") }, actor);
    return { id: i.id, titulo: i.titulo };
  }

  async presupuesto() {
    return GestionPresenter.presupuesto(await this.uc.consultarPresupuesto.ejecutar());
  }

  async actualizarPresupuesto(b: Cuerpo, actor: Actor) {
    return this.uc.actualizarPresupuesto.ejecutar({ codigo: texto(b, "codigo"), presupuestado: numero(b, "presupuestado") }, actor);
  }
}
