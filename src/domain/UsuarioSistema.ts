import { Ciudad, ErrorDominio } from "./comunes";
import { Rol } from "./Usuario";

/** Identidad de un colaborador del banco (UC-015 Gestionar identidades y accesos). */
export class UsuarioSistema {
  constructor(
    public readonly usuario: string,
    public nombre: string,
    public rol: Rol,
    public ciudad: Ciudad,
    public activo: boolean,
    public mfa: boolean,
    public readonly fechaCreacion: Date,
    public ultimoAcceso?: Date,
    public intentosFallidos = 0,
  ) {}

  static crear(p: { usuario: string; nombre: string; rol: Rol; ciudad: Ciudad; fecha: Date; mfa?: boolean }): UsuarioSistema {
    if (!/^[a-z][a-z0-9._-]{3,30}$/.test(p.usuario)) throw new ErrorDominio("Usuario inválido (minúsculas, 4-31 caracteres, ej. nombre.apellido)", "DATO_INVALIDO");
    if (p.rol === "CLIENTE_PERSONAL" || p.rol === "CLIENTE_CORPORATIVO") throw new ErrorDominio("Los clientes no son colaboradores del banco", "DATO_INVALIDO");
    return new UsuarioSistema(p.usuario, p.nombre, p.rol, p.ciudad, true, p.mfa ?? true, p.fecha);
  }

  asegurarPuedeIngresar(): void {
    if (!this.activo) throw new ErrorDominio(`El usuario ${this.usuario} está bloqueado. Contacte al oficial de seguridad`, "USUARIO_BLOQUEADO");
  }

  /** Política: privilegios elevados (TI, seguridad, director, auditor) exigen MFA. */
  get requiereMFA(): boolean {
    return ["ADMIN_TI", "OFICIAL_SEGURIDAD", "DIRECTOR_FINANCIERO", "AUDITOR"].includes(this.rol);
  }

  bloquear(): void {
    this.activo = false;
  }

  desbloquear(): void {
    this.activo = true;
    this.intentosFallidos = 0;
  }

  cambiarRol(rol: Rol): void {
    if (rol === "CLIENTE_PERSONAL" || rol === "CLIENTE_CORPORATIVO") throw new ErrorDominio("Rol no válido para colaboradores", "DATO_INVALIDO");
    this.rol = rol;
  }

  configurarMFA(activo: boolean): void {
    if (!activo && this.requiereMFA) throw new ErrorDominio(`El rol ${this.rol} exige MFA por política de seguridad`, "POLITICA_SEGURIDAD");
    this.mfa = activo;
  }
}
