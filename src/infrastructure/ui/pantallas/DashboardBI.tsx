"use client";
import Link from "next/link";
import { BrainCircuit, HandCoins, Landmark, PiggyBank, Siren } from "lucide-react";
import type { IndicadoresVM } from "@/adapters/presenters/ReportesPresenter";
import { Cargando, Encabezado, EnVivo, Kpi, Seccion, UC } from "../components/comunes";
import { BarrasH, Columnas, Dona, Linea, Sparkline } from "../components/graficos";
import { Button } from "../components/ui/button";
import { useDatos } from "../hooks/useDatos";
import { copCompacto } from "../lib/api";

const NOMBRE_ESTADO: Record<string, string> = { SOLICITADO: "En estudio", APROBADO: "Aprobados", DESEMBOLSADO: "Vigentes", RECHAZADO: "Rechazados", CANCELADO: "Pagados" };

/** Dashboard BI: todos los KPIs se calculan a partir de los eventos crudos del Data Lake. */
export function DashboardBI() {
  const { data, error, actualizado, cargando } = useDatos<IndicadoresVM>("/api/bi", { intervaloMs: 10000 });
  if (!data) return <Cargando error={error} />;
  const serie = data.serieDiaria;
  const captacionAcum = serie.reduce<number[]>((a, d) => [...a, (a.at(-1) ?? 0) + d.captacion], []);
  return (
    <div>
      <Encabezado
        titulo="BI · Indicadores ejecutivos"
        descripcion={`Calculados desde ${data.totalEventos.toLocaleString("es-CO")} eventos del Data Lake (zona raw), sin consultar el Core Banking`}
        acciones={<div className="flex items-center gap-2"><UC id="UC-018" /><EnVivo actualizado={actualizado} cargando={cargando} /><Link href="/datos"><Button variant="outline" size="sm"><BrainCircuit /> Modelos</Button></Link></div>}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Cartera total" valor={<span className="text-xl">{data.carteraTotalTexto}</span>} icono={<Landmark />} detalle="Desembolsos − abonos a capital">
          <Sparkline valores={serie.map((d) => d.desembolsos)} />
        </Kpi>
        <Kpi titulo="Captación" valor={<span className="text-xl">{data.captacionTotalTexto}</span>} icono={<PiggyBank />} detalle="Depósitos vista + CDT">
          <Sparkline valores={captacionAcum} color="var(--chart-2)" />
        </Kpi>
        <Kpi titulo="Créditos vigentes" valor={data.creditosPorEstado.DESEMBOLSADO} icono={<HandCoins />} detalle={`${data.creditosPorEstado.SOLICITADO} en estudio · ${data.creditosPorEstado.CANCELADO} pagados`} />
        <Kpi titulo="Alertas AML" valor={data.alertasAML} icono={<Siren />} tono={data.alertasAML ? "alerta" : "ok"}>
          <Sparkline valores={serie.map((d) => d.operaciones)} color="var(--chart-5)" />
        </Kpi>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Seccion titulo="Operaciones diarias" className="lg:col-span-2">
          <Linea historico={serie.map((d) => ({ etiqueta: d.dia.slice(5), valor: d.operaciones }))} />
        </Seccion>
        <Seccion titulo="Créditos por estado">
          <Dona titulo="Créditos" datos={Object.entries(data.creditosPorEstado).filter(([, v]) => v > 0).map(([k, valor]) => ({ etiqueta: NOMBRE_ESTADO[k] ?? k, valor }))} />
        </Seccion>
        <Seccion titulo="Operaciones por ciudad">
          <BarrasH datos={Object.entries(data.operacionesPorCiudad).sort((a, b) => b[1] - a[1]).map(([etiqueta, valor]) => ({ etiqueta, valor }))} />
        </Seccion>
        <Seccion titulo="Desembolsos por modalidad">
          <Dona titulo="Desembolsado" formato={copCompacto} datos={data.desembolsosPorTipo.map((d) => ({ etiqueta: d.tipo, valor: d.monto }))} />
        </Seccion>
        <Seccion titulo="Captación neta diaria">
          <Columnas formato={copCompacto} datos={serie.map((d) => ({ etiqueta: d.dia.slice(5), valor: Math.max(0, d.captacion), color: "var(--chart-2)" }))} alto={130} />
        </Seccion>
        <Seccion titulo="Eventos por tópico" className="lg:col-span-2">
          <BarrasH datos={Object.entries(data.operacionesPorTopico).sort((a, b) => b[1] - a[1]).map(([etiqueta, valor]) => ({ etiqueta, valor }))} />
        </Seccion>
      </div>
    </div>
  );
}
