import { ROLES, Rol } from "@/domain/Usuario";

export const COOKIE_SESION = "erp_sesion";

export interface Sesion {
  usuario: string;
  nombre: string;
  rol: Rol;
  clienteId?: string;
}

/** Sesión simulada (sin firma): suficiente para el prototipo, NO para producción. */
export function codificarSesion(s: Sesion): string {
  return encodeURIComponent(JSON.stringify(s));
}

export function decodificarSesion(valor: string | undefined): Sesion | null {
  if (!valor) return null;
  try {
    const s = JSON.parse(decodeURIComponent(valor)) as Sesion;
    return ROLES.includes(s.rol) && typeof s.usuario === "string" ? s : null;
  } catch {
    return null;
  }
}
