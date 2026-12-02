import { NextRequest, NextResponse } from "next/server";
import { autorizarApi, autorizarPagina, paginaInicio } from "@/infrastructure/gateway/politicas";
import { COOKIE_SESION, decodificarSesion } from "@/infrastructure/gateway/sesion";

/**
 * API Gateway simulado (CAPA 4): autentica por la cookie de sesión y autoriza por rol
 * antes de que la petición llegue a las API routes o a las páginas.
 */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const sesion = decodificarSesion(req.cookies.get(COOKIE_SESION)?.value);

  if (pathname.startsWith("/api/")) {
    const decision = autorizarApi(pathname, req.method, sesion?.rol ?? null);
    if (decision === "NO_AUTENTICADO") return NextResponse.json({ ok: false, error: "No autenticado", gateway: true }, { status: 401 });
    if (decision === "PROHIBIDO") return NextResponse.json({ ok: false, error: `El rol ${sesion?.rol} no tiene acceso a ${req.method} ${pathname}`, gateway: true }, { status: 403 });
    const res = NextResponse.next();
    res.headers.set("x-gateway", "erp-bancario");
    return res;
  }

  if (pathname === "/login") return NextResponse.next();
  if (!sesion) return NextResponse.redirect(new URL("/login", req.url));
  if (pathname === "/" || !autorizarPagina(pathname, sesion.rol)) {
    return NextResponse.redirect(new URL(paginaInicio(sesion.rol), req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
