import { NextRequest, NextResponse } from "next/server";
import { manejar } from "./manejador";
import { cerrarSesion, iniciarSesion, leerSesion, opcionesLogin } from "./sesionHttp";

type Ctx = Parameters<Parameters<typeof manejar>[1]>[0];
interface Ruta {
  metodo: "GET" | "POST" | "DELETE";
  patron: RegExp;
  /** Rutas públicas o de sesión (no pasan por manejar). */
  directo?: (req: NextRequest) => Promise<NextResponse>;
  ejecutar?: (ctx: Ctx, params: string[]) => Promise<unknown>;
}

/**
 * Tabla de rutas del API. Se usa un único route handler (catch-all) para que, en Vercel,
 * todo el API viva en la misma función serverless y comparta el estado en memoria del prototipo.
 */
const RUTAS: Ruta[] = [
  { metodo: "GET", patron: /^sesion$/, directo: leerSesion },
  { metodo: "POST", patron: /^sesion$/, directo: iniciarSesion },
  { metodo: "DELETE", patron: /^sesion$/, directo: cerrarSesion },
  { metodo: "GET", patron: /^sesion\/opciones$/, directo: opcionesLogin },

  { metodo: "GET", patron: /^clientes$/, ejecutar: ({ controllers, query }) => controllers.cliente.listar(query.get("q") ?? undefined) },
  { metodo: "POST", patron: /^clientes$/, ejecutar: ({ controllers, cuerpo, actor }) => controllers.cliente.registrar(cuerpo, actor) },
  { metodo: "GET", patron: /^clientes\/([^/]+)\/posicion$/, ejecutar: ({ controllers, actor }, [id]) => controllers.cliente.consultarPosicion(id, actor) },
  { metodo: "POST", patron: /^cuentas$/, ejecutar: ({ controllers, cuerpo, actor }) => controllers.cliente.abrirCuenta(cuerpo, actor) },
  { metodo: "POST", patron: /^cdts$/, ejecutar: ({ controllers, cuerpo, actor }) => controllers.cliente.constituirCDT(cuerpo, actor) },

  { metodo: "GET", patron: /^creditos$/, ejecutar: ({ controllers }) => controllers.credito.bandeja() },
  { metodo: "POST", patron: /^creditos$/, ejecutar: ({ controllers, cuerpo, actor }) => controllers.credito.solicitar(cuerpo, actor) },
  { metodo: "POST", patron: /^creditos\/([^/]+)\/decision$/, ejecutar: ({ controllers, cuerpo, actor }, [id]) => controllers.credito.decidir(id, cuerpo, actor) },
  { metodo: "POST", patron: /^creditos\/([^/]+)\/desembolso$/, ejecutar: ({ controllers, cuerpo, actor }, [id]) => controllers.credito.desembolsar(id, cuerpo, actor) },
  { metodo: "GET", patron: /^creditos\/([^/]+)\/cuotas$/, ejecutar: ({ controllers, actor }, [id]) => controllers.credito.cuotas(id, actor) },

  { metodo: "POST", patron: /^pagos$/, ejecutar: ({ controllers, cuerpo, actor }) => controllers.pago.registrar(cuerpo, actor) },

  { metodo: "GET", patron: /^contabilidad$/, ejecutar: ({ controllers }) => controllers.reportes.libroContable() },
  { metodo: "GET", patron: /^riesgos\/alertas$/, ejecutar: ({ controllers }) => controllers.reportes.alertas() },
  { metodo: "POST", patron: /^riesgos\/alertas\/([^/]+)$/, ejecutar: ({ controllers, cuerpo, actor }, [id]) => controllers.reportes.gestionarAlerta(id, cuerpo, actor) },
  {
    metodo: "GET", patron: /^auditoria$/,
    ejecutar: ({ controllers, query }) => controllers.reportes.auditoria({ usuario: query.get("usuario") ?? "", operacion: query.get("operacion") ?? "", desde: query.get("desde") ?? "", hasta: query.get("hasta") ?? "" }),
  },
  { metodo: "GET", patron: /^bi$/, ejecutar: ({ controllers }) => controllers.reportes.indicadores() },
  { metodo: "GET", patron: /^plataforma$/, ejecutar: ({ controllers }) => controllers.reportes.plataforma() },
];

export async function despachar(req: NextRequest, segmentos: string[]): Promise<NextResponse> {
  const ruta = segmentos.map(decodeURIComponent).join("/");
  for (const r of RUTAS) {
    if (r.metodo !== req.method) continue;
    const m = r.patron.exec(ruta);
    if (!m) continue;
    if (r.directo) return r.directo(req);
    return manejar(req, (ctx) => r.ejecutar!(ctx, m.slice(1)));
  }
  return NextResponse.json({ ok: false, error: `Ruta no encontrada: ${req.method} /api/${ruta}` }, { status: 404 });
}
