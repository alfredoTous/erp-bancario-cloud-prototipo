import { AbrirCuenta } from "@/application/casos-de-uso/AbrirCuenta";
import { AdministrarCuotas } from "@/application/casos-de-uso/AdministrarCuotas";
import { AprobarCredito } from "@/application/casos-de-uso/AprobarCredito";
import { ConstituirCDT } from "@/application/casos-de-uso/ConstituirCDT";
import { ConsultarSaldosYMovimientos } from "@/application/casos-de-uso/ConsultarSaldosYMovimientos";
import { DesembolsarCredito } from "@/application/casos-de-uso/DesembolsarCredito";
import { GestionarPago } from "@/application/casos-de-uso/GestionarPago";
import { RegistrarCliente } from "@/application/casos-de-uso/RegistrarCliente";
import { SolicitarCredito } from "@/application/casos-de-uso/SolicitarCredito";
import {
  BandejaCreditos, ConsultarAlertas, ConsultarAuditoria, ConsultarEstadoPlataforma, ConsultarLibroContable, GestionarAlerta, ListarClientes,
} from "@/application/casos-de-uso/consultas/ConsultasBackoffice";
import { ConsultarIndicadoresBI } from "@/application/casos-de-uso/consultas/ConsultarIndicadoresBI";
import { Dependencias } from "@/application/comunes/CasoDeUsoBase";
import { AuditoriaRepository } from "@/adapters/gateways/AuditoriaRepository";
import { CloudAdapter } from "@/adapters/gateways/CloudAdapter";
import { ContabilidadPublisher } from "@/adapters/gateways/ContabilidadPublisher";
import { CoreBankingRepository } from "@/adapters/gateways/CoreBankingRepository";
import { DataLakePublisher } from "@/adapters/gateways/DataLakePublisher";
import { ErpGateway } from "@/adapters/gateways/ErpGateway";
import { RiesgosAmlGateway } from "@/adapters/gateways/RiesgosAmlGateway";
import { ClienteController } from "@/adapters/controllers/ClienteController";
import { CreditoController } from "@/adapters/controllers/CreditoController";
import { PagoController } from "@/adapters/controllers/PagoController";
import { ReportesController } from "@/adapters/controllers/ReportesController";
import { BusEventosEnMemoria } from "./eventos/BusEventosEnMemoria";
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

  const d: Dependencias = {
    core: new CoreBankingRepository(),
    erp: new ErpGateway(),
    riesgos: new RiesgosAmlGateway(),
    contabilidad,
    cloud,
    dataLake,
    bus,
    auditoria: new AuditoriaRepository(),
    reloj,
  };

  const casos = {
    registrarCliente: new RegistrarCliente(d),
    abrirCuenta: new AbrirCuenta(d),
    constituirCDT: new ConstituirCDT(d),
    consultarSaldos: new ConsultarSaldosYMovimientos(d),
    solicitarCredito: new SolicitarCredito(d),
    aprobarCredito: new AprobarCredito(d),
    desembolsarCredito: new DesembolsarCredito(d),
    administrarCuotas: new AdministrarCuotas(d),
    gestionarPago: new GestionarPago(d),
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
  };

  return { d, reloj, casos, controllers };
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
