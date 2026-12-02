import type { IRiesgos } from "@/application/puertos";
import { AlertaAML, EstadoAlerta } from "@/domain/AlertaAML";
import { Cliente } from "@/domain/Cliente";
import { ErrorDominio } from "@/domain/comunes";
import { calcularScoreCrediticio, evaluarTransaccionAML } from "@/domain/ReglasRiesgo";
import { Transaccion } from "@/domain/Transaccion";
import { IncidenteOperacional } from "@/domain/IncidenteOperacional";

/** Gateway simulado del motor de Riesgos/AML: aplica las reglas del dominio y conserva las alertas. */
export class RiesgosAmlGateway implements IRiesgos {
  private alertas: AlertaAML[] = [];
  private incidentes = new Map<string, IncidenteOperacional>();

  async evaluarCredito(cliente: Cliente, monto: number, plazoMeses: number, tasaEA: number) {
    return calcularScoreCrediticio({ ingresosMensuales: cliente.ingresosMensuales, monto, plazoMeses, tasaEA, nivelRiesgoKYC: cliente.kyc.nivelRiesgo });
  }

  async evaluarTransaccion(tx: Transaccion, historial: Transaccion[]) {
    const nuevas = evaluarTransaccionAML(tx, historial);
    this.alertas.push(...nuevas);
    return nuevas;
  }

  async listarAlertas() {
    return [...this.alertas];
  }

  async gestionarAlerta(id: string, estado: EstadoAlerta, usuario: string) {
    const alerta = this.alertas.find((a) => a.id === id);
    if (!alerta) throw new ErrorDominio(`Alerta ${id} no existe`, "NO_ENCONTRADO");
    alerta.gestionar(estado, usuario);
    return alerta;
  }

  async guardarIncidente(i: IncidenteOperacional) {
    this.incidentes.set(i.id, i);
  }

  async obtenerIncidente(id: string) {
    return this.incidentes.get(id) ?? null;
  }

  async listarIncidentes() {
    return [...this.incidentes.values()];
  }
}
