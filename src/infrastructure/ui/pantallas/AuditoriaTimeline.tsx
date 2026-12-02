"use client";
import { useState } from "react";
import { Cargando, Campo, Encabezado, Estado, Seccion, Vacio } from "../components/comunes";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { useDatos } from "../hooks/useDatos";

interface RegistroVM { id: string; fecha: string; usuario: string; rol: string; operacion: string; entidad: string; entidadId: string; resultado: string; detalle: string }

/** Línea de tiempo de trazabilidad filtrable por usuario, operación y fecha. */
export function AuditoriaTimeline() {
  const [f, setF] = useState({ usuario: "", operacion: "", desde: "", hasta: "" });
  const [aplicado, setAplicado] = useState(f);
  const qs = new URLSearchParams(aplicado).toString();
  const { data, error } = useDatos<RegistroVM[]>(`/api/auditoria?${qs}`);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  return (
    <div>
      <Encabezado titulo="Auditoría" descripcion="Registro inmutable de cada caso de uso: quién, qué, cuándo y con qué resultado (incluye intentos fallidos)" />
      <Seccion titulo="Filtros" className="mb-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Campo etiqueta="Usuario"><Input placeholder="ej. carlos.mejia" value={f.usuario} onChange={set("usuario")} /></Campo>
          <Campo etiqueta="Operación"><Input placeholder="ej. UC-007" value={f.operacion} onChange={set("operacion")} /></Campo>
          <Campo etiqueta="Desde"><Input type="date" value={f.desde} onChange={set("desde")} /></Campo>
          <Campo etiqueta="Hasta"><Input type="date" value={f.hasta} onChange={set("hasta")} /></Campo>
          <div className="flex items-end gap-2">
            <Button onClick={() => setAplicado(f)}>Filtrar</Button>
            <Button variant="outline" onClick={() => { const v = { usuario: "", operacion: "", desde: "", hasta: "" }; setF(v); setAplicado(v); }}>Limpiar</Button>
          </div>
        </div>
      </Seccion>
      <Seccion titulo={`Línea de tiempo${data ? ` (${data.length})` : ""}`}>
        {!data ? <Cargando error={error} /> : data.length === 0 ? <Vacio texto="Sin registros para los filtros." /> : (
          <ol className="relative ml-2 border-l">
            {data.map((r) => (
              <li key={r.id} className="mb-4 ml-5">
                <span className={`absolute -left-[7px] mt-1.5 size-3 rounded-full border-2 border-background ${r.resultado === "EXITO" ? "bg-emerald-500" : "bg-red-500"}`} />
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium">{r.operacion}</span>
                  <Estado valor={r.resultado} />
                  <span className="text-xs text-muted-foreground">{r.fecha}</span>
                </div>
                <p className="text-sm">{r.detalle}</p>
                <p className="text-xs text-muted-foreground">{r.usuario} ({r.rol}) · {r.entidad} {r.entidadId} · {r.id}</p>
              </li>
            ))}
          </ol>
        )}
      </Seccion>
    </div>
  );
}
