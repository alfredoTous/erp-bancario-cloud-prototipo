"use client";
import { useState } from "react";
import { Rol } from "@/domain/Usuario";
import { Cargando, Encabezado, Estado, Kpi, Mensaje, Seccion, Vacio } from "../components/comunes";
import { Button } from "../components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { useAccion, useDatos } from "../hooks/useDatos";
import { api } from "../lib/api";

interface AlertaVM { id: string; tipo: string; tipoTexto: string; nivel: string; estado: string; montoTexto: string; descripcion: string; fecha: string; transaccionId: string; clienteNombre: string; clienteCiudad: string; gestionadaPor: string | null }

/** Alertas AML (umbral y acumulado diario) y de fraude (monto atípico). */
export function Riesgos({ rol }: { rol: Rol }) {
  const { data, error, recargar } = useDatos<AlertaVM[]>("/api/riesgos/alertas");
  const [filtro, setFiltro] = useState("TODAS");
  const { mensaje, enviando, ejecutar } = useAccion();
  if (!data) return <Cargando error={error} />;
  const lista = data.filter((a) => filtro === "TODAS" || (filtro === "AML" ? a.tipo.startsWith("AML") : filtro === "FRAUDE" ? a.tipo.startsWith("FRAUDE") : a.estado === filtro));
  const gestionar = async (id: string, estado: string) => {
    if (await ejecutar(() => api(`/api/riesgos/alertas/${id}`, { body: { estado } }), () => `Alerta ${id} → ${estado}`)) void recargar();
  };
  return (
    <div>
      <Encabezado titulo="Riesgos y AML" descripcion="Reglas: transacción > $10.000.000, acumulado del día > $10.000.000 y monto > 5x el promedio del cliente" />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Alertas totales" valor={data.length} />
        <Kpi titulo="Abiertas" valor={data.filter((a) => a.estado === "ABIERTA").length} />
        <Kpi titulo="AML" valor={data.filter((a) => a.tipo.startsWith("AML")).length} />
        <Kpi titulo="Fraude" valor={data.filter((a) => a.tipo.startsWith("FRAUDE")).length} />
      </div>
      <Seccion titulo="Alertas" accion={
        <div className="flex flex-wrap gap-1">
          {["TODAS", "ABIERTA", "EN_REVISION", "CERRADA", "AML", "FRAUDE"].map((f) => <Button key={f} size="sm" variant={filtro === f ? "default" : "outline"} onClick={() => setFiltro(f)}>{f.replace("_", " ").toLowerCase()}</Button>)}
        </div>
      }>
        <div className="mb-3"><Mensaje mensaje={mensaje} /></div>
        {lista.length === 0 ? <Vacio texto="Sin alertas para el filtro." /> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>Tipo</TableHead><TableHead>Cliente</TableHead><TableHead className="text-right">Monto</TableHead><TableHead>Nivel</TableHead><TableHead>Estado</TableHead>{rol === "OFICIAL_RIESGOS" && <TableHead>Gestión</TableHead>}</TableRow></TableHeader>
              <TableBody>
                {lista.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="whitespace-nowrap text-xs">{a.fecha}</TableCell>
                    <TableCell><div className="font-medium">{a.tipoTexto}</div><div className="max-w-xs text-xs whitespace-normal text-muted-foreground">{a.descripcion}</div></TableCell>
                    <TableCell><div>{a.clienteNombre}</div><div className="text-xs text-muted-foreground">{a.clienteCiudad} · {a.transaccionId}</div></TableCell>
                    <TableCell className="text-right tabular-nums">{a.montoTexto}</TableCell>
                    <TableCell><Estado valor={a.nivel} /></TableCell>
                    <TableCell><Estado valor={a.estado} />{a.gestionadaPor && <div className="text-xs text-muted-foreground">{a.gestionadaPor}</div>}</TableCell>
                    {rol === "OFICIAL_RIESGOS" && (
                      <TableCell className="flex gap-1">
                        {a.estado === "ABIERTA" && <Button size="xs" variant="outline" disabled={enviando} onClick={() => gestionar(a.id, "EN_REVISION")}>Revisar</Button>}
                        {a.estado !== "CERRADA" && <Button size="xs" variant="outline" disabled={enviando} onClick={() => gestionar(a.id, "CERRADA")}>Cerrar</Button>}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Seccion>
    </div>
  );
}
