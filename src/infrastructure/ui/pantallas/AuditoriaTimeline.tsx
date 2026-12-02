"use client";
import { useState } from "react";
import { Download, FlaskConical, Link2, ShieldCheck, ShieldX, Undo2 } from "lucide-react";
import { Rol } from "@/domain/Usuario";
import { Cargando, Campo, Encabezado, EnVivo, Estado, Kpi, Mensaje, Seccion, UC, Vacio } from "../components/comunes";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { useAccion, useDatos } from "../hooks/useDatos";
import { api, descargarCSV } from "../lib/api";

interface RegistroVM { id: string; fecha: string; usuario: string; rol: string; operacion: string; entidad: string; entidadId: string; resultado: string; detalle: string; hash: string; hashAnterior: string }
interface Integridad { integra: boolean; total: number; verificados: number; primerRegistroAlterado?: string }

/** UC-019 Gestionar auditoría y trazabilidad: línea de tiempo, evidencias e integridad. */
export function AuditoriaTimeline({ rol }: { rol: Rol }) {
  const [f, setF] = useState({ usuario: "", operacion: "", desde: "", hasta: "" });
  const [aplicado, setAplicado] = useState(f);
  const qs = new URLSearchParams(aplicado).toString();
  const { data, error, actualizado, cargando } = useDatos<RegistroVM[]>(`/api/auditoria?${qs}`, { intervaloMs: 8000 });
  const [integridad, setIntegridad] = useState<Integridad | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [alterados, setAlterados] = useState<string[]>([]);
  const { mensaje, enviando, ejecutar } = useAccion();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const puedeVerificar = rol === "AUDITOR" || rol === "OFICIAL_SEGURIDAD";

  const verificar = async () => {
    const r = await ejecutar(() => api<Integridad>("/api/auditoria/integridad", { body: {} }), (r) => (r.integra ? `Cadena íntegra: ${r.verificados} registros verificados con SHA-256` : `¡Cadena rota! Primer registro alterado: ${r.primerRegistroAlterado}`));
    if (r) setIntegridad(r);
  };
  const prueba = async (id: string, revertir: boolean) => {
    const r = await ejecutar(() => api(`/api/auditoria/${id}/prueba`, { body: { revertir } }), () => (revertir ? `Registro ${id} restaurado` : `Registro ${id} alterado. Ahora verifique la integridad.`));
    if (r) {
      setAlterados((a) => (revertir ? a.filter((x) => x !== id) : [...a, id]));
      setIntegridad(null);
    }
  };

  return (
    <div>
      <Encabezado
        titulo="Auditoría y trazabilidad"
        descripcion="Registro inmutable de cada caso de uso (incluye intentos fallidos), sellado con hash SHA-256 encadenado"
        acciones={<div className="flex items-center gap-2"><UC id="UC-019" /><EnVivo actualizado={actualizado} cargando={cargando} />{data && <Button variant="outline" onClick={() => descargarCSV("evidencias-auditoria", ["Id", "Fecha", "Usuario", "Rol", "Operación", "Entidad", "EntidadId", "Resultado", "Detalle", "Hash", "Hash anterior"], data.map((r) => [r.id, r.fecha, r.usuario, r.rol, r.operacion, r.entidad, r.entidadId, r.resultado, r.detalle, r.hash, r.hashAnterior]))}><Download /> Evidencias CSV</Button>}</div>}
      />
      <div className="mb-6 grid gap-3 lg:grid-cols-4">
        <Kpi titulo="Registros" valor={data?.length ?? "…"} />
        <Kpi titulo="Éxitos" valor={data?.filter((r) => r.resultado === "EXITO").length ?? "…"} tono="ok" />
        <Kpi titulo="Fallos (rechazos auditados)" valor={data?.filter((r) => r.resultado === "FALLO").length ?? "…"} tono="alerta" />
        <Kpi titulo="Integridad" valor={integridad ? (integridad.integra ? "Íntegra" : "Alterada") : "Sin verificar"} icono={integridad?.integra === false ? <ShieldX /> : <ShieldCheck />} tono={integridad ? (integridad.integra ? "ok" : "peligro") : undefined}>
          {puedeVerificar && <Button size="xs" className="mt-2" disabled={enviando} onClick={verificar}><Link2 /> Verificar cadena</Button>}
        </Kpi>
      </div>
      <Mensaje mensaje={mensaje} />
      {integridad && !integridad.integra && <p className="mt-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900 dark:bg-red-950 dark:text-red-100">El registro <strong>{integridad.primerRegistroAlterado}</strong> no coincide con su hash: alguien modificó la evidencia después de sellada. Se verificaron {integridad.verificados} de {integridad.total} registros antes de detectar la ruptura.</p>}
      <Seccion titulo="Filtros" className="my-6">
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
        <div className="mt-3 flex flex-wrap gap-1">
          {["UC-001", "UC-004", "UC-007", "UC-010", "UC-011", "UC-013", "UC-015", "UC-016", "UC-017", "UC-019"].map((t) => <Button key={t} size="xs" variant="outline" onClick={() => { const v = { ...f, operacion: t }; setF(v); setAplicado(v); }}>{t}</Button>)}
        </div>
      </Seccion>
      <Seccion titulo={`Línea de tiempo${data ? ` (${data.length})` : ""}`}>
        {!data ? <Cargando error={error} /> : data.length === 0 ? <Vacio texto="Sin registros para los filtros." /> : (
          <ol className="relative ml-2 border-l">
            {data.slice(0, 250).map((r) => (
              <li key={r.id} className="mb-4 ml-5">
                <span className={`absolute -left-[7px] mt-1.5 size-3 rounded-full border-2 border-background ${r.resultado === "EXITO" ? "bg-emerald-500" : "bg-red-500"}`} />
                <button className="w-full text-left" onClick={() => setSel(sel === r.id ? null : r.id)}>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-medium">{r.operacion}</span>
                    <Estado valor={r.resultado} />
                    {alterados.includes(r.id) && <Estado valor="DIFERENCIA" texto="alterado (prueba)" />}
                    <span className="text-xs text-muted-foreground">{r.fecha}</span>
                  </div>
                  <p className="text-sm">{r.detalle}</p>
                  <p className="text-xs text-muted-foreground">{r.usuario} ({r.rol}) · {r.entidad} {r.entidadId} · {r.id}</p>
                </button>
                {sel === r.id && (
                  <div className="mt-2 rounded-lg bg-muted p-2 font-mono text-[10px] break-all">
                    <p>hash anterior: {r.hashAnterior}</p>
                    <p>hash: {r.hash}</p>
                    {rol === "AUDITOR" && (
                      <div className="mt-2 flex gap-2 font-sans">
                        {alterados.includes(r.id)
                          ? <Button size="xs" variant="outline" disabled={enviando} onClick={() => prueba(r.id, true)}><Undo2 /> Revertir prueba</Button>
                          : <Button size="xs" variant="outline" disabled={enviando} onClick={() => prueba(r.id, false)}><FlaskConical /> Prueba de manipulación</Button>}
                      </div>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </Seccion>
    </div>
  );
}
