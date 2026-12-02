import { NextRequest, NextResponse } from "next/server";
import { ErrorDominio } from "@/domain/comunes";
import { NOMBRE_ROL, ROLES, Rol } from "@/domain/Usuario";
import { obtenerContenedor } from "../contenedor";
import { paginaInicio } from "../gateway/politicas";
import { codificarSesion, COOKIE_SESION, decodificarSesion, Sesion } from "../gateway/sesion";
import { USUARIOS_DESIGNADOS } from "../semilla/datosSemilla";

/**
 * Login simulado: el usuario elige un rol (y un cliente o colaborador). Para colaboradores se
 * autentica contra el directorio IAM, así que un usuario bloqueado por seguridad no puede entrar.
 */
export async function iniciarSesion(req: NextRequest) {
  const cuerpo = (await req.json().catch(() => ({}))) as { rol?: Rol; clienteId?: string; usuario?: string };
  const rol = cuerpo.rol;
  if (!rol || !ROLES.includes(rol)) return NextResponse.json({ ok: false, error: "Rol inválido" }, { status: 400 });
  const c = await obtenerContenedor();
  let sesion: Sesion;
  if (rol === "CLIENTE_PERSONAL" || rol === "CLIENTE_CORPORATIVO") {
    const cliente = cuerpo.clienteId ? await c.d.core.obtenerCliente(cuerpo.clienteId) : null;
    const tipoEsperado = rol === "CLIENTE_PERSONAL" ? "NATURAL" : "JURIDICA";
    if (!cliente || cliente.tipo !== tipoEsperado) return NextResponse.json({ ok: false, error: "Seleccione un cliente válido para el rol" }, { status: 400 });
    sesion = { usuario: cliente.documento, nombre: cliente.nombre, rol, clienteId: cliente.id };
  } else {
    const usuario = cuerpo.usuario || USUARIOS_DESIGNADOS[rol]?.usuario;
    if (!usuario) return NextResponse.json({ ok: false, error: "Rol sin usuario designado" }, { status: 400 });
    try {
      const u = await c.casos.autenticarColaborador.ejecutar(usuario, req.headers.get("x-forwarded-for") ?? "127.0.0.1");
      if (u.rol !== rol) return NextResponse.json({ ok: false, error: `El usuario ${u.usuario} tiene el rol ${NOMBRE_ROL[u.rol]} en el directorio` }, { status: 403 });
      sesion = { usuario: u.usuario, nombre: u.nombre, rol };
    } catch (e) {
      return NextResponse.json({ ok: false, error: e instanceof ErrorDominio ? e.message : "No fue posible autenticar" }, { status: 403 });
    }
  }
  const res = NextResponse.json({ ok: true, data: { sesion, inicio: paginaInicio(rol) } });
  res.cookies.set(COOKIE_SESION, codificarSesion(sesion), { httpOnly: false, sameSite: "lax", path: "/", maxAge: 60 * 60 * 8 });
  return res;
}

export async function opcionesLogin(_req?: NextRequest) {
  void _req;
  const { d } = await obtenerContenedor();
  const [clientes, usuarios] = await Promise.all([d.core.listarClientes(), d.identidades.listarUsuarios()]);
  return NextResponse.json({
    ok: true,
    data: {
      roles: ROLES.map((r) => {
        const designado = USUARIOS_DESIGNADOS[r];
        const otros = usuarios.filter((u) => u.rol === r && u.usuario !== designado?.usuario).slice(0, 6);
        return {
          rol: r, nombre: NOMBRE_ROL[r], usuario: designado?.nombre ?? null,
          usuarios: designado ? [{ usuario: designado.usuario, nombre: designado.nombre }, ...otros.map((u) => ({ usuario: u.usuario, nombre: `${u.nombre} · ${u.ciudad}${u.activo ? "" : " (bloqueado)"}` }))] : [],
        };
      }),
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
