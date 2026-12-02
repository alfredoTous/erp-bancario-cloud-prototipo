import type { IIdentidades, RegistroAcceso } from "@/application/puertos";
import { UsuarioSistema } from "@/domain/UsuarioSistema";

/** Directorio de identidades en memoria (simula un IdP tipo Cognito / Entra ID). */
export class IdentidadesRepository implements IIdentidades {
  private usuarios = new Map<string, UsuarioSistema>();
  private accesos: RegistroAcceso[] = [];

  async guardarUsuario(u: UsuarioSistema) { this.usuarios.set(u.usuario, u); }
  async obtenerUsuario(usuario: string) { return this.usuarios.get(usuario) ?? null; }
  async listarUsuarios() { return [...this.usuarios.values()]; }

  async registrarAcceso(r: RegistroAcceso) {
    this.accesos.push(r);
    if (this.accesos.length > 5000) this.accesos.splice(0, this.accesos.length - 5000);
  }

  async listarAccesos(limite = 300) {
    return this.accesos.slice(-limite).reverse();
  }
}
