"use client";
import type { ResumenCuotasVM } from "@/adapters/presenters/CreditoPresenter";
import { Estado, Kpi } from "./comunes";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";

/** Tabla de amortización (UC-009). */
export function TablaCuotas({ resumen }: { resumen: ResumenCuotasVM }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Kpi titulo="Pagadas" valor={resumen.pagadas} />
        <Kpi titulo="Pendientes" valor={resumen.pendientes} />
        <Kpi titulo="Vencidas" valor={<span className={resumen.vencidas ? "text-red-600" : ""}>{resumen.vencidas}</span>} />
        <Kpi titulo="Saldo capital" valor={<span className="text-lg">{resumen.saldoCapitalTexto}</span>} />
      </div>
      <div className="max-h-80 overflow-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>#</TableHead><TableHead>Vence</TableHead><TableHead className="text-right">Cuota</TableHead>
              <TableHead className="text-right">Capital</TableHead><TableHead className="text-right">Interés</TableHead>
              <TableHead className="text-right">Saldo</TableHead><TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {resumen.cuotas.map((q) => (
              <TableRow key={q.numero}>
                <TableCell>{q.numero}</TableCell><TableCell>{q.vence}</TableCell>
                <TableCell className="text-right tabular-nums">{q.valorTexto}</TableCell>
                <TableCell className="text-right tabular-nums">{q.capitalTexto}</TableCell>
                <TableCell className="text-right tabular-nums">{q.interesTexto}</TableCell>
                <TableCell className="text-right tabular-nums">{q.saldoTexto}</TableCell>
                <TableCell><Estado valor={q.estado} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
