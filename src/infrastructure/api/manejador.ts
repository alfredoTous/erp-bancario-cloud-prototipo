import { NextRequest, NextResponse } from "next/server";
import { ErrorDominio, generarId } from "@/domain/comunes";
import { Actor } from "@/domain/Usuario";
import { obtenerContenedor, Contenedor } from "../contenedor";
import { autorizarApi } from "../gateway/politicas";
import { COOKIE_SESION, decodificarSesion } from "../gateway/sesion";
import { servicioDeRuta } from "../servicios/PlataformaCloudSimulada";

const ESTADO_POR_CODIGO: Record<string, number> = {
  NO_ENCONTRADO: 404,
  NO_AUTORIZADO: 403,
  SIN_ATRIBUCION: 403,
  USUARIO_BLOQUEADO: 403,
  DUPLICADO: 409,
};

export interface Contexto {
  controllers: Contenedor["controllers"];
  actor: Actor;
  cuerpo: Record<string, unknown>;
  query: URLSearchParams;
}

/**
 * Comprobante de la operación: lo que el caso de uso dejó en cada sistema durante la solicitud.
 * Hace visible el resultado esperado del caso de uso principal: registrada, validada, contabilizada y auditada.
 */
export interface TrazaOperacion {
  traceId: string;
  servicio: string;
  duracionMs: number;
  auditoria: { id: string; operacion: string; resultado: string; detalle: string; hash: string }[];
  asientos: { id: string; descripcion: string; total: number; lineas: number }[];
  eventos: { topico: string; offset: number; suscriptores: string[] }[];
  alertas: { id: string; tipo: string; nivel: string }[];
  erp: { comprobante: string; centroCosto: string }[];
  notificaciones: number;
}

async function fotografia(c: Contenedor) {
  const [aud, libro, bus, alertas, erp, notif] = await Promise.all([
    c.d.auditoria.listar(), c.d.contabilidad.listarAsientos(), c.d.bus.historial(Number.MAX_SAFE_INTEGER), c.d.riesgos.listarAlertas(), c.d.erp.listarOperaciones(), c.d.cloud.listarNotificaciones(),
  ]);
  return { aud: aud.length, libro: libro.length, bus: bus.length, alertas: alertas.length, erp: erp.length, notif: notif.length };
}

async function construirTraza(c: Contenedor, antes: Awaited<ReturnType<typeof fotografia>>, traceId: string, servicio: string, inicio: number): Promise<TrazaOperacion> {
  const [aud, libro, bus, alertas, erp, notif] = await Promise.all([
    c.d.auditoria.listar(), c.d.contabilidad.listarAsientos(), c.d.bus.historial(Number.MAX_SAFE_INTEGER), c.d.riesgos.listarAlertas(), c.d.erp.listarOperaciones(), c.d.cloud.listarNotificaciones(),
  ]);
  return {
    traceId, servicio, duracionMs: Math.round(performance.now() - inicio),
    auditoria: aud.slice(antes.aud).map((a) => ({ id: a.id, operacion: a.operacion, resultado: a.resultado, detalle: a.detalle, hash: a.hash.slice(0, 16) })),
    asientos: libro.slice(antes.libro).map((a) => ({ id: a.id, descripcion: a.descripcion, total: a.totalDebitos, lineas: a.lineas.length })),
    // historial() viene del más reciente al más antiguo
    eventos: bus.slice(0, bus.length - antes.bus).reverse().map((m) => ({ topico: m.topico, offset: m.offset, suscriptores: m.entregas.filter((e) => e.ok).map((e) => e.suscriptor) })),
    alertas: alertas.slice(antes.alertas).map((a) => ({ id: a.id, tipo: a.tipo, nivel: a.nivel })),
    erp: erp.slice(antes.erp).map((r) => ({ comprobante: r.comprobante, centroCosto: r.centroCosto })),
    notificaciones: notif.length - antes.notif,
  };
}

/**
 * Adaptador HTTP común (parte del API Gateway): sesión → autorización por rol + identidad (registrada en el SIEM)
 * → disponibilidad del microservicio → controller → traducción de errores → traza de observabilidad.
 */
export async function manejar(req: NextRequest, ruta: string, fn: (ctx: Contexto) => Promise<unknown>): Promise<NextResponse> {
  const inicio = performance.now();
  const traceId = generarId("TRC");
  const servicio = servicioDeRuta(ruta);
  const sesion = decodificarSesion(req.cookies.get(COOKIE_SESION)?.value);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "127.0.0.1";
  const c = await obtenerContenedor();
  let estado = 200;
  const responder = (cuerpo: unknown, status = 200) => {
    estado = status;
    const res = NextResponse.json(cuerpo, { status });
    res.headers.set("x-trace-id", traceId);
    res.headers.set("x-servicio", servicio);
    return res;
  };
  try {
    if (!sesion) return responder({ ok: false, error: "No autenticado" }, 401);
    const politica = autorizarApi(`/api/${ruta}`, req.method, sesion.rol) === "PERMITIR";
    const acceso = await c.casos.controlDeAcceso.ejecutar({ usuario: sesion.usuario, rol: sesion.rol, recurso: `${req.method} /api/${ruta}`, permitidoPorPolitica: politica, ip });
    if (!acceso.permitido) return responder({ ok: false, error: `Acceso denegado por el API Gateway: ${acceso.motivo}`, gateway: true }, 403);

    const disponibilidad = c.plataforma.servicioDisponible(servicio);
    if (!disponibilidad.disponible) {
      return responder({ ok: false, error: `Servicio ${servicio} no disponible (circuit breaker abierto). El administrador de TI debe recuperarlo en Infraestructura.`, codigo: "SERVICIO_NO_DISPONIBLE" }, 503);
    }

    const cuerpo = req.method === "GET" ? {} : ((await req.json().catch(() => ({}))) as Record<string, unknown>);
    const actor: Actor = { usuario: sesion.usuario, rol: sesion.rol, clienteId: sesion.clienteId };
    const esComando = req.method !== "GET";
    const antes = esComando ? await fotografia(c) : null;
    try {
      const data = await fn({ controllers: c.controllers, actor, cuerpo, query: req.nextUrl.searchParams });
      const traza = antes ? await construirTraza(c, antes, traceId, servicio, inicio) : undefined;
      return responder({ ok: true, data, traza });
    } catch (e) {
      const traza = antes ? await construirTraza(c, antes, traceId, servicio, inicio) : undefined;
      if (e instanceof ErrorDominio) return responder({ ok: false, error: e.message, codigo: e.codigo, traza }, ESTADO_POR_CODIGO[e.codigo] ?? 422);
      throw e;
    }
  } catch (e) {
    console.error(e);
    return responder({ ok: false, error: "Error interno del servidor" }, 500);
  } finally {
    c.plataforma.registrarSolicitud({ traceId, fecha: new Date(), metodo: req.method, ruta: `/api/${ruta}`, servicio, estado, duracionMs: Math.max(1, Math.round(performance.now() - inicio)), usuario: sesion?.usuario ?? "anónimo" });
  }
}
