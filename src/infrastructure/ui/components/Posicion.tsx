"use client";
import { useState } from "react";
import type { PosicionVM } from "@/adapters/presenters/ClientePresenter";
import type { ResumenCuotasVM } from "@/adapters/presenters/CreditoPresenter";
import { Estado, Kpi, Seccion, Vacio } from "./comunes";
import { TablaCuotas } from "./TablaCuotas";
import { Button } from "./ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { api, copCompacto } from "../lib/api";
import { Dona, Linea } from "./graficos";

/** UC-005: posición consolidada (cuentas, CDT, créditos y movimientos). */
export function Posicion({ posicion }: { posicion: PosicionVM }) {
  const [cuotas, setCuotas] = useState<ResumenCuotasVM | null>(null);
  const verCuotas = async (id: string) => setCuotas(await api<ResumenCuotasVM>(`/api/creditos/${id}/cuotas`));

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titulo="Total ahorros e inversión" valor={<span className="text-xl">{posicion.totalCaptacionTexto}</span>} />
        <Kpi titulo="Deuda (saldo capital)" valor={<span className="text-xl">{posicion.totalDeudaTexto}</span>} />
        <Kpi titulo="Productos" valor={posicion.cuentas.length + posicion.cdts.length + posicion.creditos.length} detalle={`${posicion.cuentas.length} cuentas · ${posicion.cdts.length} CDT · ${posicion.creditos.length} créditos`} />
        <Kpi titulo="KYC" valor={<Estado valor={posicion.cliente.kycEstado} />} detalle={`Riesgo ${posicion.cliente.kycRiesgo}`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Seccion titulo="Composición del patrimonio con el banco">
          <Dona
            titulo="Activos"
            formato={copCompacto}
            datos={[
              ...posicion.cuentas.map((c) => ({ etiqueta: `${c.tipoTexto} ${c.numero.slice(-4)}`, valor: Math.max(0, c.saldo) })),
              { etiqueta: "CDT", valor: posicion.cdts.filter((c) => c.estado !== "REDIMIDO").reduce((s, c) => s + c.monto, 0) },
            ].filter((d) => d.valor > 0)}
          />
        </Seccion>
        <Seccion titulo="Evolución del saldo" descripcion={posicion.cuentas[0] ? `${posicion.cuentas[0].tipoTexto} ${posicion.cuentas[0].numero}` : undefined}>
          {(() => {
            const principal = posicion.cuentas[0]?.id;
            const serie = [...posicion.movimientos].reverse().filter((m) => m.cuentaId === principal && m.saldo !== null);
            return serie.length > 1
              ? <Linea formato={copCompacto} historico={serie.map((m) => ({ etiqueta: m.fecha.split(",")[0], valor: m.saldo as number }))} />
              : <Vacio texto="Aún no hay suficientes movimientos." />;
          })()}
        </Seccion>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {posicion.cuentas.map((c) => (
          <div key={c.id} className="rounded-xl border bg-card p-4">
            <p className="text-sm text-muted-foreground">{c.tipoTexto}</p>
            <p className="font-mono text-xs text-muted-foreground">N.º {c.numero}</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums">{c.saldoTexto}</p>
            <p className="text-xs text-muted-foreground">Disponible {c.disponibleTexto}{c.tipo === "CORRIENTE" ? ` · sobregiro ${c.cupoSobregiroTexto}` : ""}</p>
          </div>
        ))}
      </div>

      <Seccion titulo="CDT">
        {posicion.cdts.length === 0 ? <Vacio texto="Sin CDT vigentes." /> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Número</TableHead><TableHead className="text-right">Monto</TableHead><TableHead>Plazo / tasa</TableHead><TableHead className="text-right">Interés</TableHead><TableHead>Vence</TableHead><TableHead>Estado</TableHead></TableRow></TableHeader>
              <TableBody>
                {posicion.cdts.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono text-xs">{c.numero}</TableCell><TableCell className="text-right tabular-nums">{c.montoTexto}</TableCell>
                    <TableCell>{c.plazoDias} días · {c.tasaTexto}</TableCell><TableCell className="text-right tabular-nums">{c.interesTexto}</TableCell>
                    <TableCell>{c.fechaVencimiento}</TableCell><TableCell><Estado valor={c.estado} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Seccion>

      <Seccion titulo="Créditos">
        {posicion.creditos.length === 0 ? <Vacio texto="Sin créditos." /> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Crédito</TableHead><TableHead className="text-right">Monto</TableHead><TableHead className="text-right">Cuota</TableHead><TableHead className="text-right">Saldo</TableHead><TableHead>Estado</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody>
                {posicion.creditos.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell><div className="font-medium">{c.tipoTexto}</div><div className="text-xs text-muted-foreground">{c.id} · {c.plazoMeses} meses · {c.tasaTexto}</div></TableCell>
                    <TableCell className="text-right tabular-nums">{c.montoTexto}</TableCell><TableCell className="text-right tabular-nums">{c.valorCuotaTexto}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.saldoCapitalTexto}</TableCell><TableCell><Estado valor={c.estado} /></TableCell>
                    <TableCell>{(c.estado === "DESEMBOLSADO" || c.estado === "CANCELADO") && <Button size="sm" variant="outline" onClick={() => verCuotas(c.id)}>Cuotas</Button>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {cuotas && <div className="mt-4"><p className="mb-2 text-sm font-medium">Tabla de amortización {cuotas.credito.id}</p><TablaCuotas resumen={cuotas} /></div>}
      </Seccion>

      <Seccion titulo="Movimientos recientes" descripcion="Últimos 50 movimientos de todas sus cuentas y productos">
        {posicion.movimientos.length === 0 ? <Vacio texto="Sin movimientos." /> : (
          <div className="max-h-[28rem] overflow-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>Descripción</TableHead><TableHead>Canal</TableHead><TableHead className="text-right">Valor</TableHead><TableHead className="text-right">Saldo</TableHead></TableRow></TableHeader>
              <TableBody>
                {posicion.movimientos.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="whitespace-nowrap text-xs">{m.fecha}</TableCell>
                    <TableCell><div>{m.tipoTexto}</div><div className="text-xs text-muted-foreground">{m.descripcion}</div></TableCell>
                    <TableCell className="text-xs">{m.canal}</TableCell>
                    <TableCell className={`text-right tabular-nums ${m.naturaleza === "DEBITO" ? "text-red-600" : "text-emerald-700"}`}>{m.montoTexto}</TableCell>
                    <TableCell className="text-right tabular-nums text-xs">{m.saldoTexto}</TableCell>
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
