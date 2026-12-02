import { NextRequest, NextResponse } from "next/server";
import { autorizarPagina, esApiPublica, paginaInicio, PAGINAS_PUBLICAS } from "@/infrastructure/gateway/politicas";
import { COOKIE_SESION, decodificarSesion } from "@/infrastructure/gateway/sesion";

/**
 * API Gateway simulado — borde (CAPA 4): autentica por la cookie de sesión y autoriza las pantallas por rol.
 * La autorización fina del API (rol + estado de la identidad + registro en el SIEM) ocurre en el
 * enrutador del API (src/infrastructure/api), que sí tiene acceso al directorio de identidades.
 */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const sesion = decodificarSesion(req.cookies.get(COOKIE_SESION)?.value);

  if (pathname.startsWith("/api/")) {
    if (!sesion && !esApiPublica(pathname)) return NextResponse.json({ ok: false, error: "No autenticado", gateway: true }, { status: 401 });
    const res = NextResponse.next();
    res.headers.set("x-gateway", "erp-bancario");
    return res;
  }

  if (PAGINAS_PUBLICAS.includes(pathname)) return NextResponse.next();
  if (!sesion) return NextResponse.redirect(new URL("/login", req.url));
  if (pathname === "/" || !autorizarPagina(pathname, sesion.rol)) {
    return NextResponse.redirect(new URL(paginaInicio(sesion.rol), req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
