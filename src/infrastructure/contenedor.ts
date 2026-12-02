import { AbrirCuenta } from "@/application/casos-de-uso/AbrirCuenta";
import { AdministrarCuotas } from "@/application/casos-de-uso/AdministrarCuotas";
import { AprobarCredito } from "@/application/casos-de-uso/AprobarCredito";
import { ConstituirCDT } from "@/application/casos-de-uso/ConstituirCDT";
import { ConsultarSaldosYMovimientos } from "@/application/casos-de-uso/ConsultarSaldosYMovimientos";
import { DesembolsarCredito } from "@/application/casos-de-uso/DesembolsarCredito";
import { GestionarPago } from "@/application/casos-de-uso/GestionarPago";
import { RegistrarCliente } from "@/application/casos-de-uso/RegistrarCliente";
import { SolicitarCredito } from "@/application/casos-de-uso/SolicitarCredito";
import { RedimirCDT } from "@/application/casos-de-uso/RedimirCDT";
import { ProcesarNomina, TransferirFondos } from "@/application/casos-de-uso/TransferirFondos";
import { ActualizarCliente, AdjuntarDocumento, ConsultarExpediente, ConsultarNotificaciones, DescargarDocumento } from "@/application/casos-de-uso/clientes/AdministrarCliente";
import { ConstituirProvisiones, ConsultarCartera, ConsultarGestionesCobranza, RegistrarGestionCobranza } from "@/application/casos-de-uso/cartera/GestionarCartera";
import {
  ActualizarPresupuesto, ConsultarEstadosFinancieros, ConsultarPresupuesto, ConsultarTesoreria, InvertirExcedentes, RegistrarAsientoManual,
} from "@/application/casos-de-uso/finanzas/GestionFinanciera";
import { ConsultarTransacciones, EjecutarCierreDiario, EjecutarConciliacion, ListarConciliaciones } from "@/application/casos-de-uso/operaciones/Operaciones";
import { ActualizarIncidente, ListarIncidentes, RegistrarIncidente } from "@/application/casos-de-uso/riesgos/RiesgoOperacional";
import { GenerarInformeRegulatorio, ListarInformes } from "@/application/casos-de-uso/gobierno/InformesRegulatorios";
import { ActualizarUsuario, AutenticarColaborador, ConsultarAccesos, ControlDeAcceso, CrearUsuario, ListarUsuarios } from "@/application/casos-de-uso/gobierno/Identidades";
import { AdministrarCanales, ConsultarInfraestructura, GestionarRespaldo, OperarComponente, VerificarIntegridadAuditoria } from "@/application/casos-de-uso/gobierno/PlataformaTI";
import { ConsultarDataLake, ModelosPredictivos } from "@/application/casos-de-uso/gobierno/DataLake";
import {
  BandejaCreditos, ConsultarAlertas, ConsultarAuditoria, ConsultarEstadoPlataforma, ConsultarLibroContable, GestionarAlerta, ListarClientes,
} from "@/application/casos-de-uso/consultas/ConsultasBackoffice";
import { ConsultarIndicadoresBI } from "@/application/casos-de-uso/consultas/ConsultarIndicadoresBI";
import { Dependencias } from "@/application/comunes/CasoDeUsoBase";
import { AuditoriaRepository } from "@/adapters/gateways/AuditoriaRepository";
import { CanalesRepository } from "@/adapters/gateways/CanalesRepository";
import { CloudAdapter } from "@/adapters/gateways/CloudAdapter";
import { ContabilidadPublisher } from "@/adapters/gateways/ContabilidadPublisher";
import { CoreBankingRepository } from "@/adapters/gateways/CoreBankingRepository";
import { DataLakePublisher } from "@/adapters/gateways/DataLakePublisher";
import { ErpGateway } from "@/adapters/gateways/ErpGateway";
import { IdentidadesRepository } from "@/adapters/gateways/IdentidadesRepository";
import { RiesgosAmlGateway } from "@/adapters/gateways/RiesgosAmlGateway";
import { CarteraController } from "@/adapters/controllers/CarteraController";
import { ClienteController } from "@/adapters/controllers/ClienteController";
import { CreditoController } from "@/adapters/controllers/CreditoController";
import { FinanzasController } from "@/adapters/controllers/FinanzasController";
import { GobiernoController } from "@/adapters/controllers/GobiernoController";
import { OperacionesController } from "@/adapters/controllers/OperacionesController";
import { PagoController } from "@/adapters/controllers/PagoController";
import { ReportesController } from "@/adapters/controllers/ReportesController";
import { RiesgosController } from "@/adapters/controllers/RiesgosController";
import { BusEventosEnMemoria } from "./eventos/BusEventosEnMemoria";
import { PlataformaCloudSimulada } from "./servicios/PlataformaCloudSimulada";
import { RelojAjustable } from "./servicios/RelojAjustable";
import { sembrarDatos } from "./semilla/datosSemilla";

/** Raíz de composición: único lugar donde se conectan puertos con sus implementaciones. */
export function crearContenedor() {
  const reloj = new RelojAjustable();
  const bus = new BusEventosEnMemoria();
  const contabilidad = new ContabilidadPublisher();
  const dataLake = new DataLakePublisher();
  const cloud = new CloudAdapter(reloj);
  contabilidad.suscribirA(bus);
  dataLake.suscribirA(bus);
  cloud.suscribirA(bus);

  const core = new CoreBankingRepository();
  const erp = new ErpGateway();
  const riesgos = new RiesgosAmlGateway();
  const auditoria = new AuditoriaRepository();
  const identidades = new IdentidadesRepository();
  const canales = new CanalesRepository();
  // La auditoría y el log de accesos NO se incluyen en los respaldos: la trazabilidad no se restaura.
  const plataforma = new PlataformaCloudSimulada([
    { nombre: "core", objeto: core },
    { nombre: "erp", objeto: erp },
    { nombre: "riesgos", objeto: riesgos },
    { nombre: "contabilidad", objeto: contabilidad },
    { nombre: "datalake", objeto: dataLake },
    { nombre: "cloud", objeto: cloud, excluir: ["reloj"] },
    { nombre: "canales", objeto: canales },
    { nombre: "identidades", objeto: identidades, excluir: ["accesos"] },
    { nombre: "bus", objeto: bus, excluir: ["suscripcionesActivas"] },
    { nombre: "reloj", objeto: reloj, excluir: ["fija"] },
  ], reloj);

  const d: Dependencias = { core, erp, riesgos, contabilidad, cloud, dataLake, bus, auditoria, reloj, identidades, canales, plataforma };

  const transferirFondos = new TransferirFondos(d);
  const consultarCartera = new ConsultarCartera(d);
  const constituirProvisiones = new ConstituirProvisiones(d, consultarCartera);
  const consultarTesoreria = new ConsultarTesoreria(d);

  const casos = {
    // Captación, colocación y clientes (UC-001 a UC-010)
    registrarCliente: new RegistrarCliente(d),
    actualizarCliente: new ActualizarCliente(d),
    adjuntarDocumento: new AdjuntarDocumento(d),
    consultarExpediente: new ConsultarExpediente(d),
    descargarDocumento: new DescargarDocumento(d),
    consultarNotificaciones: new ConsultarNotificaciones(d),
    abrirCuenta: new AbrirCuenta(d),
    constituirCDT: new ConstituirCDT(d),
    redimirCDT: new RedimirCDT(d),
    consultarSaldos: new ConsultarSaldosYMovimientos(d),
    solicitarCredito: new SolicitarCredito(d),
    aprobarCredito: new AprobarCredito(d),
    desembolsarCredito: new DesembolsarCredito(d),
    administrarCuotas: new AdministrarCuotas(d),
    gestionarPago: new GestionarPago(d),
    transferirFondos,
    procesarNomina: new ProcesarNomina(d, transferirFondos),
    // Cartera (UC-011)
    consultarCartera,
    registrarGestionCobranza: new RegistrarGestionCobranza(d),
    constituirProvisiones,
    consultas: new ConsultarGestionesCobranza(d),
    // Gestión financiera (UC-012, tesorería, presupuesto)
    registrarAsientoManual: new RegistrarAsientoManual(d),
    consultarEstadosFinancieros: new ConsultarEstadosFinancieros(d),
    consultarTesoreria,
    invertirExcedentes: new InvertirExcedentes(d, consultarTesoreria),
    consultarPresupuesto: new ConsultarPresupuesto(d),
    actualizarPresupuesto: new ActualizarPresupuesto(d),
    // Operaciones
    ejecutarConciliacion: new EjecutarConciliacion(d),
    listarConciliaciones: new ListarConciliaciones(d),
    consultarTransacciones: new ConsultarTransacciones(d),
    ejecutarCierreDiario: new EjecutarCierreDiario(d, constituirProvisiones),
    // Riesgos y cumplimiento (UC-013, UC-014)
    registrarIncidente: new RegistrarIncidente(d),
    actualizarIncidente: new ActualizarIncidente(d),
    listarIncidentes: new ListarIncidentes(d),
    generarInforme: new GenerarInformeRegulatorio(d, consultarCartera, consultarTesoreria),
    listarInformes: new ListarInformes(d),
    // Gobierno, seguridad y TI (UC-015 a UC-020)
    autenticarColaborador: new AutenticarColaborador(d),
    controlDeAcceso: new ControlDeAcceso(d),
    listarUsuarios: new ListarUsuarios(d),
    crearUsuario: new CrearUsuario(d),
    actualizarUsuario: new ActualizarUsuario(d),
    consultarAccesos: new ConsultarAccesos(d),
    consultarInfraestructura: new ConsultarInfraestructura(d),
    operarComponente: new OperarComponente(d),
    gestionarRespaldo: new GestionarRespaldo(d),
    administrarCanales: new AdministrarCanales(d),
    verificarIntegridad: new VerificarIntegridadAuditoria(d),
    consultarDataLake: new ConsultarDataLake(d),
    modelosPredictivos: new ModelosPredictivos(d),
    // Consultas de backoffice
    listarClientes: new ListarClientes(d),
    bandejaCreditos: new BandejaCreditos(d),
    consultarLibro: new ConsultarLibroContable(d),
    consultarAlertas: new ConsultarAlertas(d),
    gestionarAlerta: new GestionarAlerta(d),
    consultarAuditoria: new ConsultarAuditoria(d),
    consultarIndicadores: new ConsultarIndicadoresBI(d),
    consultarPlataforma: new ConsultarEstadoPlataforma(d),
  };

  const controllers = {
    cliente: new ClienteController(casos),
    credito: new CreditoController(casos),
    pago: new PagoController(casos),
    reportes: new ReportesController(casos),
    cartera: new CarteraController(casos),
    finanzas: new FinanzasController(casos),
    operaciones: new OperacionesController({ ...casos, reloj }),
    riesgos: new RiesgosController(casos),
    gobierno: new GobiernoController(casos),
  };

  return { d, reloj, casos, controllers, plataforma, auditoria };
}

export type Contenedor = ReturnType<typeof crearContenedor>;

const global = globalThis as unknown as { __erpBancario?: Promise<Contenedor> };

/** Singleton por proceso (sobrevive al hot-reload de Next.js en desarrollo). */
export function obtenerContenedor(): Promise<Contenedor> {
  if (!global.__erpBancario) {
    global.__erpBancario = (async () => {
      const c = crearContenedor();
      await sembrarDatos(c);
      return c;
    })();
  }
  return global.__erpBancario;
}
