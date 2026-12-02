import { ConfiguracionCanal } from "@/domain/CanalDigital";
import { ErrorDominio } from "@/domain/comunes";
import { IncidenteOperacional } from "@/domain/IncidenteOperacional";
import { Canal } from "@/domain/Transaccion";
import { Actor } from "@/domain/Usuario";
import { CasoDeUsoBase, ErrorAplicacion } from "../../comunes/CasoDeUsoBase";
import type { ComponenteCloud, Respaldo, TrazaSolicitud } from "../../puertos";
import { BANCO } from "../finanzas/GestionFinanciera";

export interface MetricaServicio { servicio: string; solicitudes: number; errores: number; latenciaPromedio: number; p95: number }

/** UC-016 Administrar infraestructura Cloud: inventario por capa, métricas y trazas (observabilidad). */
export class ConsultarInfraestructura extends CasoDeUsoBase {
  async ejecutar() {
    const [componentes, trazas, dr] = await Promise.all([this.d.plataforma.listarComponentes(), this.d.plataforma.listarTrazas(500), this.d.plataforma.estadoDR()]);
    const porServicio = new Map<string, TrazaSolicitud[]>();
    for (const t of trazas) porServicio.set(t.servicio, [...(porServicio.get(t.servicio) ?? []), t]);
    const metricas: MetricaServicio[] = [...porServicio.entries()].map(([servicio, ts]) => {
      const dur = ts.map((t) => t.duracionMs).sort((a, b) => a - b);
      return { servicio, solicitudes: ts.length, errores: ts.filter((t) => t.estado >= 500).length, latenciaPromedio: Math.round(dur.reduce((s, x) => s + x, 0) / dur.length), p95: dur[Math.floor(dur.length * 0.95)] ?? 0 };
    }).sort((a, b) => b.solicitudes - a.solicitudes);
    // Serie por minuto de los últimos 15 minutos
    const ahora = Date.now();
    const serie = Array.from({ length: 15 }, (_, i) => {
      const desde = ahora - (15 - i) * 60_000;
      const del = trazas.filter((t) => t.fecha.getTime() >= desde && t.fecha.getTime() < desde + 60_000);
      return { minuto: new Date(desde).toISOString().slice(11, 16), solicitudes: del.length, errores: del.filter((t) => t.estado >= 400).length };
    });
    return { componentes, trazas: trazas.slice(0, 100), metricas, serie, dr };
  }
}

export type AccionComponente = "ESCALAR" | "SIMULAR_FALLA" | "DEGRADAR" | "RECUPERAR";

export class OperarComponente extends CasoDeUsoBase {
  async ejecutar(e: { id: string; accion: AccionComponente; replicas?: number }, actor: Actor): Promise<ComponenteCloud> {
    return this.auditado(actor, `UC-016 ${e.accion}`, "ComponenteCloud", async () => {
      let c: ComponenteCloud;
      switch (e.accion) {
        case "ESCALAR": c = await this.d.plataforma.escalar(e.id, Number(e.replicas)); break;
        case "SIMULAR_FALLA": c = await this.d.plataforma.cambiarEstado(e.id, "CAIDO"); break;
        case "DEGRADAR": c = await this.d.plataforma.cambiarEstado(e.id, "DEGRADADO"); break;
        case "RECUPERAR": c = await this.d.plataforma.cambiarEstado(e.id, "OPERATIVO"); break;
        default: throw new ErrorDominio("Acción inválida", "DATO_INVALIDO");
      }
      if (e.accion === "SIMULAR_FALLA") {
        // Integración transversal: una caída de infraestructura es un evento de riesgo operacional.
        const inc = IncidenteOperacional.registrar({
          categoria: "FALLA_TECNOLOGICA", descripcion: `Caída del componente ${c.nombre} (${c.capa})`, probabilidad: 3, impacto: c.capa === "Aplicaciones" ? 4 : 3,
          perdidaEstimada: 0, fecha: this.ahora(), reportadoPor: `monitoreo-automatico (${actor.usuario})`, planTratamiento: "Failover automático y escalamiento a guardia TI",
        });
        await this.d.riesgos.guardarIncidente(inc);
        await this.publicar("incidente.registrado", BANCO, actor, { incidenteId: inc.id, categoria: inc.categoria, nivel: inc.nivel, componente: c.id });
      }
      return { resultado: c, entidadId: c.id, detalle: `${c.nombre}: ${c.estado}, ${c.replicas} réplica(s)` };
    }, e.id);
  }
}

/** UC-017 Gestionar respaldo y recuperación. */
export class GestionarRespaldo extends CasoDeUsoBase {
  async listar() {
    const [respaldos, dr] = await Promise.all([this.d.plataforma.listarRespaldos(), this.d.plataforma.estadoDR()]);
    return { respaldos, dr };
  }

  async crear(actor: Actor): Promise<Respaldo> {
    return this.auditado(actor, "UC-017 CrearRespaldo", "Respaldo", async () => {
      const r = await this.d.plataforma.crearRespaldo("MANUAL", actor.usuario);
      return { resultado: r, entidadId: r.id, detalle: `Snapshot de ${Object.values(r.resumen).reduce((s, n) => s + n, 0)} registros` };
    });
  }

  /** Restaura el estado del negocio. El log de auditoría NO se restaura: la trazabilidad es inmutable. */
  async restaurar(id: string, actor: Actor): Promise<Respaldo> {
    return this.auditado(actor, "UC-017 RestaurarRespaldo", "Respaldo", async () => {
      const previo = await this.d.plataforma.crearRespaldo("PRE_RESTAURACION", actor.usuario);
      const r = await this.d.plataforma.restaurarRespaldo(id);
      return { resultado: r, entidadId: id, detalle: `Restaurado a ${r.fecha.toISOString()} (respaldo previo ${previo.id})` };
    }, id);
  }

  async conmutar(actor: Actor) {
    return this.auditado(actor, "UC-017 ConmutarRegion (DR)", "Plataforma", async () => {
      const dr = await this.d.plataforma.conmutarRegion();
      return { resultado: dr, entidadId: "DR", detalle: `Región activa: ${dr.regionActiva}` };
    });
  }
}

/** UC-020 Administrar canales digitales: habilitar/deshabilitar y límites por canal. */
export class AdministrarCanales extends CasoDeUsoBase {
  async listar(): Promise<(ConfiguracionCanal & { operacionesHoy: number; montoHoy: number })[]> {
    const canales = await this.d.canales.listar();
    const hoy = this.ahora().toISOString().slice(0, 10);
    const txs = (await this.d.core.listarTransacciones()).filter((t) => t.fecha.toISOString().slice(0, 10) === hoy);
    return canales.map((c) => {
      const del = txs.filter((t) => t.canal === c.canal);
      return { ...c, operacionesHoy: del.length, montoHoy: del.reduce((s, t) => s + t.monto, 0) };
    });
  }

  async actualizar(e: { canal: Canal; habilitado?: boolean; limitePorTransaccion?: number; limiteDiario?: number; mensajeMantenimiento?: string }, actor: Actor): Promise<ConfiguracionCanal> {
    return this.auditado(actor, "UC-020 ActualizarCanal", "Canal", async () => {
      const c = await this.d.canales.obtener(e.canal);
      if (!c) throw new ErrorAplicacion("Canal no existe", "NO_ENCONTRADO");
      if (e.canal === "SISTEMA" && e.habilitado === false) throw new ErrorDominio("El canal de procesos batch no puede deshabilitarse", "POLITICA");
      const nuevo: ConfiguracionCanal = {
        ...c,
        habilitado: e.habilitado ?? c.habilitado,
        limitePorTransaccion: e.limitePorTransaccion ?? c.limitePorTransaccion,
        limiteDiario: e.limiteDiario ?? c.limiteDiario,
        mensajeMantenimiento: e.mensajeMantenimiento ?? c.mensajeMantenimiento,
      };
      if (nuevo.limitePorTransaccion <= 0 || nuevo.limiteDiario < nuevo.limitePorTransaccion) throw new ErrorDominio("El límite diario debe ser ≥ al límite por transacción y ambos positivos", "DATO_INVALIDO");
      await this.d.canales.guardar(nuevo);
      return { resultado: nuevo, entidadId: e.canal, detalle: `${nuevo.nombre}: ${nuevo.habilitado ? "habilitado" : "DESHABILITADO"}, límite ${nuevo.limitePorTransaccion.toLocaleString("es-CO")}/tx, ${nuevo.limiteDiario.toLocaleString("es-CO")}/día` };
    }, e.canal);
  }
}

/** UC-019: verificación de integridad del log de auditoría (hash encadenado) y prueba del control. */
export class VerificarIntegridadAuditoria extends CasoDeUsoBase {
  async verificar(actor: Actor) {
    const r = await this.d.auditoria.verificarIntegridad();
    // La verificación también deja traza (se registra después de verificar).
    return this.auditado(actor, "UC-019 VerificarIntegridad", "Auditoria", async () => ({
      resultado: r, entidadId: "CADENA", detalle: r.integra ? `Cadena íntegra: ${r.verificados} registros verificados` : `CADENA ROTA en ${r.primerRegistroAlterado}`,
    }));
  }

  async probarManipulacion(id: string, revertir: boolean, actor: Actor) {
    return this.auditado(actor, revertir ? "UC-019 RevertirPruebaManipulacion" : "UC-019 PruebaManipulacion", "Auditoria", async () => {
      const ok = await this.d.auditoria.pruebaDeManipulacion(id, revertir);
      if (!ok) throw new ErrorAplicacion("Registro no encontrado o sin prueba activa", "NO_ENCONTRADO");
      return { resultado: { ok }, entidadId: id, detalle: revertir ? "Contenido original restaurado" : "Contenido alterado para probar el control" };
    }, id);
  }
}
