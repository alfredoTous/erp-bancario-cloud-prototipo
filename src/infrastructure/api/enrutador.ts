import { NextRequest, NextResponse } from "next/server";
import { Contexto, manejar } from "./manejador";
import { cerrarSesion, iniciarSesion, leerSesion, opcionesLogin } from "./sesionHttp";

interface Ruta {
  metodo: "GET" | "POST" | "DELETE";
  patron: RegExp;
  /** Rutas públicas o de sesión (no pasan por manejar). */
  directo?: (req: NextRequest) => Promise<NextResponse>;
  ejecutar?: (ctx: Contexto, params: string[]) => Promise<unknown> | unknown;
}

const g = (patron: RegExp, ejecutar: Ruta["ejecutar"]): Ruta => ({ metodo: "GET", patron, ejecutar });
const p = (patron: RegExp, ejecutar: Ruta["ejecutar"]): Ruta => ({ metodo: "POST", patron, ejecutar });

/**
 * Tabla de rutas del API. Se usa un único route handler (catch-all) para que, en Vercel,
 * todo el API viva en la misma función serverless y comparta el estado en memoria del prototipo.
 */
const RUTAS: Ruta[] = [
  { metodo: "GET", patron: /^sesion$/, directo: leerSesion },
  { metodo: "POST", patron: /^sesion$/, directo: iniciarSesion },
  { metodo: "DELETE", patron: /^sesion$/, directo: cerrarSesion },
  { metodo: "GET", patron: /^sesion\/opciones$/, directo: opcionesLogin },
  g(/^operaciones\/fecha$/, ({ controllers }) => controllers.operaciones.fechaNegocio()),

  // Clientes (CRM)
  g(/^clientes$/, ({ controllers, query }) => controllers.cliente.listar(query.get("q") ?? undefined)),
  p(/^clientes$/, ({ controllers, cuerpo, actor }) => controllers.cliente.registrar(cuerpo, actor)),
  g(/^clientes\/([^/]+)\/posicion$/, ({ controllers, actor }, [id]) => controllers.cliente.consultarPosicion(id, actor)),
  p(/^clientes\/([^/]+)\/actualizar$/, ({ controllers, cuerpo, actor }, [id]) => controllers.cliente.actualizar(id, cuerpo, actor)),
  g(/^clientes\/([^/]+)\/expediente$/, ({ controllers, actor }, [id]) => controllers.cliente.expediente(id, actor)),
  p(/^clientes\/([^/]+)\/expediente$/, ({ controllers, cuerpo, actor }, [id]) => controllers.cliente.adjuntar(id, cuerpo, actor)),
  g(/^clientes\/([^/]+)\/notificaciones$/, ({ controllers, actor }, [id]) => controllers.cliente.notificaciones(id, actor)),
  g(/^documentos\/([^/]+)$/, ({ controllers, actor }, [id]) => controllers.cliente.descargar(id, actor)),

  // Captación
  p(/^cuentas$/, ({ controllers, cuerpo, actor }) => controllers.cliente.abrirCuenta(cuerpo, actor)),
  p(/^cdts$/, ({ controllers, cuerpo, actor }) => controllers.cliente.constituirCDT(cuerpo, actor)),
  p(/^cdts\/([^/]+)\/redimir$/, ({ controllers, cuerpo, actor }, [id]) => controllers.cliente.redimirCDT(id, cuerpo, actor)),

  // Colocación y cartera
  g(/^creditos$/, ({ controllers }) => controllers.credito.bandeja()),
  p(/^creditos$/, ({ controllers, cuerpo, actor }) => controllers.credito.solicitar(cuerpo, actor)),
  p(/^creditos\/([^/]+)\/decision$/, ({ controllers, cuerpo, actor }, [id]) => controllers.credito.decidir(id, cuerpo, actor)),
  p(/^creditos\/([^/]+)\/desembolso$/, ({ controllers, cuerpo, actor }, [id]) => controllers.credito.desembolsar(id, cuerpo, actor)),
  g(/^creditos\/([^/]+)\/cuotas$/, ({ controllers, actor }, [id]) => controllers.credito.cuotas(id, actor)),
  g(/^cartera$/, ({ controllers }) => controllers.cartera.resumen()),
  p(/^cartera\/provisiones$/, ({ controllers, actor }) => controllers.cartera.provisionar(actor)),
  g(/^cartera\/([^/]+)\/gestiones$/, ({ controllers }, [id]) => controllers.cartera.gestiones(id)),
  p(/^cartera\/([^/]+)\/gestiones$/, ({ controllers, cuerpo, actor }, [id]) => controllers.cartera.registrarGestion(id, cuerpo, actor)),

  // Operaciones
  p(/^pagos$/, ({ controllers, cuerpo, actor }) => controllers.pago.registrar(cuerpo, actor)),
  p(/^transferencias$/, ({ controllers, cuerpo, actor }) => controllers.pago.transferir(cuerpo, actor)),
  p(/^nomina$/, ({ controllers, cuerpo, actor }) => controllers.pago.nomina(cuerpo, actor)),
  g(/^transacciones$/, ({ controllers, query }) => controllers.operaciones.transacciones(query)),
  g(/^conciliaciones$/, ({ controllers }) => controllers.operaciones.conciliaciones()),
  p(/^conciliaciones$/, ({ controllers, actor }) => controllers.operaciones.conciliar(actor)),
  p(/^operaciones\/cierre$/, ({ controllers, cuerpo, actor }) => controllers.operaciones.cierre(cuerpo, actor)),

  // Gestión financiera
  g(/^contabilidad$/, ({ controllers }) => controllers.reportes.libroContable()),
  g(/^contabilidad\/estados$/, ({ controllers }) => controllers.finanzas.estados()),
  g(/^contabilidad\/catalogo$/, ({ controllers }) => controllers.finanzas.catalogo()),
  p(/^contabilidad\/asientos$/, ({ controllers, cuerpo, actor }) => controllers.finanzas.asientoManual(cuerpo, actor)),
  g(/^tesoreria$/, ({ controllers }) => controllers.finanzas.tesoreria()),
  p(/^tesoreria\/inversiones$/, ({ controllers, cuerpo, actor }) => controllers.finanzas.invertir(cuerpo, actor)),
  g(/^presupuesto$/, ({ controllers }) => controllers.finanzas.presupuesto()),
  p(/^presupuesto$/, ({ controllers, cuerpo, actor }) => controllers.finanzas.actualizarPresupuesto(cuerpo, actor)),

  // Riesgos y cumplimiento
  g(/^riesgos\/alertas$/, ({ controllers }) => controllers.reportes.alertas()),
  p(/^riesgos\/alertas\/([^/]+)$/, ({ controllers, cuerpo, actor }, [id]) => controllers.reportes.gestionarAlerta(id, cuerpo, actor)),
  g(/^riesgos\/incidentes$/, ({ controllers }) => controllers.riesgos.incidentes()),
  p(/^riesgos\/incidentes$/, ({ controllers, cuerpo, actor }) => controllers.riesgos.registrarIncidente(cuerpo, actor)),
  p(/^riesgos\/incidentes\/([^/]+)$/, ({ controllers, cuerpo, actor }, [id]) => controllers.riesgos.actualizarIncidente(id, cuerpo, actor)),
  g(/^cumplimiento\/tipos$/, ({ controllers }) => controllers.riesgos.tiposInforme()),
  g(/^cumplimiento\/informes$/, ({ controllers }) => controllers.riesgos.informes()),
  p(/^cumplimiento\/informes$/, ({ controllers, cuerpo, actor }) => controllers.riesgos.generarInforme(cuerpo, actor)),

  // BI
  g(/^bi$/, ({ controllers }) => controllers.reportes.indicadores()),
  g(/^datalake$/, ({ controllers }) => controllers.gobierno.dataLake()),
  g(/^datalake\/modelos$/, ({ controllers }) => controllers.gobierno.modelos()),

  // Gobierno, seguridad y TI
  g(/^seguridad\/usuarios$/, ({ controllers, query }) => controllers.gobierno.usuarios(query)),
  p(/^seguridad\/usuarios$/, ({ controllers, cuerpo, actor }) => controllers.gobierno.crearUsuario(cuerpo, actor)),
  p(/^seguridad\/usuarios\/([^/]+)$/, ({ controllers, cuerpo, actor }, [u]) => controllers.gobierno.actualizarUsuario(u, cuerpo, actor)),
  g(/^seguridad\/accesos$/, ({ controllers, query }) => controllers.gobierno.accesos(query)),
  g(/^auditoria$/, ({ controllers, query }) =>
    controllers.reportes.auditoria({ usuario: query.get("usuario") ?? "", operacion: query.get("operacion") ?? "", desde: query.get("desde") ?? "", hasta: query.get("hasta") ?? "" })),
  p(/^auditoria\/integridad$/, ({ controllers, actor }) => controllers.gobierno.verificarIntegridad(actor)),
  p(/^auditoria\/([^/]+)\/prueba$/, ({ controllers, cuerpo, actor }, [id]) => controllers.gobierno.pruebaManipulacion(id, cuerpo, actor)),
  g(/^infraestructura$/, ({ controllers }) => controllers.gobierno.infraestructura()),
  p(/^infraestructura\/([^/]+)$/, ({ controllers, cuerpo, actor }, [id]) => controllers.gobierno.operarComponente(id, cuerpo, actor)),
  g(/^respaldos$/, ({ controllers }) => controllers.gobierno.respaldos()),
  p(/^respaldos$/, ({ controllers, actor }) => controllers.gobierno.crearRespaldo(actor)),
  p(/^respaldos\/dr$/, ({ controllers, actor }) => controllers.gobierno.conmutarRegion(actor)),
  p(/^respaldos\/([^/]+)\/restaurar$/, ({ controllers, actor }, [id]) => controllers.gobierno.restaurar(id, actor)),
  g(/^canales$/, ({ controllers }) => controllers.gobierno.canales()),
  p(/^canales\/([^/]+)$/, ({ controllers, cuerpo, actor }, [c]) => controllers.gobierno.actualizarCanal(c, cuerpo, actor)),
  g(/^plataforma$/, ({ controllers }) => controllers.reportes.plataforma()),
];

export async function despachar(req: NextRequest, segmentos: string[]): Promise<NextResponse> {
  const ruta = segmentos.map(decodeURIComponent).join("/");
  for (const r of RUTAS) {
    if (r.metodo !== req.method) continue;
    const m = r.patron.exec(ruta);
    if (!m) continue;
    if (r.directo) return r.directo(req);
    return manejar(req, ruta, async (ctx) => r.ejecutar!(ctx, m.slice(1)));
  }
  return NextResponse.json({ ok: false, error: `Ruta no encontrada: ${req.method} /api/${ruta}` }, { status: 404 });
}
