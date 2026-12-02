import { Rol } from "@/domain/Usuario";
import { UsuarioSistema } from "@/domain/UsuarioSistema";

export interface RegistroAcceso {
  id: string;
  fecha: Date;
  usuario: string;
  rol: Rol | "DESCONOCIDO";
  accion: string; // LOGIN, LOGOUT, API, PAGINA
  recurso: string;
  resultado: "PERMITIDO" | "DENEGADO" | "FALLIDO";
  detalle: string;
  ip: string;
}

/** Puerto de gestión de identidades y accesos (IAM) — UC-015. */
export interface IIdentidades {
  guardarUsuario(u: UsuarioSistema): Promise<void>;
  obtenerUsuario(usuario: string): Promise<UsuarioSistema | null>;
  listarUsuarios(): Promise<UsuarioSistema[]>;
  registrarAcceso(r: RegistroAcceso): Promise<void>;
  listarAccesos(limite?: number): Promise<RegistroAcceso[]>;
}
