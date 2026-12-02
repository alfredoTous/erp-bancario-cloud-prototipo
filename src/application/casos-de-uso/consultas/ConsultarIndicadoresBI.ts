import { CIUDADES, Ciudad } from "@/domain/comunes";
import { EstadoCredito } from "@/domain/Credito";
import { CasoDeUsoBase } from "../../comunes/CasoDeUsoBase";

export interface IndicadoresBI {
  carteraTotal: number;
  captacionTotal: number;
  creditosPorEstado: Record<EstadoCredito, number>;
  operacionesPorCiudad: Record<Ciudad, number>;
  operacionesPorTopico: Record<string, number>;
  desembolsosPorTipo: Record<string, number>;
  alertasAML: number;
  totalEventos: number;
  serieDiaria: { dia: string; operaciones: number; desembolsos: number; captacion: number }[];
}

/** KPIs calculados únicamente a partir de los eventos crudos del Data Lake (no consulta el Core). */
export class ConsultarIndicadoresBI extends CasoDeUsoBase {
  async ejecutar(): Promise<IndicadoresBI> {
    const eventos = [...(await this.d.dataLake.listarEventos())].sort((a, b) => a.fecha.localeCompare(b.fecha));
    const estadoCredito = new Map<string, EstadoCredito>();
    const porCiudad = Object.fromEntries(CIUDADES.map((c) => [c, 0])) as Record<Ciudad, number>;
    const porTopico: Record<string, number> = {};
    const desembolsosPorTipo: Record<string, number> = {};
    const serie = new Map<string, { dia: string; operaciones: number; desembolsos: number; captacion: number }>();
    let cartera = 0;
    let captacion = 0;
    let alertas = 0;

    for (const e of eventos) {
      const d = e.datos;
      if (e.clienteId !== "BANCO") porCiudad[e.ciudad] = (porCiudad[e.ciudad] ?? 0) + 1;
      porTopico[e.topico] = (porTopico[e.topico] ?? 0) + 1;
      cartera += Number(d.deltaCartera ?? 0);
      captacion += Number(d.deltaCaptacion ?? 0);
      const dia = e.fecha.slice(0, 10);
      const s = serie.get(dia) ?? { dia, operaciones: 0, desembolsos: 0, captacion: 0 };
      s.operaciones += 1;
      s.captacion += Number(d.deltaCaptacion ?? 0);
      const creditoId = typeof d.creditoId === "string" ? d.creditoId : undefined;
      switch (e.topico) {
        case "credito.solicitado": if (creditoId) estadoCredito.set(creditoId, "SOLICITADO"); break;
        case "credito.aprobado": if (creditoId) estadoCredito.set(creditoId, "APROBADO"); break;
        case "credito.rechazado": if (creditoId) estadoCredito.set(creditoId, "RECHAZADO"); break;
        case "credito.desembolsado":
          if (creditoId) estadoCredito.set(creditoId, "DESEMBOLSADO");
          desembolsosPorTipo[String(d.tipo)] = (desembolsosPorTipo[String(d.tipo)] ?? 0) + Number(d.monto);
          s.desembolsos += Number(d.monto);
          break;
        case "pago.registrado": if (creditoId && d.creditoCancelado === true) estadoCredito.set(creditoId, "CANCELADO"); break;
        case "alerta.aml": alertas += 1; break;
      }
      serie.set(dia, s);
    }
    const creditosPorEstado: Record<EstadoCredito, number> = { SOLICITADO: 0, APROBADO: 0, RECHAZADO: 0, DESEMBOLSADO: 0, CANCELADO: 0 };
    for (const est of estadoCredito.values()) creditosPorEstado[est] += 1;
    return {
      carteraTotal: cartera, captacionTotal: captacion, creditosPorEstado, operacionesPorCiudad: porCiudad, operacionesPorTopico: porTopico,
      desembolsosPorTipo, alertasAML: alertas, totalEventos: eventos.length, serieDiaria: [...serie.values()].slice(-30),
    };
  }
}
