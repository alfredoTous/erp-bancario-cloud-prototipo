import { ErrorDominio, generarId, Ciudad, CIUDADES } from "@/domain/comunes";
import { Actor, Rol, ROLES } from "@/domain/Usuario";
import { UsuarioSistema } from "@/domain/UsuarioSistema";
import { CasoDeUsoBase, ErrorAplicacion } from "../../comunes/CasoDeUsoBase";
import type { RegistroAcceso } from "../../puertos";

/** UC-015: autenticación de colaboradores contra el directorio (con registro de intentos). */
export class AutenticarColaborador extends CasoDeUsoBase {
  async ejecutar(usuario: string, ip: string): Promise<UsuarioSistema> {
    const u = await this.d.identidades.obtenerUsuario(usuario);
    const registrar = (resultado: RegistroAcceso["resultado"], detalle: string, rol: Rol | "DESCONOCIDO") =>
      this.d.identidades.registrarAcceso({ id: generarId("ACC"), fecha: this.ahora(), usuario, rol, accion: "LOGIN", recurso: "/login", resultado, detalle, ip });
    if (!u) {
      await registrar("FALLIDO", "Usuario inexistente", "DESCONOCIDO");
      throw new ErrorAplicacion("Usuario no registrado en el directorio", "NO_AUTORIZADO");
    }
    try {
      u.asegurarPuedeIngresar();
    } catch (e) {
      u.intentosFallidos += 1;
      await this.d.identidades.guardarUsuario(u);
      await registrar("FALLIDO", "Usuario bloqueado", u.rol);
      throw e;
    }
    u.ultimoAcceso = this.ahora();
    u.intentosFallidos = 0;
    await this.d.identidades.guardarUsuario(u);
    await registrar("PERMITIDO", u.mfa ? "Autenticación con MFA (simulado)" : "Autenticación sin MFA", u.rol);
    return u;
  }
}

/** UC-015: control de acceso por solicitud — decisión del gateway + estado de la identidad, siempre registrado (SIEM). */
export class ControlDeAcceso extends CasoDeUsoBase {
  async ejecutar(p: { usuario: string; rol: Rol | null; recurso: string; permitidoPorPolitica: boolean; ip: string }): Promise<{ permitido: boolean; motivo: string }> {
    let permitido = p.permitidoPorPolitica;
    let motivo = permitido ? "Autorizado por política de rol" : `El rol ${p.rol ?? "anónimo"} no tiene permiso`;
    const interno = p.rol && p.rol !== "CLIENTE_PERSONAL" && p.rol !== "CLIENTE_CORPORATIVO";
    if (permitido && interno) {
      const u = await this.d.identidades.obtenerUsuario(p.usuario);
      if (!u || !u.activo) { permitido = false; motivo = "Identidad bloqueada o inexistente en el directorio"; }
      else if (u.rol !== p.rol) { permitido = false; motivo = `La sesión dice ${p.rol} pero el directorio asigna ${u.rol}`; }
    }
    await this.d.identidades.registrarAcceso({ id: generarId("ACC"), fecha: this.ahora(), usuario: p.usuario, rol: p.rol ?? "DESCONOCIDO", accion: "API", recurso: p.recurso, resultado: permitido ? "PERMITIDO" : "DENEGADO", detalle: motivo, ip: p.ip });
    return { permitido, motivo };
  }
}

export class ListarUsuarios extends CasoDeUsoBase {
  async ejecutar(f: { texto?: string; rol?: string; ciudad?: string }): Promise<{ usuarios: UsuarioSistema[]; total: number; porRol: Record<string, number>; bloqueados: number; sinMFA: number }> {
    const todos = await this.d.identidades.listarUsuarios();
    const t = f.texto?.toLowerCase();
    const usuarios = todos
      .filter((u) => !f.rol || u.rol === f.rol)
      .filter((u) => !f.ciudad || u.ciudad === f.ciudad)
      .filter((u) => !t || `${u.usuario} ${u.nombre}`.toLowerCase().includes(t))
      .sort((a, b) => Number(a.activo) - Number(b.activo) || a.usuario.localeCompare(b.usuario));
    const porRol: Record<string, number> = {};
    for (const u of todos) porRol[u.rol] = (porRol[u.rol] ?? 0) + 1;
    return { usuarios: usuarios.slice(0, 200), total: todos.length, porRol, bloqueados: todos.filter((u) => !u.activo).length, sinMFA: todos.filter((u) => !u.mfa).length };
  }
}

export class CrearUsuario extends CasoDeUsoBase {
  async ejecutar(e: { usuario: string; nombre: string; rol: Rol; ciudad: Ciudad }, actor: Actor): Promise<UsuarioSistema> {
    return this.auditado(actor, "UC-015 CrearUsuario", "Usuario", async () => {
      if (!ROLES.includes(e.rol)) throw new ErrorDominio("Rol inválido", "DATO_INVALIDO");
      if (!CIUDADES.includes(e.ciudad)) throw new ErrorDominio("Ciudad inválida", "DATO_INVALIDO");
      if (await this.d.identidades.obtenerUsuario(e.usuario)) throw new ErrorAplicacion(`El usuario ${e.usuario} ya existe`, "DUPLICADO");
      const u = UsuarioSistema.crear({ ...e, fecha: this.ahora() });
      await this.d.identidades.guardarUsuario(u);
      return { resultado: u, entidadId: u.usuario, detalle: `Alta de ${u.nombre} como ${u.rol} en ${u.ciudad}` };
    });
  }
}

export type AccionUsuario = "BLOQUEAR" | "DESBLOQUEAR" | "CAMBIAR_ROL" | "ACTIVAR_MFA" | "DESACTIVAR_MFA";

export class ActualizarUsuario extends CasoDeUsoBase {
  async ejecutar(e: { usuario: string; accion: AccionUsuario; rol?: Rol }, actor: Actor): Promise<UsuarioSistema> {
    return this.auditado(actor, `UC-015 ${e.accion}`, "Usuario", async () => {
      const u = await this.d.identidades.obtenerUsuario(e.usuario);
      if (!u) throw new ErrorAplicacion("Usuario no existe", "NO_ENCONTRADO");
      if (u.usuario === actor.usuario && (e.accion === "BLOQUEAR" || e.accion === "CAMBIAR_ROL")) {
        throw new ErrorDominio("Segregación de funciones: no puede bloquearse ni cambiarse el rol a sí mismo", "POLITICA_SEGURIDAD");
      }
      const antes = `${u.rol}/${u.activo ? "activo" : "bloqueado"}/MFA ${u.mfa ? "sí" : "no"}`;
      switch (e.accion) {
        case "BLOQUEAR": u.bloquear(); break;
        case "DESBLOQUEAR": u.desbloquear(); break;
        case "CAMBIAR_ROL": if (!e.rol || !ROLES.includes(e.rol)) throw new ErrorDominio("Rol inválido", "DATO_INVALIDO"); u.cambiarRol(e.rol); break;
        case "ACTIVAR_MFA": u.configurarMFA(true); break;
        case "DESACTIVAR_MFA": u.configurarMFA(false); break;
      }
      await this.d.identidades.guardarUsuario(u);
      return { resultado: u, entidadId: u.usuario, detalle: `${antes} → ${u.rol}/${u.activo ? "activo" : "bloqueado"}/MFA ${u.mfa ? "sí" : "no"}` };
    }, e.usuario);
  }
}

export class ConsultarAccesos extends CasoDeUsoBase {
  async ejecutar(f: { resultado?: string; usuario?: string }): Promise<{ accesos: RegistroAcceso[]; denegados: number; fallidos: number; total: number }> {
    const todos = await this.d.identidades.listarAccesos(2000);
    const accesos = todos.filter((a) => !f.resultado || a.resultado === f.resultado).filter((a) => !f.usuario || a.usuario.includes(f.usuario));
    return { accesos: accesos.slice(0, 300), denegados: todos.filter((a) => a.resultado === "DENEGADO").length, fallidos: todos.filter((a) => a.resultado === "FALLIDO").length, total: todos.length };
  }
}
