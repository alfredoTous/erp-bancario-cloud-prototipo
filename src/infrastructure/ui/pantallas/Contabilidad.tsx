"use client";
import { useState } from "react";
import { Download, Plus, Trash2 } from "lucide-react";
import { Rol } from "@/domain/Usuario";
import { Campo, Mensaje, Selector, UC } from "../components/comunes";
import { Button } from "../components/ui/button";
import { useAccion } from "../hooks/useDatos";
import { api, cop, descargarCSV } from "../lib/api";
import { Cargando, Encabezado, Estado, Kpi, Seccion } from "../components/comunes";
import { Input } from "../components/ui/input";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { useDatos } from "../hooks/useDatos";

interface Libro {
  asientos: { id: string; fecha: string; descripcion: string; referencia: string; cuadra: boolean; totalTexto: string; lineas: { cuenta: string; debitoTexto: string; creditoTexto: string }[] }[];
  balance: { cuadra: boolean; totalDebitosTexto: string; totalCreditosTexto: string; filas: { codigo: string; nombre: string; debitosTexto: string; creditosTexto: string; saldoDeudorTexto: string; saldoAcreedorTexto: string }[] };
}

/** Libro diario de partida doble y balance de comprobación. */
export function Contabilidad({ rol }: { rol: Rol }) {
  const { data, error } = useDatos<Libro>("/api/contabilidad");
  const [q, setQ] = useState("");
  if (!data) return <Cargando error={error} />;
  const asientos = data.asientos.filter((a) => !q || `${a.id} ${a.descripcion} ${a.referencia}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <Encabezado titulo="Contabilidad bancaria" descripcion="Cada operación genera su asiento en el caso de uso; ContabilidadPublisher lo contabiliza al consumir el evento del bus." acciones={<div className="flex items-center gap-2"><UC id="UC-012" /><Button variant="outline" onClick={() => descargarCSV("balance-comprobacion", ["Cuenta", "Nombre", "Débitos", "Créditos", "Saldo deudor", "Saldo acreedor"], data.balance.filas.map((f) => [f.codigo, f.nombre, f.debitosTexto, f.creditosTexto, f.saldoDeudorTexto, f.saldoAcreedorTexto]))}><Download /> Balance CSV</Button></div>} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Asientos" valor={data.asientos.length} />
        <Kpi titulo="Total débitos" valor={<span className="text-lg">{data.balance.totalDebitosTexto}</span>} />
        <Kpi titulo="Total créditos" valor={<span className="text-lg">{data.balance.totalCreditosTexto}</span>} />
        <Kpi titulo="Balance" valor={<Estado valor={data.balance.cuadra ? "EXITO" : "FALLO"} texto={data.balance.cuadra ? "Cuadrado" : "Descuadrado"} />} />
      </div>
      <Tabs defaultValue="balance">
        <TabsList className="flex h-auto flex-wrap">
          <TabsTrigger value="balance">Balance de comprobación</TabsTrigger>
          <TabsTrigger value="estados">Estados financieros</TabsTrigger>
          <TabsTrigger value="libro">Libro diario</TabsTrigger>
          {rol === "DIRECTOR_FINANCIERO" && <TabsTrigger value="ajuste">Asiento de ajuste</TabsTrigger>}
        </TabsList>
        <TabsContent value="estados" className="pt-4"><EstadosFinancieros /></TabsContent>
        {rol === "DIRECTOR_FINANCIERO" && <TabsContent value="ajuste" className="pt-4"><AsientoManual /></TabsContent>}
        <TabsContent value="balance" className="pt-4">
          <Seccion titulo="Balance de comprobación" descripcion="Sumas y saldos por cuenta del PUC">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader><TableRow><TableHead>Cuenta</TableHead><TableHead className="text-right">Débitos</TableHead><TableHead className="text-right">Créditos</TableHead><TableHead className="text-right">Saldo deudor</TableHead><TableHead className="text-right">Saldo acreedor</TableHead></TableRow></TableHeader>
                <TableBody>
                  {data.balance.filas.map((f) => (
                    <TableRow key={f.codigo}>
                      <TableCell><span className="font-mono text-xs">{f.codigo}</span> {f.nombre}</TableCell>
                      <TableCell className="text-right tabular-nums">{f.debitosTexto}</TableCell><TableCell className="text-right tabular-nums">{f.creditosTexto}</TableCell>
                      <TableCell className="text-right tabular-nums">{f.saldoDeudorTexto}</TableCell><TableCell className="text-right tabular-nums">{f.saldoAcreedorTexto}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow><TableCell>Totales</TableCell><TableCell className="text-right tabular-nums">{data.balance.totalDebitosTexto}</TableCell><TableCell className="text-right tabular-nums">{data.balance.totalCreditosTexto}</TableCell><TableCell colSpan={2} /></TableRow>
                </TableFooter>
              </Table>
            </div>
          </Seccion>
        </TabsContent>
        <TabsContent value="libro" className="pt-4">
          <Seccion titulo="Libro diario" accion={<Input className="w-56" placeholder="Filtrar…" value={q} onChange={(e) => setQ(e.target.value)} />}>
            <div className="flex max-h-[40rem] flex-col gap-3 overflow-y-auto">
              {asientos.slice(0, 200).map((a) => (
                <div key={a.id} className="rounded-lg border">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/50 px-3 py-2 text-sm">
                    <span><strong>{a.id}</strong> · {a.descripcion}</span>
                    <span className="text-xs text-muted-foreground">{a.fecha} · ref {a.referencia}</span>
                  </div>
                  <Table>
                    <TableBody>
                      {a.lineas.map((l, i) => (
                        <TableRow key={i}>
                          <TableCell className={l.creditoTexto ? "pl-8" : ""}>{l.cuenta}</TableCell>
                          <TableCell className="w-40 text-right tabular-nums">{l.debitoTexto}</TableCell>
                          <TableCell className="w-40 text-right tabular-nums">{l.creditoTexto}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ))}
            </div>
          </Seccion>
        </TabsContent>
      </Tabs>
    </div>
  );
}

interface Linea { codigo: string; nombre: string; valor: number; valorTexto: string }
interface EstadosVM {
  fechaCorte: string; activos: Linea[]; pasivos: Linea[]; patrimonio: Linea[]; ingresos: Linea[]; gastos: Linea[]; contingentes: Linea[];
  totalActivosTexto: string; totalPasivosTexto: string; totalPatrimonioTexto: string; totalIngresosTexto: string; totalGastosTexto: string;
  utilidad: number; utilidadTexto: string; pasivoMasPatrimonioTexto: string; ecuacionCuadra: boolean; indicadores: { nombre: string; valor: string }[];
}

function Bloque({ titulo, lineas, total }: { titulo: string; lineas: Linea[]; total?: string }) {
  return (
    <div className="mb-3">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{titulo}</p>
      <ul className="text-sm">
        {lineas.map((l) => <li key={l.codigo} className="flex justify-between gap-2 border-b border-dashed py-1"><span><span className="font-mono text-xs text-muted-foreground">{l.codigo}</span> {l.nombre}</span><span className={`tabular-nums ${l.valor < 0 ? "text-red-600" : ""}`}>{l.valorTexto}</span></li>)}
      </ul>
      {total && <p className="mt-1 flex justify-between text-sm font-semibold"><span>Total {titulo.toLowerCase()}</span><span className="tabular-nums">{total}</span></p>}
    </div>
  );
}

/** UC-012: Balance general, estado de resultados e indicadores. */
function EstadosFinancieros() {
  const { data, error } = useDatos<EstadosVM>("/api/contabilidad/estados");
  if (!data) return <Cargando error={error} />;
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {data.indicadores.map((i) => <Kpi key={i.nombre} titulo={i.nombre} valor={i.valor} />)}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Seccion titulo="Balance general" descripcion={`Corte ${data.fechaCorte}`} accion={<Estado valor={data.ecuacionCuadra ? "EXITO" : "FALLO"} texto={data.ecuacionCuadra ? "A = P + Pat" : "Descuadre"} />}>
          <Bloque titulo="Activos" lineas={data.activos} total={data.totalActivosTexto} />
          <Bloque titulo="Pasivos" lineas={data.pasivos} total={data.totalPasivosTexto} />
          <Bloque titulo="Patrimonio" lineas={[...data.patrimonio, { codigo: "3605", nombre: "Utilidad del ejercicio", valor: data.utilidad, valorTexto: data.utilidadTexto }]} />
          <p className="flex justify-between border-t pt-2 text-sm font-semibold"><span>Pasivo + patrimonio</span><span className="tabular-nums">{data.pasivoMasPatrimonioTexto}</span></p>
        </Seccion>
        <div className="flex flex-col gap-6">
          <Seccion titulo="Estado de resultados">
            <Bloque titulo="Ingresos" lineas={data.ingresos} total={data.totalIngresosTexto} />
            <Bloque titulo="Gastos" lineas={data.gastos} total={data.totalGastosTexto} />
            <p className={`flex justify-between border-t pt-2 text-base font-semibold ${data.utilidad < 0 ? "text-red-600" : "text-emerald-700"}`}><span>{data.utilidad < 0 ? "Pérdida" : "Utilidad"} del ejercicio</span><span className="tabular-nums">{data.utilidadTexto}</span></p>
          </Seccion>
          <Seccion titulo="Cuentas contingentes (fuera de balance)">
            <Bloque titulo="Contingentes" lineas={data.contingentes} />
          </Seccion>
        </div>
      </div>
    </div>
  );
}

/** UC-012: asiento manual de ajuste (solo director financiero). */
function AsientoManual() {
  const { data: catalogo } = useDatos<{ codigo: string; nombre: string }[]>("/api/contabilidad/catalogo");
  const [descripcion, setDescripcion] = useState("");
  const [lineas, setLineas] = useState([{ codigoCuenta: "5195", debito: "", credito: "" }, { codigoCuenta: "1105", debito: "", credito: "" }]);
  const { mensaje, enviando, ejecutar } = useAccion();
  const deb = lineas.reduce((s, l) => s + (Number(l.debito) || 0), 0);
  const cre = lineas.reduce((s, l) => s + (Number(l.credito) || 0), 0);
  const set = (i: number, k: "codigoCuenta" | "debito" | "credito", v: string) => setLineas((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  return (
    <Seccion titulo="Asiento manual de ajuste" descripcion="Partida doble obligatoria: el dominio rechaza asientos descuadrados">
      <div className="flex flex-col gap-3">
        <Campo etiqueta="Descripción"><Input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Ej. Reclasificación de gastos de papelería" /></Campo>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader><TableRow><TableHead>Cuenta PUC</TableHead><TableHead className="w-40">Débito</TableHead><TableHead className="w-40">Crédito</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {lineas.map((l, i) => (
                <TableRow key={i}>
                  <TableCell><Selector value={l.codigoCuenta} onChange={(v) => set(i, "codigoCuenta", v)} opciones={(catalogo ?? []).map((c) => ({ valor: c.codigo, texto: `${c.codigo} ${c.nombre}` }))} /></TableCell>
                  <TableCell><Input type="number" value={l.debito} onChange={(e) => set(i, "debito", e.target.value)} /></TableCell>
                  <TableCell><Input type="number" value={l.credito} onChange={(e) => set(i, "credito", e.target.value)} /></TableCell>
                  <TableCell><Button size="icon-sm" variant="ghost" aria-label="Quitar" onClick={() => setLineas((ls) => ls.filter((_, j) => j !== i))} disabled={lineas.length <= 2}><Trash2 /></Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow><TableCell>Totales</TableCell><TableCell className="tabular-nums">{cop(deb)}</TableCell><TableCell className="tabular-nums">{cop(cre)}</TableCell><TableCell>{deb === cre && deb > 0 ? <Estado valor="EXITO" texto="Cuadra" /> : <Estado valor="FALLO" texto="No cuadra" />}</TableCell></TableRow>
            </TableFooter>
          </Table>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setLineas((ls) => [...ls, { codigoCuenta: "1105", debito: "", credito: "" }])}><Plus /> Línea</Button>
          <Button disabled={enviando} onClick={() => ejecutar(() => api<{ id: string }>("/api/contabilidad/asientos", { body: { descripcion, lineas } }), (a) => `Asiento ${a.id} registrado y publicado como contabilidad.ajuste`)}>Registrar ajuste</Button>
        </div>
        <Mensaje mensaje={mensaje} />
      </div>
    </Seccion>
  );
}
