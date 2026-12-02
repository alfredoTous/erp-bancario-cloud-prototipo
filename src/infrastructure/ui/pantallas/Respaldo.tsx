"use client";
import { ArchiveRestore, DatabaseBackup, Globe2, HardDrive, ShieldCheck } from "lucide-react";
import { Cargando, Encabezado, Estado, Kpi, Mensaje, Seccion, UC, Vacio } from "../components/comunes";
import { Button } from "../components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { useAccion, useDatos } from "../hooks/useDatos";
import { api } from "../lib/api";

interface RespaldoVM { id: string; fecha: string; tipo: string; usuario: string; tamano: string; region: string; registros: number; resumen: Record<string, number> }
interface DrVM { regionPrimaria: string; regionSecundaria: string; regionActiva: string; replicacion: string; rpoMinutos: number; rtoMinutos: number; ultimaConmutacion: string | null }

/** UC-017 Gestionar respaldo y recuperación. */
export function Respaldo() {
  const { data, error } = useDatos<{ respaldos: RespaldoVM[]; dr: DrVM }>("/api/respaldos");
  const { mensaje, enviando, ejecutar } = useAccion();
  if (!data) return <Cargando error={error} />;
  const { dr } = data;
  const restaurar = (r: RespaldoVM) => {
    if (!window.confirm(`¿Restaurar el estado del negocio al respaldo ${r.id} (${r.fecha})? Se creará un respaldo previo automáticamente. La auditoría no se modifica.`)) return;
    void ejecutar(() => api<RespaldoVM>(`/api/respaldos/${r.id}/restaurar`, { body: {} }), (x) => `Estado restaurado a ${x.fecha}. Revise saldos y créditos: volvieron a ese punto.`);
  };
  return (
    <div>
      <Encabezado titulo="Respaldo y recuperación" descripcion="Snapshots del estado del negocio, restauración y conmutación a la región secundaria (DR)" acciones={<UC id="UC-017" />} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Respaldos" valor={data.respaldos.length} icono={<DatabaseBackup />} detalle="Automáticos en cada cierre" />
        <Kpi titulo="RPO objetivo" valor={`${dr.rpoMinutos} min`} icono={<HardDrive />} detalle="Pérdida máxima de datos" />
        <Kpi titulo="RTO objetivo" valor={`${dr.rtoMinutos} min`} icono={<ShieldCheck />} detalle="Tiempo máximo de recuperación" />
        <Kpi titulo="Replicación" valor={<Estado valor={dr.replicacion} />} icono={<Globe2 />} tono={dr.replicacion === "SINCRONIZADA" ? "ok" : "alerta"} />
      </div>
      <Mensaje mensaje={mensaje} />
      <div className="mt-4 grid gap-6 xl:grid-cols-[1fr_360px]">
        <Seccion titulo="Respaldos disponibles" accion={<Button disabled={enviando} onClick={() => ejecutar(() => api<RespaldoVM>("/api/respaldos", { body: {} }), (r) => `Respaldo ${r.id} creado (${r.registros} registros, ${r.tamano})`)}><DatabaseBackup /> Crear respaldo</Button>}>
          {data.respaldos.length === 0 ? <Vacio texto="Sin respaldos." /> : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader><TableRow><TableHead>Respaldo</TableHead><TableHead>Tipo</TableHead><TableHead className="text-right">Registros</TableHead><TableHead>Región</TableHead><TableHead /></TableRow></TableHeader>
                <TableBody>
                  {data.respaldos.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell><div className="font-mono text-xs font-semibold">{r.id}</div><div className="text-xs text-muted-foreground">{r.fecha} · {r.usuario} · {r.tamano}</div></TableCell>
                      <TableCell><Estado valor={r.tipo} texto={r.tipo.replace("_", " ").toLowerCase()} /></TableCell>
                      <TableCell className="text-right tabular-nums" title={Object.entries(r.resumen).map(([k, v]) => `${k}: ${v}`).join("\n")}>{r.registros.toLocaleString("es-CO")}</TableCell>
                      <TableCell className="text-xs">{r.region}</TableCell>
                      <TableCell><Button size="xs" variant="outline" disabled={enviando} onClick={() => restaurar(r)}><ArchiveRestore /> Restaurar</Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">Qué incluye: Core Banking, ERP, riesgos, contabilidad, Data Lake, documentos, canales, identidades, bus y fecha de negocio. La auditoría y el log de accesos se excluyen a propósito: la trazabilidad nunca se revierte.</p>
        </Seccion>
        <Seccion titulo="Recuperación ante desastres">
          <div className="flex flex-col gap-3 text-sm">
            {[dr.regionPrimaria, dr.regionSecundaria].map((r) => (
              <div key={r} className={`flex items-center justify-between rounded-lg border p-3 ${dr.regionActiva === r ? "border-primary bg-primary/5" : ""}`}>
                <span><span className="block font-medium">{r}</span><span className="text-xs text-muted-foreground">{r === dr.regionPrimaria ? "Región primaria" : "Región secundaria (réplica)"}</span></span>
                {dr.regionActiva === r ? <Estado valor="OPERATIVO" texto="Activa" /> : <Estado valor="AUTOMATICO" texto="En espera" />}
              </div>
            ))}
            {dr.ultimaConmutacion && <p className="text-xs text-muted-foreground">Última conmutación: {dr.ultimaConmutacion}</p>}
            <Button variant="outline" disabled={enviando} onClick={() => ejecutar(() => api<DrVM>("/api/respaldos/dr", { body: {} }), (d) => `Failover completado: región activa ${d.regionActiva}`)}><Globe2 /> Conmutar región (failover)</Button>
          </div>
        </Seccion>
      </div>
    </div>
  );
}
