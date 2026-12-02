import { NextRequest, NextResponse } from "next/server";
import { ErrorDominio } from "@/domain/comunes";
import { Actor } from "@/domain/Usuario";
import { obtenerContenedor, Contenedor } from "../contenedor";
import { COOKIE_SESION, decodificarSesion } from "../gateway/sesion";

const ESTADO_POR_CODIGO: Record<string, number> = {
  NO_ENCONTRADO: 404,
  NO_AUTORIZADO: 403,
  SIN_ATRIBUCION: 403,
  DUPLICADO: 409,
};

interface Contexto {
  controllers: Contenedor["controllers"];
  actor: Actor;
  cuerpo: Record<string, unknown>;
  query: URLSearchParams;
}

/** Adaptador HTTP común: resuelve sesión, ejecuta el controller y traduce errores a códigos HTTP. */
export async function manejar(req: NextRequest, fn: (ctx: Contexto) => Promise<unknown>): Promise<NextResponse> {
  const sesion = decodificarSesion(req.cookies.get(COOKIE_SESION)?.value);
  if (!sesion) return NextResponse.json({ ok: false, error: "No autenticado" }, { status: 401 });
  try {
    const { controllers } = await obtenerContenedor();
    const cuerpo = req.method === "GET" ? {} : ((await req.json().catch(() => ({}))) as Record<string, unknown>);
    const actor: Actor = { usuario: sesion.usuario, rol: sesion.rol, clienteId: sesion.clienteId };
    const data = await fn({ controllers, actor, cuerpo, query: req.nextUrl.searchParams });
    return NextResponse.json({ ok: true, data });
  } catch (e) {
    if (e instanceof ErrorDominio) {
      return NextResponse.json({ ok: false, error: e.message, codigo: e.codigo }, { status: ESTADO_POR_CODIGO[e.codigo] ?? 422 });
    }
    console.error(e);
    return NextResponse.json({ ok: false, error: "Error interno del servidor" }, { status: 500 });
  }
}
