import type { ActualizarUsuario, ConsultarAccesos, CrearUsuario, ListarUsuarios, AccionUsuario } from "@/application/casos-de-uso/gobierno/Identidades";
import type { AdministrarCanales, ConsultarInfraestructura, GestionarRespaldo, OperarComponente, VerificarIntegridadAuditoria, AccionComponente } from "@/application/casos-de-uso/gobierno/PlataformaTI";
import type { ConsultarDataLake, ModelosPredictivos } from "@/application/casos-de-uso/gobierno/DataLake";
import { CIUDADES } from "@/domain/comunes";
import { ROLES, Rol } from "@/domain/Usuario";
import { Actor } from "@/domain/Usuario";
import { Canal } from "@/domain/Transaccion";
import { GestionPresenter } from "../presenters/GestionPresenter";
import { etiqueta, formatoCOP, formatoFechaHora, formatoPorcentaje } from "../presenters/formato";
import { Cuerpo, numero, texto, unoDe } from "./entrada";

/** Gobierno, seguridad e integración transversal: UC-015 a UC-020. */
export class GobiernoController {
  constructor(private readonly uc: {
    listarUsuarios: ListarUsuarios; crearUsuario: CrearUsuario; actualizarUsuario: ActualizarUsuario; consultarAccesos: ConsultarAccesos;
    consultarInfraestructura: ConsultarInfraestructura; operarComponente: OperarComponente; gestionarRespaldo: GestionarRespaldo;
    administrarCanales: AdministrarCanales; verificarIntegridad: VerificarIntegridadAuditoria; consultarDataLake: ConsultarDataLake; modelosPredictivos: ModelosPredictivos;
  }) {}

  // UC-015
  async usuarios(q: URLSearchParams) {
    const r = await this.uc.listarUsuarios.ejecutar({ texto: q.get("texto") || undefined, rol: q.get("rol") || undefined, ciudad: q.get("ciudad") || undefined });
    return { ...r, usuarios: r.usuarios.map(GestionPresenter.usuario) };
  }
  async crearUsuario(b: Cuerpo, actor: Actor) {
    return GestionPresenter.usuario(await this.uc.crearUsuario.ejecutar({ usuario: texto(b, "usuario").toLowerCase(), nombre: texto(b, "nombre"), rol: unoDe(b, "rol", ROLES), ciudad: unoDe(b, "ciudad", CIUDADES) }, actor));
  }
  async actualizarUsuario(usuario: string, b: Cuerpo, actor: Actor) {
    const accion = unoDe(b, "accion", ["BLOQUEAR", "DESBLOQUEAR", "CAMBIAR_ROL", "ACTIVAR_MFA", "DESACTIVAR_MFA"] as const) as AccionUsuario;
    return GestionPresenter.usuario(await this.uc.actualizarUsuario.ejecutar({ usuario, accion, rol: b.rol ? (texto(b, "rol") as Rol) : undefined }, actor));
  }
  async accesos(q: URLSearchParams) {
    const r = await this.uc.consultarAccesos.ejecutar({ resultado: q.get("resultado") || undefined, usuario: q.get("usuario") || undefined });
    return { ...r, accesos: r.accesos.map(GestionPresenter.acceso) };
  }

  // UC-016
  async infraestructura() {
    const r = await this.uc.consultarInfraestructura.ejecutar();
    return { ...r, trazas: r.trazas.map(GestionPresenter.traza), dr: GestionPresenter.dr(r.dr) };
  }
  async operarComponente(id: string, b: Cuerpo, actor: Actor) {
    return this.uc.operarComponente.ejecutar({ id, accion: unoDe(b, "accion", ["ESCALAR", "SIMULAR_FALLA", "DEGRADAR", "RECUPERAR"] as const) as AccionComponente, replicas: numero(b, "replicas", false) }, actor);
  }

  // UC-017
  async respaldos() {
    const r = await this.uc.gestionarRespaldo.listar();
    return { respaldos: r.respaldos.map(GestionPresenter.respaldo), dr: GestionPresenter.dr(r.dr) };
  }
  async crearRespaldo(actor: Actor) {
    return GestionPresenter.respaldo(await this.uc.gestionarRespaldo.crear(actor));
  }
  async restaurar(id: string, actor: Actor) {
    return GestionPresenter.respaldo(await this.uc.gestionarRespaldo.restaurar(id, actor));
  }
  async conmutarRegion(actor: Actor) {
    return GestionPresenter.dr(await this.uc.gestionarRespaldo.conmutar(actor));
  }

  // UC-018
  async dataLake() {
    return this.uc.consultarDataLake.ejecutar();
  }
  async modelos() {
    const r = await this.uc.modelosPredictivos.ejecutar();
    return {
      ...r,
      perdidaEsperadaTexto: formatoCOP(r.perdidaEsperadaTotal),
      scoring: r.scoring.map((s) => ({
        creditoId: s.credito.id, tipo: etiqueta(s.credito.tipo), estado: s.credito.estado, cliente: s.cliente, ciudad: s.ciudad, pd: s.pd, pdTexto: formatoPorcentaje(s.pd, 1),
        segmento: s.segmento, perdidaEsperadaTexto: formatoCOP(s.perdidaEsperada), contribuciones: Object.entries(s.contribuciones).map(([factor, valor]) => ({ factor, valor: Math.round(valor * 100) / 100 })),
      })),
    };
  }

  // UC-019
  async verificarIntegridad(actor: Actor) {
    return this.uc.verificarIntegridad.verificar(actor);
  }
  async pruebaManipulacion(id: string, b: Cuerpo, actor: Actor) {
    return this.uc.verificarIntegridad.probarManipulacion(id, b.revertir === true, actor);
  }

  // UC-020
  async canales() {
    return (await this.uc.administrarCanales.listar()).map((c) => ({
      ...c, limitePorTransaccionTexto: formatoCOP(c.limitePorTransaccion), limiteDiarioTexto: c.limiteDiario >= Number.MAX_SAFE_INTEGER ? "Sin límite" : formatoCOP(c.limiteDiario), montoHoyTexto: formatoCOP(c.montoHoy),
    }));
  }
  async actualizarCanal(canal: string, b: Cuerpo, actor: Actor) {
    const opcNum = (k: string) => (b[k] === undefined || b[k] === "" ? undefined : numero(b, k));
    return this.uc.administrarCanales.actualizar({
      canal: canal as Canal, habilitado: typeof b.habilitado === "boolean" ? b.habilitado : undefined,
      limitePorTransaccion: opcNum("limitePorTransaccion"), limiteDiario: opcNum("limiteDiario"), mensajeMantenimiento: b.mensajeMantenimiento === undefined ? undefined : String(b.mensajeMantenimiento),
    }, actor);
  }

  ahora() {
    return formatoFechaHora(new Date());
  }
}
