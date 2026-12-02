"use client";
import { useState } from "react";
import { Download, FileText, Send } from "lucide-react";
import { Rol } from "@/domain/Usuario";
import { Cargando, Encabezado, Mensaje, Seccion, UC, Vacio } from "../components/comunes";
import { Button } from "../components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { useAccion, useDatos } from "../hooks/useDatos";
import { api, descargarCSV } from "../lib/api";

interface TipoVM { tipo: string; nombre: string; entidad: string }
interface InformeVM { radicado: string; tipo: string; nombre: string; entidad: string; fecha: string; usuario: string; registros: number; columnas: string[]; filas: (string | number)[][] }

const formato = (v: string | number) => (typeof v === "number" ? (Math.abs(v) >= 1000 ? v.toLocaleString("es-CO") : String(v)) : v);

/** UC-014 Generar informes regulatorios (UIAF, Superfinanciera, Banco de la República). */
export function Cumplimiento({ rol }: { rol: Rol }) {
  const { data: tipos } = useDatos<TipoVM[]>("/api/cumplimiento/tipos");
  const { data: informes, error } = useDatos<InformeVM[]>("/api/cumplimiento/informes");
  const [sel, setSel] = useState<string | null>(null);
  const { mensaje, enviando, ejecutar } = useAccion();
  const puede = rol === "OFICIAL_CUMPLIMIENTO" || rol === "OFICIAL_RIESGOS";
  const informe = informes?.find((i) => i.radicado === sel) ?? informes?.[0];
  const generar = async (tipo: string) => {
    const r = await ejecutar(() => api<InformeVM>("/api/cumplimiento/informes", { body: { tipo } }), (r) => `Informe radicado ${r.radicado} (${r.registros} registros) ante ${r.entidad}`);
    if (r) setSel(r.radicado);
  };
  return (
    <div>
      <Encabezado titulo="Informes regulatorios" descripcion="Generación, radicación y descarga de reportes para entes de control" acciones={<UC id="UC-014" />} />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(tipos ?? []).map((t) => (
          <div key={t.tipo} className="flex flex-col justify-between gap-3 rounded-xl border bg-card p-4">
            <div>
              <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground"><FileText className="size-3.5" /> {t.entidad}</p>
              <p className="mt-1 font-medium">{t.nombre}</p>
            </div>
            {puede && <Button size="sm" disabled={enviando} onClick={() => generar(t.tipo)}><Send /> Generar y radicar</Button>}
          </div>
        ))}
      </div>
      <Mensaje mensaje={mensaje} />
      <div className="mt-4 grid gap-6 xl:grid-cols-[320px_1fr]">
        <Seccion titulo="Radicados">
          {!informes ? <Cargando error={error} /> : informes.length === 0 ? <Vacio texto="Aún no hay informes." /> : (
            <ul className="flex flex-col gap-1">
              {informes.map((i) => (
                <li key={i.radicado}>
                  <button onClick={() => setSel(i.radicado)} className={`w-full rounded-lg border px-3 py-2 text-left text-sm hover:bg-muted ${informe?.radicado === i.radicado ? "bg-muted" : ""}`}>
                    <span className="block font-mono text-xs font-semibold">{i.radicado}</span>
                    <span className="block">{i.nombre}</span>
                    <span className="block text-xs text-muted-foreground">{i.fecha} · {i.registros} registros · {i.usuario}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Seccion>
        <Seccion titulo={informe ? `${informe.radicado} · ${informe.nombre}` : "Detalle"} descripcion={informe ? `Destinatario: ${informe.entidad}` : undefined} accion={informe && <Button variant="outline" size="sm" onClick={() => descargarCSV(informe.radicado, informe.columnas, informe.filas)}><Download /> CSV</Button>}>
          {!informe ? <Vacio texto="Seleccione o genere un informe." /> : informe.filas.length === 0 ? <Vacio texto="El informe no tiene registros para el periodo (reporte en ceros)." /> : (
            <div className="max-h-[32rem] overflow-auto">
              <Table>
                <TableHeader><TableRow>{informe.columnas.map((c) => <TableHead key={c}>{c}</TableHead>)}</TableRow></TableHeader>
                <TableBody>
                  {informe.filas.map((f, i) => <TableRow key={i}>{f.map((v, j) => <TableCell key={j} className={`text-xs ${typeof v === "number" ? "text-right tabular-nums" : "whitespace-normal"}`}>{formato(v)}</TableCell>)}</TableRow>)}
                </TableBody>
              </Table>
            </div>
          )}
        </Seccion>
      </div>
    </div>
  );
}
