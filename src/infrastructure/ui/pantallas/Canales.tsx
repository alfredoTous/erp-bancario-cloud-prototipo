"use client";
import { useState } from "react";
import { Globe, Landmark, Monitor, Smartphone, Server } from "lucide-react";
import { Cargando, Encabezado, Estado, Mensaje, Seccion, UC } from "../components/comunes";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { useAccion, useDatos } from "../hooks/useDatos";
import { api } from "../lib/api";

interface CanalVM { canal: string; nombre: string; habilitado: boolean; limitePorTransaccion: number; limiteDiario: number; mensajeMantenimiento: string; operacionesHoy: number; montoHoyTexto: string; limitePorTransaccionTexto: string; limiteDiarioTexto: string }
const ICONOS: Record<string, React.ReactNode> = { WEB: <Globe />, MOVIL: <Smartphone />, OFICINA: <Landmark />, CAJA: <Monitor />, SISTEMA: <Server /> };

/** UC-020 Administrar canales digitales. */
export function Canales() {
  const { data, error } = useDatos<CanalVM[]>("/api/canales", { intervaloMs: 10000 });
  if (!data) return <Cargando error={error} />;
  return (
    <div>
      <Encabezado titulo="Canales digitales" descripcion="Habilitación, ventanas de mantenimiento y límites transaccionales por canal (los aplican los casos de uso)" acciones={<UC id="UC-020" />} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.map((c) => <TarjetaCanal key={c.canal} canal={c} />)}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">Prueba sugerida: deshabilite la App móvil con un mensaje de mantenimiento, o baje su límite a $100.000, y luego intente transferir desde /movil.</p>
    </div>
  );
}

function TarjetaCanal({ canal }: { canal: CanalVM }) {
  const [limite, setLimite] = useState(String(canal.limitePorTransaccion));
  const [diario, setDiario] = useState(String(canal.limiteDiario));
  const [mensajeMant, setMensajeMant] = useState(canal.mensajeMantenimiento);
  const { mensaje, enviando, ejecutar } = useAccion();
  const guardar = (cuerpo: Record<string, unknown>) => ejecutar(() => api<CanalVM>(`/api/canales/${canal.canal}`, { body: cuerpo }), (r) => `${r.nombre} ${r.habilitado ? "habilitado" : "deshabilitado"}`);
  const ilimitado = canal.canal === "SISTEMA";
  return (
    <Seccion titulo={canal.nombre} descripcion={`${canal.operacionesHoy} operaciones hoy · ${canal.montoHoyTexto}`} accion={<span className="text-muted-foreground [&_svg]:size-5">{ICONOS[canal.canal]}</span>}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <Estado valor={canal.habilitado ? "OPERATIVO" : "CAIDO"} texto={canal.habilitado ? "Habilitado" : "Deshabilitado"} />
          {!ilimitado && <Button size="sm" variant={canal.habilitado ? "outline" : "default"} disabled={enviando} onClick={() => guardar({ habilitado: !canal.habilitado, mensajeMantenimiento: mensajeMant })}>{canal.habilitado ? "Deshabilitar" : "Habilitar"}</Button>}
        </div>
        {!ilimitado && (
          <>
            <label className="text-xs text-muted-foreground">Mensaje de mantenimiento<Input value={mensajeMant} onChange={(e) => setMensajeMant(e.target.value)} placeholder="Ej. Ventana de mantenimiento 2:00–4:00 a. m." /></label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-muted-foreground">Límite por transacción<Input type="number" value={limite} onChange={(e) => setLimite(e.target.value)} /></label>
              <label className="text-xs text-muted-foreground">Límite diario<Input type="number" value={diario} onChange={(e) => setDiario(e.target.value)} /></label>
            </div>
            <p className="text-xs text-muted-foreground">Actual: {canal.limitePorTransaccionTexto} por transacción · {canal.limiteDiarioTexto} por día</p>
            <Button size="sm" variant="outline" disabled={enviando} onClick={() => guardar({ limitePorTransaccion: limite, limiteDiario: diario, mensajeMantenimiento: mensajeMant })}>Guardar límites</Button>
          </>
        )}
        {ilimitado && <p className="text-xs text-muted-foreground">Canal de procesos batch e integración: siempre habilitado y sin límites.</p>}
        <Mensaje mensaje={mensaje} />
      </div>
    </Seccion>
  );
}
