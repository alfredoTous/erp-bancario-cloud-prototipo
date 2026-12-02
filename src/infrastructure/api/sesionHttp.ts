import { NextRequest, NextResponse } from "next/server";
import { NOMBRE_ROL, ROLES, Rol } from "@/domain/Usuario";
import { obtenerContenedor } from "../contenedor";
import { paginaInicio } from "../gateway/politicas";
import { codificarSesion, COOKIE_SESION, decodificarSesion, Sesion } from "../gateway/sesion";
import { USUARIOS_INTERNOS } from "../semilla/datosSemilla";

const USUARIO_POR_ROL: Partial<Record<Rol, { usuario: string; nombre: string }>> = {
  ASESOR_COMERCIAL: { usuario: USUARIOS_INTERNOS.asesor.usuario, nombre: "Laura Gómez" },
  ANALISTA_CREDITO: { usuario: USUARIOS_INTERNOS.analista.usuario, nombre: "Carlos Mejía" },
  CAJERO: { usuario: USUARIOS_INTERNOS.cajero.usuario, nombre: "María Rodríguez" },
  GERENTE_OFICINA: { usuario: USUARIOS_INTERNOS.gerente.usuario, nombre: "Jorge Castro" },
  DIRECTOR_FINANCIERO: { usuario: USUARIOS_INTERNOS.director.usuario, nombre: "Diana Vargas" },
  OFICIAL_RIESGOS: { usuario: "andres.pineda", nombre: "Andrés Pineda" },
  AUDITOR: { usuario: "sofia.lozano", nombre: "Sofía Lozano" },
  ADMIN_TI: { usuario: "admin.ti", nombre: "Equipo de TI" },
};

/** Login simulado: el usuario elige un rol (y un cliente si el rol es de cliente). */
export async function iniciarSesion(req: NextRequest) {
  const cuerpo = (await req.json().catch(() => ({}))) as { rol?: Rol; clienteId?: string };
  const rol = cuerpo.rol;
  if (!rol || !ROLES.includes(rol)) return NextResponse.json({ ok: false, error: "Rol inválido" }, { status: 400 });
  let sesion: Sesion;
  if (rol === "CLIENTE_PERSONAL" || rol === "CLIENTE_CORPORATIVO") {
    const { d } = await obtenerContenedor();
    const cliente = cuerpo.clienteId ? await d.core.obtenerCliente(cuerpo.clienteId) : null;
    const tipoEsperado = rol === "CLIENTE_PERSONAL" ? "NATURAL" : "JURIDICA";
    if (!cliente || cliente.tipo !== tipoEsperado) return NextResponse.json({ ok: false, error: "Seleccione un cliente válido para el rol" }, { status: 400 });
    sesion = { usuario: cliente.documento, nombre: cliente.nombre, rol, clienteId: cliente.id };
  } else {
    sesion = { ...USUARIO_POR_ROL[rol]!, rol };
  }
  const res = NextResponse.json({ ok: true, data: { sesion, inicio: paginaInicio(rol) } });
  res.cookies.set(COOKIE_SESION, codificarSesion(sesion), { httpOnly: false, sameSite: "lax", path: "/", maxAge: 60 * 60 * 8 });
  return res;
}

export async function opcionesLogin(_req?: NextRequest) {
  void _req;
  const { d } = await obtenerContenedor();
  const clientes = await d.core.listarClientes();
  return NextResponse.json({
    ok: true,
    data: {
      roles: ROLES.map((r) => ({ rol: r, nombre: NOMBRE_ROL[r], usuario: USUARIO_POR_ROL[r]?.nombre ?? null })),
      clientes: clientes.map((c) => ({ id: c.id, nombre: c.nombre, tipo: c.tipo, ciudad: c.ciudad })),
    },
  });
}

export async function leerSesion(req: NextRequest) {
  return NextResponse.json({ ok: true, data: decodificarSesion(req.cookies.get(COOKIE_SESION)?.value) });
}

export async function cerrarSesion(_req?: NextRequest) {
  void _req;
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(COOKIE_SESION);
  return res;
}
