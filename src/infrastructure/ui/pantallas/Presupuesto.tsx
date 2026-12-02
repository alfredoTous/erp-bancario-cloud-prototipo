"use client";
import { useState } from "react";
import { Pencil } from "lucide-react";
import { Rol } from "@/domain/Usuario";
import { Cargando, Encabezado, Estado, Kpi, Mensaje, Seccion, UC } from "../components/comunes";
import { Medidor } from "../components/graficos";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { useAccion, useDatos } from "../hooks/useDatos";
import { api } from "../lib/api";

interface RubroVM { codigo: string; nombre: string; tipo: string; fuente: string; presupuestado: number; ejecutado: number; porcentaje: number; semaforo: string; presupuestadoTexto: string; ejecutadoTexto: string; porcentajeTexto: string }

/** Gestión financiera — Presupuesto: ejecución contra contabilidad y Data Lake. */
export function Presupuesto({ rol }: { rol: Rol }) {
  const { data, error } = useDatos<RubroVM[]>("/api/presupuesto");
  const [editando, setEditando] = useState<string | null>(null);
  const [valor, setValor] = useState("");
  const { mensaje, enviando, ejecutar } = useAccion();
  if (!data) return <Cargando error={error} />;
  const grupos: [string, string][] = [["INGRESO", "Ingresos"], ["GASTO", "Gastos"], ["META_COMERCIAL", "Metas comerciales"]];
  const guardar = async (codigo: string) => {
    if (await ejecutar(() => api("/api/presupuesto", { body: { codigo, presupuestado: valor } }), () => "Presupuesto actualizado")) setEditando(null);
  };
  return (
    <div>
      <Encabezado titulo="Presupuesto" descripcion="Ejecución presupuestal: ingresos y gastos desde la contabilidad; metas desde el Data Lake" acciones={<UC id="UC-012" />} />
      <div className="mb-6 grid grid-cols-3 gap-3">
        {["VERDE", "AMARILLO", "ROJO"].map((s) => <Kpi key={s} titulo={`Rubros en ${s.toLowerCase()}`} valor={data.filter((r) => r.semaforo === s).length} tono={s === "ROJO" ? "peligro" : s === "AMARILLO" ? "alerta" : "ok"} />)}
      </div>
      <Mensaje mensaje={mensaje} />
      <div className="mt-4 flex flex-col gap-6">
        {grupos.map(([tipo, titulo]) => (
          <Seccion key={tipo} titulo={titulo}>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader><TableRow><TableHead>Rubro</TableHead><TableHead className="text-right">Presupuestado</TableHead><TableHead className="text-right">Ejecutado</TableHead><TableHead className="w-56">Ejecución</TableHead><TableHead>Semáforo</TableHead></TableRow></TableHeader>
                <TableBody>
                  {data.filter((r) => r.tipo === tipo).map((r) => (
                    <TableRow key={r.codigo}>
                      <TableCell><div className="font-medium">{r.nombre}</div><div className="text-xs text-muted-foreground">{r.codigo} · fuente {r.fuente}</div></TableCell>
                      <TableCell className="text-right tabular-nums">
                        {editando === r.codigo ? (
                          <div className="flex justify-end gap-1"><Input className="w-36" type="number" value={valor} onChange={(e) => setValor(e.target.value)} /><Button size="sm" disabled={enviando} onClick={() => guardar(r.codigo)}>OK</Button></div>
                        ) : (
                          <span className="inline-flex items-center gap-1">{r.presupuestadoTexto}{rol === "DIRECTOR_FINANCIERO" && <Button size="icon-xs" variant="ghost" aria-label="Editar" onClick={() => { setEditando(r.codigo); setValor(String(r.presupuestado)); }}><Pencil /></Button>}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{r.ejecutadoTexto}</TableCell>
                      <TableCell><Medidor valor={r.ejecutado} max={Math.max(r.presupuestado, r.ejecutado)} umbral={r.presupuestado} invertido={tipo !== "GASTO"} etiqueta={r.porcentajeTexto} /></TableCell>
                      <TableCell><Estado valor={r.semaforo} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Seccion>
        ))}
      </div>
    </div>
  );
}
