"use client";
import { useState } from "react";
import { Activity, Boxes, Cpu, Minus, Plus, Power, RotateCcw, TriangleAlert, Zap } from "lucide-react";
import type { ComponenteCloud } from "@/application/puertos";
import { Cargando, Encabezado, EnVivo, Estado, Kpi, Mensaje, Seccion, UC } from "../components/comunes";
import { Columnas, Medidor } from "../components/graficos";
import { Button } from "../components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { useAccion, useDatos } from "../hooks/useDatos";
import { api } from "../lib/api";
import { cn } from "../lib/utils";

interface InfraVM {
  componentes: ComponenteCloud[];
  trazas: { traceId: string; fecha: string; metodo: string; ruta: string; servicio: string; estado: number; duracionMs: number; usuario: string }[];
  metricas: { servicio: string; solicitudes: number; errores: number; latenciaPromedio: number; p95: number }[];
  serie: { minuto: string; solicitudes: number; errores: number }[];
  dr: { regionActiva: string; replicacion: string; rpoMinutos: number; rtoMinutos: number };
}

const CAPAS = ["Cloud Network", "Seguridad perimetral", "Balanceo", "Aplicaciones", "Servidores", "Bases de datos", "Integración", "Data Lake", "BI", "Canales", "Observabilidad", "Respaldo"];

/** UC-016 Administrar infraestructura Cloud. */
export function Infraestructura() {
  const { data, error, actualizado, cargando } = useDatos<InfraVM>("/api/infraestructura", { intervaloMs: 4000 });
  const { mensaje, enviando, ejecutar } = useAccion();
  const [capa, setCapa] = useState("Aplicaciones");
  if (!data) return <Cargando error={error} />;
  const caidos = data.componentes.filter((c) => c.estado === "CAIDO").length;
  const degradados = data.componentes.filter((c) => c.estado === "DEGRADADO").length;
  const pods = data.componentes.filter((c) => c.capa === "Aplicaciones").reduce((s, c) => s + c.replicas, 0);
  const operar = (c: ComponenteCloud, accion: string, replicas?: number) =>
    ejecutar(() => api<ComponenteCloud>(`/api/infraestructura/${c.id}`, { body: { accion, replicas } }), (r) => `${r.nombre}: ${r.estado} · ${r.replicas} réplica(s)${accion === "SIMULAR_FALLA" ? " — incidente registrado en Riesgos" : ""}`);
  const total = data.serie.reduce((s, x) => s + x.solicitudes, 0);
  const errores = data.trazas.filter((t) => t.estado >= 400).length;

  return (
    <div>
      <Encabezado titulo="Infraestructura cloud" descripcion={`Arquitectura cloud native · región activa ${data.dr.regionActiva}`} acciones={<div className="flex items-center gap-2"><UC id="UC-016" /><EnVivo actualizado={actualizado} cargando={cargando} /></div>} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Componentes" valor={data.componentes.length} icono={<Boxes />} detalle={`${CAPAS.length} capas`} />
        <Kpi titulo="Pods de microservicios" valor={pods} icono={<Cpu />} detalle="Kubernetes (EKS)" />
        <Kpi titulo="Solicitudes (15 min)" valor={total} icono={<Activity />} detalle={`${errores} con error en la muestra`} />
        <Kpi titulo="Salud" valor={caidos ? `${caidos} caído(s)` : degradados ? `${degradados} degradado(s)` : "Operativo"} icono={<TriangleAlert />} tono={caidos ? "peligro" : degradados ? "alerta" : "ok"} />
      </div>
      <Mensaje mensaje={mensaje} />
      <Tabs defaultValue="componentes" className="mt-4">
        <TabsList>
          <TabsTrigger value="componentes">Componentes por capa</TabsTrigger>
          <TabsTrigger value="observabilidad">Observabilidad</TabsTrigger>
        </TabsList>
        <TabsContent value="componentes" className="pt-4">
          <div className="mb-4 flex flex-wrap gap-1">
            {CAPAS.map((c) => {
              const delCapa = data.componentes.filter((x) => x.capa === c);
              const mal = delCapa.some((x) => x.estado !== "OPERATIVO");
              return <Button key={c} size="sm" variant={capa === c ? "default" : "outline"} onClick={() => setCapa(c)}>{mal && <span className="size-2 rounded-full bg-red-500" />}{c} ({delCapa.length})</Button>;
            })}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.componentes.filter((c) => c.capa === capa).map((c) => (
              <div key={c.id} className={cn("flex flex-col gap-3 rounded-xl border bg-card p-4", c.estado === "CAIDO" && "border-red-400 bg-red-50/50 dark:bg-red-950/30", c.estado === "DEGRADADO" && "border-amber-400")}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium">{c.nombre}</p>
                    <p className="text-xs text-muted-foreground">{c.tipo}</p>
                  </div>
                  <Estado valor={c.estado} />
                </div>
                <p className="text-xs text-muted-foreground">{c.descripcion}</p>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div><span className="text-muted-foreground">CPU {c.cpu}%</span><Medidor valor={c.cpu} max={100} umbral={80} /></div>
                  <div><span className="text-muted-foreground">Memoria {c.memoria}%</span><Medidor valor={c.memoria} max={100} umbral={85} /></div>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span>Latencia <strong className="tabular-nums">{c.latenciaMs} ms</strong></span>
                  <span className="flex items-center gap-1">
                    <Button size="icon-xs" variant="outline" aria-label="Reducir réplicas" disabled={enviando || c.replicas <= c.replicasMin} onClick={() => operar(c, "ESCALAR", c.replicas - 1)}><Minus /></Button>
                    <span className="w-16 text-center tabular-nums">{c.replicas} / {c.replicasMax}</span>
                    <Button size="icon-xs" variant="outline" aria-label="Aumentar réplicas" disabled={enviando || c.replicas >= c.replicasMax} onClick={() => operar(c, "ESCALAR", c.replicas + 1)}><Plus /></Button>
                  </span>
                </div>
                <div className="flex gap-1">
                  {c.estado === "OPERATIVO" ? (
                    <>
                      <Button size="xs" variant="outline" disabled={enviando} onClick={() => operar(c, "DEGRADAR")}><Zap /> Degradar</Button>
                      <Button size="xs" variant="destructive" disabled={enviando} onClick={() => operar(c, "SIMULAR_FALLA")}><Power /> Simular caída</Button>
                    </>
                  ) : <Button size="xs" disabled={enviando} onClick={() => operar(c, "RECUPERAR")}><RotateCcw /> Recuperar</Button>}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">Prueba sugerida: simule la caída de <strong>ms-pagos</strong> y luego intente pagar o transferir desde el portal cliente: el API Gateway responde 503 (circuit breaker) y la caída queda como incidente de riesgo operacional.</p>
        </TabsContent>
        <TabsContent value="observabilidad" className="flex flex-col gap-6 pt-4">
          <Seccion titulo="Solicitudes por minuto (últimos 15 min)" descripcion="Métricas reales del API Gateway de este prototipo">
            <Columnas datos={data.serie.map((s) => ({ etiqueta: s.minuto, valor: s.solicitudes, color: s.errores ? "var(--chart-5)" : undefined }))} alto={120} />
          </Seccion>
          <div className="grid gap-6 xl:grid-cols-[1fr_1.4fr]">
            <Seccion titulo="Métricas por microservicio">
              <Table>
                <TableHeader><TableRow><TableHead>Servicio</TableHead><TableHead className="text-right">Req.</TableHead><TableHead className="text-right">Errores</TableHead><TableHead className="text-right">Prom.</TableHead><TableHead className="text-right">p95</TableHead></TableRow></TableHeader>
                <TableBody>
                  {data.metricas.map((m) => (
                    <TableRow key={m.servicio}>
                      <TableCell className="font-mono text-xs">{m.servicio}</TableCell>
                      <TableCell className="text-right tabular-nums">{m.solicitudes}</TableCell>
                      <TableCell className={cn("text-right tabular-nums", m.errores && "text-red-600")}>{m.errores}</TableCell>
                      <TableCell className="text-right tabular-nums">{m.latenciaPromedio} ms</TableCell>
                      <TableCell className="text-right tabular-nums">{m.p95} ms</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Seccion>
            <Seccion titulo="Trazas distribuidas recientes">
              <div className="max-h-[28rem] overflow-auto">
                <Table>
                  <TableHeader><TableRow><TableHead>Trace ID</TableHead><TableHead>Solicitud</TableHead><TableHead>Servicio</TableHead><TableHead>HTTP</TableHead><TableHead className="text-right">ms</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {data.trazas.map((t) => (
                      <TableRow key={t.traceId}>
                        <TableCell className="font-mono text-[10px]">{t.traceId}<div className="text-muted-foreground">{t.fecha}</div></TableCell>
                        <TableCell className="font-mono text-xs">{t.metodo} {t.ruta}<div className="text-[10px] text-muted-foreground">{t.usuario}</div></TableCell>
                        <TableCell className="font-mono text-xs">{t.servicio}</TableCell>
                        <TableCell><span className={cn("rounded px-1.5 py-0.5 font-mono text-xs", t.estado < 300 ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" : t.estado < 500 ? "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200" : "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200")}>{t.estado}</span></TableCell>
                        <TableCell className="text-right tabular-nums">{t.duracionMs}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Seccion>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
