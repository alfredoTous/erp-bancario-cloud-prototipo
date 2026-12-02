"use client";
import { useState } from "react";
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
export function Contabilidad() {
  const { data, error } = useDatos<Libro>("/api/contabilidad");
  const [q, setQ] = useState("");
  if (!data) return <Cargando error={error} />;
  const asientos = data.asientos.filter((a) => !q || `${a.id} ${a.descripcion} ${a.referencia}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <Encabezado titulo="Contabilidad" descripcion="Cada operación genera su asiento en el caso de uso; ContabilidadPublisher lo contabiliza al consumir el evento del bus." />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Asientos" valor={data.asientos.length} />
        <Kpi titulo="Total débitos" valor={<span className="text-lg">{data.balance.totalDebitosTexto}</span>} />
        <Kpi titulo="Total créditos" valor={<span className="text-lg">{data.balance.totalCreditosTexto}</span>} />
        <Kpi titulo="Balance" valor={<Estado valor={data.balance.cuadra ? "EXITO" : "FALLO"} texto={data.balance.cuadra ? "Cuadrado" : "Descuadrado"} />} />
      </div>
      <Tabs defaultValue="balance">
        <TabsList>
          <TabsTrigger value="balance">Balance de comprobación</TabsTrigger>
          <TabsTrigger value="libro">Libro diario</TabsTrigger>
        </TabsList>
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
