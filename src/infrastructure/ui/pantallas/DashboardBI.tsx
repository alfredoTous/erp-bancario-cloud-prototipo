"use client";
import type { IndicadoresVM } from "@/adapters/presenters/ReportesPresenter";
import { Cargando, Encabezado, Kpi, Seccion } from "../components/comunes";
import { useDatos } from "../hooks/useDatos";

const cop = (n: number) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0, notation: "compact" }).format(n);

function Barras({ datos, formato = (n: number) => String(n) }: { datos: { etiqueta: string; valor: number }[]; formato?: (n: number) => string }) {
  const max = Math.max(1, ...datos.map((d) => d.valor));
  return (
    <ul className="flex flex-col gap-2">
      {datos.map((d) => (
        <li key={d.etiqueta} className="grid grid-cols-[8rem_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate text-muted-foreground">{d.etiqueta}</span>
          <span className="h-3 rounded-full bg-muted"><span className="block h-3 rounded-full bg-primary" style={{ width: `${(d.valor / max) * 100}%` }} /></span>
          <span className="tabular-nums">{formato(d.valor)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Dashboard BI: todos los KPIs se calculan a partir de los eventos crudos del Data Lake. */
export function DashboardBI() {
  const { data, error } = useDatos<IndicadoresVM>("/api/bi");
  if (!data) return <Cargando error={error} />;
  const maxDia = Math.max(1, ...data.serieDiaria.map((d) => d.operaciones));
  return (
    <div>
      <Encabezado titulo="BI · Indicadores" descripcion={`Calculados desde ${data.totalEventos} eventos del Data Lake (zona raw), sin consultar el Core Banking`} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Cartera total" valor={<span className="text-xl">{data.carteraTotalTexto}</span>} detalle="Desembolsos − abonos a capital" />
        <Kpi titulo="Captación" valor={<span className="text-xl">{data.captacionTotalTexto}</span>} detalle="Depósitos vista + CDT" />
        <Kpi titulo="Créditos activos" valor={data.creditosPorEstado.DESEMBOLSADO} detalle={`${data.creditosPorEstado.SOLICITADO} en estudio`} />
        <Kpi titulo="Alertas AML" valor={data.alertasAML} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Seccion titulo="Créditos por estado">
          <Barras datos={Object.entries(data.creditosPorEstado).map(([etiqueta, valor]) => ({ etiqueta: etiqueta.charAt(0) + etiqueta.slice(1).toLowerCase(), valor }))} />
        </Seccion>
        <Seccion titulo="Operaciones por ciudad">
          <Barras datos={Object.entries(data.operacionesPorCiudad).map(([etiqueta, valor]) => ({ etiqueta, valor }))} />
        </Seccion>
        <Seccion titulo="Desembolsos por tipo de crédito">
          <Barras datos={data.desembolsosPorTipo.map((d) => ({ etiqueta: d.tipo, valor: d.monto }))} formato={cop} />
        </Seccion>
        <Seccion titulo="Eventos por tópico">
          <Barras datos={Object.entries(data.operacionesPorTopico).sort((a, b) => b[1] - a[1]).map(([etiqueta, valor]) => ({ etiqueta, valor }))} />
        </Seccion>
        <Seccion titulo="Operaciones diarias (últimos 30 días con actividad)" className="lg:col-span-2">
          <div className="flex h-40 items-end gap-1 overflow-x-auto">
            {data.serieDiaria.map((d) => (
              <div key={d.dia} className="flex min-w-6 flex-1 flex-col items-center gap-1" title={`${d.dia}: ${d.operaciones} operaciones`}>
                <span className="text-[10px] tabular-nums text-muted-foreground">{d.operaciones}</span>
                <span className="w-full rounded-t bg-primary/80" style={{ height: `${(d.operaciones / maxDia) * 110}px` }} />
                <span className="text-[10px] text-muted-foreground">{d.dia.slice(5)}</span>
              </div>
            ))}
          </div>
        </Seccion>
      </div>
    </div>
  );
}
