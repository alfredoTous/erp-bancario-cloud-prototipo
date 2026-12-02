import type { GestionarPago } from "@/application/casos-de-uso/GestionarPago";
import type { ProcesarNomina, TransferirFondos } from "@/application/casos-de-uso/TransferirFondos";
import { ErrorDominio } from "@/domain/comunes";
import { formatoCOP } from "../presenters/formato";
import { Actor } from "@/domain/Usuario";
import { PagoPresenter } from "../presenters/PagoPresenter";
import { Cuerpo, numero, texto, unoDe } from "./entrada";

export class PagoController {
  constructor(private readonly uc: { gestionarPago: GestionarPago; transferirFondos: TransferirFondos; procesarNomina: ProcesarNomina }) {}

  private canal(b: Cuerpo, actor: Actor) {
    if (!actor.rol.startsWith("CLIENTE")) return "OFICINA" as const;
    return b.canal === "MOVIL" ? ("MOVIL" as const) : ("WEB" as const);
  }

  async transferir(b: Cuerpo, actor: Actor) {
    const r = await this.uc.transferirFondos.ejecutar({
      cuentaOrigenId: texto(b, "cuentaOrigenId"), cuentaDestino: texto(b, "cuentaDestino"), monto: numero(b, "monto"), descripcion: texto(b, "descripcion", false), canal: this.canal(b, actor),
    }, actor);
    return { ...r, asiento: r.asiento.id, montoTexto: formatoCOP(r.monto), gmfTexto: formatoCOP(r.gmf), saldoOrigenTexto: formatoCOP(r.saldoOrigen) };
  }

  /** Formato del archivo plano de nómina: una línea por pago "cuenta;monto;beneficiario". */
  async nomina(b: Cuerpo, actor: Actor) {
    const lineas = texto(b, "archivo").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).map((l, i) => {
      const [cuentaDestino, monto, beneficiario] = l.split(/[;,\t]/).map((x) => x.trim());
      const m = Number(String(monto ?? "").replace(/[.$\s]/g, ""));
      if (!cuentaDestino || !Number.isFinite(m) || m <= 0) throw new ErrorDominio(`Línea ${i + 1} inválida: "${l}" (formato: cuenta;monto;beneficiario)`, "DATO_INVALIDO");
      return { cuentaDestino, monto: m, beneficiario };
    });
    const r = await this.uc.procesarNomina.ejecutar({ cuentaOrigenId: texto(b, "cuentaOrigenId"), lineas, concepto: texto(b, "concepto", false) || "Pago de nómina" }, actor);
    return { ...r, totalTexto: formatoCOP(r.total), resultados: r.resultados.map((x) => ({ ...x, montoTexto: formatoCOP(x.monto) })) };
  }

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
