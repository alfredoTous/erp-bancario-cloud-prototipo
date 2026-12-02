"use client";
import { useState } from "react";
import { AlertOctagon, Flag, ShieldAlert, Siren } from "lucide-react";
import { Rol } from "@/domain/Usuario";
import { Campo, Cargando, Encabezado, EnVivo, Estado, Kpi, Mensaje, Selector, Seccion, UC, Vacio } from "../components/comunes";
import { BarrasH, Dona, MatrizRiesgo } from "../components/graficos";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { useAccion, useDatos } from "../hooks/useDatos";
import { api, copCompacto } from "../lib/api";

interface AlertaVM { id: string; tipo: string; tipoTexto: string; nivel: string; estado: string; montoTexto: string; descripcion: string; fecha: string; transaccionId: string; clienteNombre: string; clienteCiudad: string; gestionadaPor: string | null }
interface IncidenteVM { id: string; categoria: string; descripcion: string; probabilidad: number; impacto: number; nivel: string; estado: string; perdidaTexto: string; fecha: string; reportadoPor: string; plan: string }

/** UC-013 Administrar riesgos financieros: AML/fraude, crediticio y operacional. */
export function Riesgos({ rol }: { rol: Rol }) {
  return (
    <div>
      <Encabezado titulo="Riesgos" descripcion="SARLAFT (AML y fraude), riesgo de crédito (SARC) y riesgo operacional (SARO)" acciones={<UC id="UC-013" />} />
      <Tabs defaultValue="aml">
        <TabsList>
          <TabsTrigger value="aml">AML y fraude</TabsTrigger>
          <TabsTrigger value="credito">Riesgo crediticio</TabsTrigger>
          <TabsTrigger value="operacional">Riesgo operacional</TabsTrigger>
        </TabsList>
        <TabsContent value="aml" className="pt-4"><Aml rol={rol} /></TabsContent>
        <TabsContent value="credito" className="pt-4"><Crediticio /></TabsContent>
        <TabsContent value="operacional" className="pt-4"><Operacional rol={rol} /></TabsContent>
      </Tabs>
    </div>
  );
}

function Aml({ rol }: { rol: Rol }) {
  const { data, error, actualizado, cargando } = useDatos<AlertaVM[]>("/api/riesgos/alertas", { intervaloMs: 6000 });
  const [filtro, setFiltro] = useState("ABIERTA");
  const { mensaje, enviando, ejecutar } = useAccion();
  if (!data) return <Cargando error={error} />;
  const lista = data.filter((a) => filtro === "TODAS" || (filtro === "AML" ? a.tipo.startsWith("AML") : filtro === "FRAUDE" ? a.tipo.startsWith("FRAUDE") : a.estado === filtro));
  const gestionar = (id: string, estado: string) => ejecutar(() => api(`/api/riesgos/alertas/${id}`, { body: { estado } }), () => `Alerta ${id} → ${estado.replace("_", " ")}`);
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Alertas abiertas" valor={data.filter((a) => a.estado === "ABIERTA").length} icono={<Siren />} tono="alerta" />
        <Kpi titulo="Nivel alto" valor={data.filter((a) => a.nivel === "ALTO").length} icono={<AlertOctagon />} tono="peligro" />
        <Kpi titulo="Reportadas a UIAF (ROS)" valor={data.filter((a) => a.estado === "REPORTADA_UIAF").length} icono={<Flag />} />
        <Kpi titulo="Fraude (monto atípico)" valor={data.filter((a) => a.tipo.startsWith("FRAUDE")).length} icono={<ShieldAlert />} />
      </div>
      <Seccion titulo="Bandeja de alertas" accion={
        <div className="flex flex-wrap items-center gap-1">
          <EnVivo actualizado={actualizado} cargando={cargando} />
          {["ABIERTA", "EN_REVISION", "REPORTADA_UIAF", "DESCARTADA", "TODAS", "AML", "FRAUDE"].map((f) => <Button key={f} size="xs" variant={filtro === f ? "default" : "outline"} onClick={() => setFiltro(f)}>{f.replace("_", " ").toLowerCase()}</Button>)}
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
                    <TableCell className="text-xs whitespace-nowrap">{a.fecha}</TableCell>
                    <TableCell><div className="font-medium">{a.tipoTexto}</div><div className="max-w-xs text-xs whitespace-normal text-muted-foreground">{a.descripcion}</div></TableCell>
                    <TableCell><div>{a.clienteNombre}</div><div className="text-xs text-muted-foreground">{a.clienteCiudad} · {a.transaccionId}</div></TableCell>
                    <TableCell className="text-right tabular-nums">{a.montoTexto}</TableCell>
                    <TableCell><Estado valor={a.nivel} /></TableCell>
                    <TableCell><Estado valor={a.estado} />{a.gestionadaPor && <div className="text-xs text-muted-foreground">{a.gestionadaPor}</div>}</TableCell>
                    {rol === "OFICIAL_RIESGOS" && (
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {a.estado === "ABIERTA" && <Button size="xs" variant="outline" disabled={enviando} onClick={() => gestionar(a.id, "EN_REVISION")}>Revisar</Button>}
                          {(a.estado === "ABIERTA" || a.estado === "EN_REVISION") && <Button size="xs" disabled={enviando} onClick={() => gestionar(a.id, "REPORTADA_UIAF")}>Reportar ROS</Button>}
                          {(a.estado === "ABIERTA" || a.estado === "EN_REVISION") && <Button size="xs" variant="ghost" disabled={enviando} onClick={() => gestionar(a.id, "DESCARTADA")}>Descartar</Button>}
                        </div>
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

interface CarteraResumen { totalCarteraTexto: string; indicadorMoraTexto: string; provisionRequeridaTexto: string; porCalificacion: { calificacion: string; descripcion: string; saldo: number; creditos: number }[]; porCiudad: { ciudad: string; saldo: number }[] }
interface ModelosVM { perdidaEsperadaTexto: string; scoring: { creditoId: string; tipo: string; estado: string; cliente: string; ciudad: string; pd: number; pdTexto: string; segmento: string; perdidaEsperadaTexto: string }[] }

function Crediticio() {
  const { data: cartera, error } = useDatos<CarteraResumen>("/api/cartera");
  const { data: modelos } = useDatos<ModelosVM>("/api/datalake/modelos");
  if (!cartera) return <Cargando error={error} />;
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Exposición (cartera)" valor={<span className="text-xl">{cartera.totalCarteraTexto}</span>} />
        <Kpi titulo="Indicador de mora" valor={cartera.indicadorMoraTexto} />
        <Kpi titulo="Provisión requerida" valor={<span className="text-xl">{cartera.provisionRequeridaTexto}</span>} />
        <Kpi titulo="Pérdida esperada (PD×LGD×EAD)" valor={<span className="text-xl">{modelos?.perdidaEsperadaTexto ?? "…"}</span>} detalle="LGD 45 %" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Seccion titulo="Exposición por calificación"><Dona formato={copCompacto} datos={cartera.porCalificacion.filter((c) => c.saldo > 0).map((c) => ({ etiqueta: `${c.calificacion} (${c.creditos})`, valor: c.saldo }))} /></Seccion>
        <Seccion titulo="Exposición por ciudad"><BarrasH formato={copCompacto} datos={cartera.porCiudad.map((c) => ({ etiqueta: c.ciudad, valor: c.saldo }))} /></Seccion>
      </div>
      <Seccion titulo="Créditos con mayor probabilidad de incumplimiento" descripcion="Modelo logístico explicable (ver Data Lake y modelos)">
        {!modelos ? <Cargando /> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Crédito</TableHead><TableHead>Cliente</TableHead><TableHead>Estado</TableHead><TableHead className="w-48">PD</TableHead><TableHead>Segmento</TableHead><TableHead className="text-right">Pérdida esperada</TableHead></TableRow></TableHeader>
              <TableBody>
                {modelos.scoring.slice(0, 8).map((s) => (
                  <TableRow key={s.creditoId}>
                    <TableCell><div className="font-medium">{s.creditoId}</div><div className="text-xs text-muted-foreground">{s.tipo}</div></TableCell>
                    <TableCell>{s.cliente}<div className="text-xs text-muted-foreground">{s.ciudad}</div></TableCell>
                    <TableCell><Estado valor={s.estado} /></TableCell>
                    <TableCell><div className="flex items-center gap-2"><div className="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${s.pd * 100}%`, background: s.pd > 0.3 ? "var(--chart-5)" : s.pd > 0.1 ? "var(--chart-3)" : "var(--chart-2)" }} /></div><span className="text-xs tabular-nums">{s.pdTexto}</span></div></TableCell>
                    <TableCell><Estado valor={s.segmento} /></TableCell>
                    <TableCell className="text-right tabular-nums">{s.perdidaEsperadaTexto}</TableCell>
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

function Operacional({ rol }: { rol: Rol }) {
  const { data, error } = useDatos<IncidenteVM[]>("/api/riesgos/incidentes", { intervaloMs: 10000 });
  const [f, setF] = useState({ categoria: "ERROR_PROCESO", descripcion: "", probabilidad: "3", impacto: "3", perdidaEstimada: "0", planTratamiento: "" });
  const { mensaje, enviando, ejecutar } = useAccion();
  const puedeRegistrar = rol === "OFICIAL_RIESGOS";
  if (!data) return <Cargando error={error} />;
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <Seccion titulo="Matriz de riesgo inherente" descripcion="Probabilidad × impacto de los eventos abiertos">
          <MatrizRiesgo puntos={data.filter((i) => i.estado !== "CERRADO").map((i) => ({ probabilidad: i.probabilidad, impacto: i.impacto, id: i.id }))} />
        </Seccion>
        {puedeRegistrar ? (
          <Seccion titulo="Registrar evento de riesgo operacional">
            <div className="flex flex-col gap-3">
              <Campo etiqueta="Categoría (Basilea)"><Selector value={f.categoria} onChange={set("categoria")} opciones={["FRAUDE_INTERNO", "FRAUDE_EXTERNO", "FALLA_TECNOLOGICA", "ERROR_PROCESO", "EVENTO_EXTERNO", "RELACIONES_LABORALES"].map((c) => ({ valor: c, texto: c.replace("_", " ").toLowerCase() }))} /></Campo>
              <Campo etiqueta="Descripción"><Input value={f.descripcion} onChange={(e) => set("descripcion")(e.target.value)} /></Campo>
              <div className="grid grid-cols-3 gap-2">
                <Campo etiqueta="Probabilidad 1-5"><Input type="number" min={1} max={5} value={f.probabilidad} onChange={(e) => set("probabilidad")(e.target.value)} /></Campo>
                <Campo etiqueta="Impacto 1-5"><Input type="number" min={1} max={5} value={f.impacto} onChange={(e) => set("impacto")(e.target.value)} /></Campo>
                <Campo etiqueta="Pérdida (COP)"><Input type="number" value={f.perdidaEstimada} onChange={(e) => set("perdidaEstimada")(e.target.value)} /></Campo>
              </div>
              <Campo etiqueta="Plan de tratamiento"><Input value={f.planTratamiento} onChange={(e) => set("planTratamiento")(e.target.value)} /></Campo>
              <Button disabled={enviando} onClick={() => ejecutar(() => api<IncidenteVM>("/api/riesgos/incidentes", { body: f }), (i) => `Incidente ${i.id} registrado con nivel ${i.nivel}`)}>Registrar</Button>
              <Mensaje mensaje={mensaje} />
            </div>
          </Seccion>
        ) : <Seccion titulo="Eventos de riesgo"><p className="text-sm text-muted-foreground">Las caídas simuladas en Infraestructura se registran automáticamente aquí como FALLA TECNOLÓGICA.</p></Seccion>}
      </div>
      <Seccion titulo="Registro de eventos (SARO)">
        {data.length === 0 ? <Vacio texto="Sin eventos." /> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Evento</TableHead><TableHead>Categoría</TableHead><TableHead>P × I</TableHead><TableHead>Nivel</TableHead><TableHead className="text-right">Pérdida</TableHead><TableHead>Estado</TableHead>{puedeRegistrar && <TableHead />}</TableRow></TableHeader>
              <TableBody>
                {data.map((i) => (
                  <TableRow key={i.id}>
                    <TableCell><div className="max-w-sm font-medium whitespace-normal">{i.descripcion}</div><div className="text-xs text-muted-foreground">{i.id} · {i.fecha} · {i.reportadoPor}</div>{i.plan && <div className="text-xs text-muted-foreground">Plan: {i.plan}</div>}</TableCell>
                    <TableCell className="text-xs">{i.categoria.replace("_", " ").toLowerCase()}</TableCell>
                    <TableCell className="tabular-nums">{i.probabilidad} × {i.impacto}</TableCell>
                    <TableCell><Estado valor={i.nivel} /></TableCell>
                    <TableCell className="text-right tabular-nums">{i.perdidaTexto}</TableCell>
                    <TableCell><Estado valor={i.estado} /></TableCell>
                    {puedeRegistrar && (
                      <TableCell>
                        <div className="flex gap-1">
                          {i.estado === "ABIERTO" && <Button size="xs" variant="outline" onClick={() => ejecutar(() => api(`/api/riesgos/incidentes/${i.id}`, { body: { estado: "EN_TRATAMIENTO" } }), () => "En tratamiento")}>Tratar</Button>}
                          {i.estado !== "CERRADO" && <Button size="xs" variant="outline" onClick={() => ejecutar(() => api(`/api/riesgos/incidentes/${i.id}`, { body: { estado: "CERRADO", planTratamiento: i.plan || "Control implementado" } }), () => "Incidente cerrado")}>Cerrar</Button>}
                        </div>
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
