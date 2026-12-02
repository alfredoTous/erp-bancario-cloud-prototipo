"use client";
import { useState } from "react";
import type { PlataformaVM } from "@/adapters/presenters/ReportesPresenter";
import { Cargando, Encabezado, Estado, Kpi, Seccion } from "../components/comunes";
import { Button } from "../components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { useDatos } from "../hooks/useDatos";

/** Panel de estado de servicios (simulado) y visor del bus de eventos. */
export function AdminTI() {
  const { data, error, recargar, cargando } = useDatos<PlataformaVM>("/api/plataforma", { intervaloMs: 3000 });
  const [topico, setTopico] = useState("TODOS");
  if (!data) return <Cargando error={error} />;
  const topicos = ["TODOS", ...new Set(data.mensajes.map((m) => m.topico))];
  const mensajes = data.mensajes.filter((m) => topico === "TODOS" || m.topico === topico);
  return (
    <div>
      <Encabezado titulo="Administración de TI" descripcion="Estado de la plataforma cloud simulada y bus de eventos (simulación de Kafka)" acciones={<Button variant="outline" onClick={() => void recargar()} disabled={cargando}>Actualizar</Button>} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-6">
        {Object.entries(data.totales).map(([k, v]) => <Kpi key={k} titulo={k.replace(/([A-Z])/g, " $1")} valor={v} />)}
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <Seccion titulo="Servicios">
          <div className="grid gap-2 sm:grid-cols-2">
            {data.servicios.map((s) => (
              <div key={s.nombre} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                <div><p className="font-medium">{s.nombre}</p><p className="text-xs text-muted-foreground">{s.region} · {s.latenciaMs} ms</p></div>
                <Estado valor={s.estado} />
              </div>
            ))}
          </div>
        </Seccion>
        <Seccion titulo="Suscripciones del bus">
          <div className="flex flex-wrap gap-2 text-xs">
            {data.suscripciones.map((s, i) => <span key={i} className="rounded-md border px-2 py-1"><span className="font-mono">{s.topico}</span> → {s.suscriptor}</span>)}
          </div>
        </Seccion>
        <Seccion titulo="Visor del bus de eventos" className="xl:col-span-2" accion={
          <select value={topico} onChange={(e) => setTopico(e.target.value)} className="h-8 rounded-lg border bg-transparent px-2 text-sm">
            {topicos.map((t) => <option key={t}>{t}</option>)}
          </select>
        }>
          <div className="max-h-[32rem] overflow-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Tópico / offset</TableHead><TableHead>Fecha</TableHead><TableHead>Payload</TableHead><TableHead>Entregas</TableHead></TableRow></TableHeader>
              <TableBody>
                {mensajes.map((m) => (
                  <TableRow key={m.eventoId}>
                    <TableCell className="whitespace-nowrap"><span className="font-mono text-xs">{m.topico}</span><div className="text-xs text-muted-foreground">offset {m.offset} · {m.eventoId}</div></TableCell>
                    <TableCell className="whitespace-nowrap text-xs">{m.fecha}</TableCell>
                    <TableCell><code className="block max-w-md text-xs whitespace-pre-wrap break-all text-muted-foreground">{JSON.stringify(m.datos)}</code></TableCell>
                    <TableCell className="text-xs">{m.entregas.map((e) => <div key={e.suscriptor} className={e.ok ? "" : "text-red-600"}>{e.ok ? "✓" : "✗"} {e.suscriptor}</div>)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Seccion>
        <Seccion titulo="Integración ERP (últimas operaciones)" className="xl:col-span-2">
          <div className="max-h-80 overflow-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Comprobante</TableHead><TableHead>Fecha</TableHead><TableHead>Tipo</TableHead><TableHead>Centro de costo</TableHead><TableHead className="text-right">Monto</TableHead><TableHead>Usuario</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.erp.map((r) => (
                  <TableRow key={r.comprobante}>
                    <TableCell className="font-mono text-xs">{r.comprobante}</TableCell><TableCell className="text-xs">{r.fecha}</TableCell><TableCell className="text-xs">{r.tipo}</TableCell>
                    <TableCell className="text-xs">{r.centroCosto} ({r.ciudad})</TableCell><TableCell className="text-right tabular-nums">{r.montoTexto}</TableCell><TableCell className="text-xs">{r.usuario}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Seccion>
      </div>
    </div>
  );
}
