"use client";
import { useState } from "react";
import { ArrowRight, BrainCircuit, CheckCircle2, Database, XCircle } from "lucide-react";
import { Cargando, Encabezado, Estado, Kpi, Seccion, UC } from "../components/comunes";
import { BarrasH, Linea } from "../components/graficos";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { useDatos } from "../hooks/useDatos";
import { copCompacto } from "../lib/api";

interface LakeVM {
  zonas: { zona: string; descripcion: string; ubicacion: string; datasets: number; registros: number }[];
  porTopico: { topico: string; eventos: number; ultimo: string | null; bytes: number }[];
  linaje: { origen: string; via: string; destino: string }[];
  calidad: { regla: string; dominio: string; evaluados: number; incumplen: number; aprobada: boolean }[];
  muestra: { id: string; topico: string; fecha: string; clienteId: string; ciudad: string; usuario: string; datos: Record<string, unknown> }[];
}
interface ModelosVM {
  perdidaEsperadaTexto: string;
  scoring: { creditoId: string; tipo: string; estado: string; cliente: string; ciudad: string; pd: number; pdTexto: string; segmento: string; perdidaEsperadaTexto: string; contribuciones: { factor: string; valor: number }[] }[];
  pronosticoOperaciones: { historico: { dia: string; valor: number }[]; pronostico: number[]; r2: number; pendiente: number };
  pronosticoCaptacion: { historico: { dia: string; valor: number }[]; pronostico: number[]; r2: number; pendiente: number };
}

const diaMas = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(5, 10);
};

/** UC-018 Gestionar Data Lake y BI: catálogo, linaje, calidad y modelos predictivos. */
export function DataLake() {
  const { data, error } = useDatos<LakeVM>("/api/datalake", { intervaloMs: 15000 });
  const { data: modelos } = useDatos<ModelosVM>("/api/datalake/modelos");
  const [sel, setSel] = useState<string | null>(null);
  if (!data) return <Cargando error={error} />;
  const aprobadas = data.calidad.filter((c) => c.aprobada).length;
  const credito = modelos?.scoring.find((s) => s.creditoId === sel) ?? modelos?.scoring[0];
  return (
    <div>
      <Encabezado titulo="Data Lake y modelos predictivos" descripcion="Gobierno de datos: zonas bronce/plata/oro, linaje, calidad y analítica predictiva" acciones={<UC id="UC-018" />} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {data.zonas.map((z) => <Kpi key={z.zona} titulo={z.zona} valor={z.registros.toLocaleString("es-CO")} icono={<Database />} detalle={`${z.datasets} datasets`} />)}
        <Kpi titulo="Calidad de datos" valor={`${aprobadas}/${data.calidad.length}`} tono={aprobadas === data.calidad.length ? "ok" : "alerta"} detalle="Reglas aprobadas" />
      </div>
      <Tabs defaultValue="modelos">
        <TabsList className="flex h-auto flex-wrap">
          <TabsTrigger value="modelos">Modelos predictivos</TabsTrigger>
          <TabsTrigger value="catalogo">Catálogo y linaje</TabsTrigger>
          <TabsTrigger value="calidad">Calidad de datos</TabsTrigger>
          <TabsTrigger value="raw">Zona raw (eventos)</TabsTrigger>
        </TabsList>
        <TabsContent value="modelos" className="flex flex-col gap-6 pt-4">
          {!modelos ? <Cargando /> : (
            <>
              <div className="grid gap-6 lg:grid-cols-2">
                <Seccion titulo="Pronóstico de operaciones diarias" descripcion={`Regresión lineal · R² ${modelos.pronosticoOperaciones.r2.toFixed(2)} · tendencia ${modelos.pronosticoOperaciones.pendiente >= 0 ? "+" : ""}${modelos.pronosticoOperaciones.pendiente.toFixed(2)}/día`}>
                  <Linea historico={modelos.pronosticoOperaciones.historico.map((h) => ({ etiqueta: h.dia.slice(5), valor: h.valor }))} pronostico={modelos.pronosticoOperaciones.pronostico.map((v, i) => ({ etiqueta: diaMas(modelos.pronosticoOperaciones.historico.at(-1)?.dia ?? "2026-01-01", i + 1), valor: v }))} />
                </Seccion>
                <Seccion titulo="Pronóstico de captación acumulada" descripcion={`R² ${modelos.pronosticoCaptacion.r2.toFixed(2)} · 7 días`}>
                  <Linea color="var(--chart-2)" formato={copCompacto} historico={modelos.pronosticoCaptacion.historico.map((h) => ({ etiqueta: h.dia.slice(5), valor: h.valor }))} pronostico={modelos.pronosticoCaptacion.pronostico.map((v, i) => ({ etiqueta: diaMas(modelos.pronosticoCaptacion.historico.at(-1)?.dia ?? "2026-01-01", i + 1), valor: v }))} />
                </Seccion>
              </div>
              <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
                <Seccion titulo="Probabilidad de incumplimiento (PD) por crédito" descripcion={`Regresión logística explicable · pérdida esperada total ${modelos.perdidaEsperadaTexto}`}>
                  <div className="max-h-[28rem] overflow-auto">
                    <Table>
                      <TableHeader><TableRow><TableHead>Crédito</TableHead><TableHead className="w-44">PD</TableHead><TableHead>Segmento</TableHead><TableHead className="text-right">Pérdida esperada</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {modelos.scoring.map((s) => (
                          <TableRow key={s.creditoId} onClick={() => setSel(s.creditoId)} className={`cursor-pointer ${credito?.creditoId === s.creditoId ? "bg-muted" : ""}`}>
                            <TableCell><div className="font-medium">{s.cliente}</div><div className="text-xs text-muted-foreground">{s.creditoId} · {s.tipo} · {s.estado.toLowerCase()}</div></TableCell>
                            <TableCell><div className="flex items-center gap-2"><div className="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${s.pd * 100}%`, background: s.pd > 0.3 ? "var(--chart-5)" : s.pd > 0.1 ? "var(--chart-3)" : "var(--chart-2)" }} /></div><span className="w-12 text-right text-xs tabular-nums">{s.pdTexto}</span></div></TableCell>
                            <TableCell><Estado valor={s.segmento} /></TableCell>
                            <TableCell className="text-right tabular-nums">{s.perdidaEsperadaTexto}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </Seccion>
                {credito && (
                  <Seccion titulo={`¿Por qué ${credito.pdTexto}?`} descripcion={`${credito.cliente} · ${credito.creditoId}`} accion={<BrainCircuit className="size-5 text-muted-foreground" />}>
                    <p className="mb-3 text-sm text-muted-foreground">Contribución de cada variable al logit (positivo aumenta el riesgo):</p>
                    <BarrasH formato={(n) => (n > 0 ? `+${n.toFixed(2)}` : n.toFixed(2))} datos={credito.contribuciones.map((c) => ({ etiqueta: c.factor, valor: c.valor, color: c.valor > 0 ? "var(--chart-5)" : "var(--chart-2)" }))} />
                    <p className="mt-3 text-xs text-muted-foreground">PD = 1 / (1 + e^−(−3,2 + Σ contribuciones)). Modelo de coeficientes fijos para el prototipo; en producción se entrenaría sobre el Data Warehouse.</p>
                  </Seccion>
                )}
              </div>
            </>
          )}
        </TabsContent>
        <TabsContent value="catalogo" className="flex flex-col gap-6 pt-4">
          <div className="grid gap-3 md:grid-cols-3">
            {data.zonas.map((z) => (
              <div key={z.zona} className="rounded-xl border bg-card p-4">
                <p className="font-medium">{z.zona}</p>
                <p className="text-sm text-muted-foreground">{z.descripcion}</p>
                <p className="mt-2 font-mono text-xs text-muted-foreground">{z.ubicacion}</p>
              </div>
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Seccion titulo="Datasets raw por tópico"><BarrasH datos={data.porTopico.sort((a, b) => b.eventos - a.eventos).map((t) => ({ etiqueta: t.topico, valor: t.eventos, detalle: `${(t.bytes / 1024).toFixed(1)} KB` }))} /></Seccion>
            <Seccion titulo="Linaje de datos">
              <ul className="flex flex-col gap-3 text-sm">
                {data.linaje.map((l) => (
                  <li key={l.origen} className="flex flex-wrap items-center gap-2 rounded-lg border p-2">
                    <span className="rounded-md bg-primary/10 px-2 py-0.5 font-medium text-primary">{l.origen}</span><ArrowRight className="size-4 text-muted-foreground" />
                    <span className="font-mono text-xs text-muted-foreground">{l.via}</span><ArrowRight className="size-4 text-muted-foreground" />
                    <span className="rounded-md bg-muted px-2 py-0.5 text-xs">{l.destino}</span>
                  </li>
                ))}
              </ul>
            </Seccion>
          </div>
        </TabsContent>
        <TabsContent value="calidad" className="pt-4">
          <Seccion titulo="Reglas de calidad de datos">
            <Table>
              <TableHeader><TableRow><TableHead /><TableHead>Regla</TableHead><TableHead>Dominio</TableHead><TableHead className="text-right">Evaluados</TableHead><TableHead className="text-right">Incumplen</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.calidad.map((c) => (
                  <TableRow key={c.regla}>
                    <TableCell>{c.aprobada ? <CheckCircle2 className="size-4 text-emerald-600" /> : <XCircle className="size-4 text-amber-600" />}</TableCell>
                    <TableCell className="font-medium">{c.regla}</TableCell>
                    <TableCell className="font-mono text-xs">{c.dominio}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.evaluados}</TableCell>
                    <TableCell className={`text-right tabular-nums ${c.incumplen ? "text-amber-600" : ""}`}>{c.incumplen}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Seccion>
        </TabsContent>
        <TabsContent value="raw" className="pt-4">
          <Seccion titulo="Últimos eventos crudos (JSON)" descripcion="Así llegan del bus al Data Lake (DataLakePublisher)">
            <div className="flex max-h-[34rem] flex-col gap-2 overflow-auto">
              {data.muestra.map((e) => (
                <pre key={e.id} className="overflow-x-auto rounded-lg bg-muted p-3 text-[11px] leading-relaxed">{JSON.stringify(e, null, 2)}</pre>
              ))}
            </div>
          </Seccion>
        </TabsContent>
      </Tabs>
    </div>
  );
}
