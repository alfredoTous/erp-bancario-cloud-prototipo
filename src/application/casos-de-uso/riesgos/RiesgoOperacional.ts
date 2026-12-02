import { CategoriaRiesgoOperacional, EstadoIncidente, IncidenteOperacional } from "@/domain/IncidenteOperacional";
import { Actor } from "@/domain/Usuario";
import { CasoDeUsoBase, ErrorAplicacion } from "../../comunes/CasoDeUsoBase";
import { BANCO } from "../finanzas/GestionFinanciera";

/** UC-013 Administrar riesgos — riesgo operacional (SARO): registrar eventos de pérdida. */
export class RegistrarIncidente extends CasoDeUsoBase {
  async ejecutar(e: { categoria: CategoriaRiesgoOperacional; descripcion: string; probabilidad: number; impacto: number; perdidaEstimada: number; planTratamiento?: string }, actor: Actor): Promise<IncidenteOperacional> {
    return this.auditado(actor, "UC-013 RegistrarIncidenteOperacional", "Incidente", async () => {
      const inc = IncidenteOperacional.registrar({ ...e, fecha: this.ahora(), reportadoPor: actor.usuario });
      await this.d.riesgos.guardarIncidente(inc);
      await this.publicar("incidente.registrado", BANCO, actor, { incidenteId: inc.id, categoria: inc.categoria, nivel: inc.nivel, perdida: inc.perdidaEstimada });
      return { resultado: inc, entidadId: inc.id, detalle: `${inc.categoria} nivel ${inc.nivel}: ${inc.descripcion}` };
    });
  }
}

export class ActualizarIncidente extends CasoDeUsoBase {
  async ejecutar(e: { id: string; estado: EstadoIncidente; planTratamiento?: string }, actor: Actor): Promise<IncidenteOperacional> {
    return this.auditado(actor, "UC-013 ActualizarIncidente", "Incidente", async () => {
      const inc = await this.d.riesgos.obtenerIncidente(e.id);
      if (!inc) throw new ErrorAplicacion("Incidente no existe", "NO_ENCONTRADO");
      inc.cambiarEstado(e.estado, e.planTratamiento);
      await this.d.riesgos.guardarIncidente(inc);
      return { resultado: inc, entidadId: inc.id, detalle: `Estado ${e.estado}` };
    }, e.id);
  }
}

export class ListarIncidentes extends CasoDeUsoBase {
  async ejecutar(): Promise<IncidenteOperacional[]> {
    return [...(await this.d.riesgos.listarIncidentes())].sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
  }
}
