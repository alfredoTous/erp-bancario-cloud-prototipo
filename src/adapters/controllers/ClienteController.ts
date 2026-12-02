import type { AbrirCuenta } from "@/application/casos-de-uso/AbrirCuenta";
import type { ConstituirCDT } from "@/application/casos-de-uso/ConstituirCDT";
import type { ConsultarSaldosYMovimientos } from "@/application/casos-de-uso/ConsultarSaldosYMovimientos";
import type { ListarClientes } from "@/application/casos-de-uso/consultas/ConsultasBackoffice";
import type { RegistrarCliente } from "@/application/casos-de-uso/RegistrarCliente";
import { CIUDADES } from "@/domain/comunes";
import type { ActualizarCliente, AdjuntarDocumento, ConsultarExpediente, ConsultarNotificaciones, DescargarDocumento } from "@/application/casos-de-uso/clientes/AdministrarCliente";
import { TIPOS_DOCUMENTO } from "@/application/casos-de-uso/clientes/AdministrarCliente";
import type { RedimirCDT } from "@/application/casos-de-uso/RedimirCDT";
import { GestionPresenter } from "../presenters/GestionPresenter";
import { Actor } from "@/domain/Usuario";
import { ClientePresenter } from "../presenters/ClientePresenter";
import { Cuerpo, numero, texto, unoDe } from "./entrada";

export class ClienteController {
  constructor(
    private readonly uc: {
      registrarCliente: RegistrarCliente;
      abrirCuenta: AbrirCuenta;
      constituirCDT: ConstituirCDT;
      consultarSaldos: ConsultarSaldosYMovimientos;
      listarClientes: ListarClientes;
      actualizarCliente: ActualizarCliente;
      adjuntarDocumento: AdjuntarDocumento;
      consultarExpediente: ConsultarExpediente;
      descargarDocumento: DescargarDocumento;
      consultarNotificaciones: ConsultarNotificaciones;
      redimirCDT: RedimirCDT;
    },
  ) {}

  async listar(q?: string) {
    const items = await this.uc.listarClientes.ejecutar(q);
    return items.map(({ cliente, cuentas }) => ({ ...ClientePresenter.cliente(cliente), cuentas: cuentas.map(ClientePresenter.cuenta) }));
  }

  async registrar(b: Cuerpo, actor: Actor) {
    const cliente = await this.uc.registrarCliente.ejecutar({
      tipo: unoDe(b, "tipo", ["NATURAL", "JURIDICA"] as const),
      documento: texto(b, "documento"),
      nombre: texto(b, "nombre"),
      ciudad: unoDe(b, "ciudad", CIUDADES),
      email: texto(b, "email", false),
      telefono: texto(b, "telefono", false),
      ingresosMensuales: numero(b, "ingresosMensuales"),
      actividadEconomica: texto(b, "actividadEconomica", false),
      origenFondos: texto(b, "origenFondos", false),
      esPEP: b.esPEP === true || b.esPEP === "true",
    }, actor);
    return ClientePresenter.cliente(cliente);
  }

  async abrirCuenta(b: Cuerpo, actor: Actor) {
    const cuenta = await this.uc.abrirCuenta.ejecutar({
      clienteId: texto(b, "clienteId"),
      tipo: unoDe(b, "tipo", ["AHORRO", "CORRIENTE"] as const),
      montoInicial: numero(b, "montoInicial"),
      cupoSobregiro: numero(b, "cupoSobregiro", false),
    }, actor);
    return ClientePresenter.cuenta(cuenta);
  }

  async constituirCDT(b: Cuerpo, actor: Actor) {
    const cdt = await this.uc.constituirCDT.ejecutar({
      clienteId: texto(b, "clienteId"),
      monto: numero(b, "monto"),
      plazoDias: numero(b, "plazoDias"),
      cuentaOrigenId: texto(b, "cuentaOrigenId", false) || undefined,
      canal: actor.rol.startsWith("CLIENTE") ? "WEB" : "OFICINA",
    }, actor);
    return ClientePresenter.cdt(cdt);
  }

  async consultarPosicion(clienteId: string, actor: Actor) {
    return ClientePresenter.posicion(await this.uc.consultarSaldos.ejecutar(clienteId, actor));
  }

  async actualizar(clienteId: string, b: Cuerpo, actor: Actor) {
    const opc = (k: string) => (b[k] === undefined || b[k] === "" ? undefined : String(b[k]).trim());
    const cliente = await this.uc.actualizarCliente.ejecutar(clienteId, {
      nombre: opc("nombre"),
      ciudad: b.ciudad ? unoDe(b, "ciudad", CIUDADES) : undefined,
      email: opc("email"),
      telefono: opc("telefono"),
      ingresosMensuales: b.ingresosMensuales === undefined || b.ingresosMensuales === "" ? undefined : numero(b, "ingresosMensuales"),
      actividadEconomica: opc("actividadEconomica"),
      origenFondos: b.origenFondos === undefined ? undefined : String(b.origenFondos),
      esPEP: b.esPEP === undefined ? undefined : b.esPEP === true || b.esPEP === "true",
    }, actor);
    return ClientePresenter.cliente(cliente);
  }

  async expediente(clienteId: string, actor: Actor) {
    return (await this.uc.consultarExpediente.ejecutar(clienteId, actor)).map(GestionPresenter.documento);
  }

  async adjuntar(clienteId: string, b: Cuerpo, actor: Actor) {
    const doc = await this.uc.adjuntarDocumento.ejecutar({
      clienteId, nombre: texto(b, "nombre"), tipo: unoDe(b, "tipo", TIPOS_DOCUMENTO), contenidoBase64: texto(b, "contenidoBase64"),
    }, actor);
    return GestionPresenter.documento(doc);
  }

  async descargar(documentoId: string, actor: Actor) {
    const r = await this.uc.descargarDocumento.ejecutar(documentoId, actor);
    return { ...GestionPresenter.documento(r.documento), contenido: r.contenido };
  }

  async notificaciones(clienteId: string, actor: Actor) {
    return (await this.uc.consultarNotificaciones.ejecutar(clienteId, actor)).map(GestionPresenter.notificacion);
  }

  async redimirCDT(cdtId: string, b: Cuerpo, actor: Actor) {
    const r = await this.uc.redimirCDT.ejecutar({ cdtId, cuentaDestinoId: texto(b, "cuentaDestinoId") }, actor);
    return { ...ClientePresenter.cdt(r.cdt), capital: r.capital, interes: r.interes, penalidad: r.penalidad, anticipada: r.anticipada, totalAbonado: r.capital + r.interes };
  }
}
