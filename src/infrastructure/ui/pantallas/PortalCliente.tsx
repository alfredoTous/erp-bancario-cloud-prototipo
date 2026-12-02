"use client";
import type { PosicionVM } from "@/adapters/presenters/ClientePresenter";
import { Cargando, Encabezado, Seccion } from "../components/comunes";
import { FormularioCDT } from "../components/FormularioCDT";
import { Posicion } from "../components/Posicion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { useDatos } from "../hooks/useDatos";
import { FormularioSolicitud } from "./BandejaCreditos";
import { PagoCuota } from "./Caja";

/** Portal cliente (personal y empresarial). En móvil se muestra en una sola columna. */
export function PortalCliente({ clienteId, corporativo }: { clienteId: string; corporativo: boolean }) {
  const { data, error, recargar } = useDatos<PosicionVM>(`/api/clientes/${clienteId}/posicion`);
  if (!data) return <Cargando error={error} />;
  return (
    <div>
      <Encabezado titulo={`Hola, ${data.cliente.nombre}`} descripcion={`${corporativo ? "Portal empresarial" : "Portal personas"} · ${data.cliente.documento} · ${data.cliente.ciudad}`} />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Posicion posicion={data} />
        <div className="flex flex-col gap-6 xl:sticky xl:top-6 xl:self-start">
          <Seccion titulo="Transacciones">
            <Tabs defaultValue="pago">
              <TabsList className="w-full">
                <TabsTrigger value="pago">Pagar cuota</TabsTrigger>
                <TabsTrigger value="credito">Crédito</TabsTrigger>
                <TabsTrigger value="cdt">CDT</TabsTrigger>
              </TabsList>
              <TabsContent value="pago" className="pt-3"><PagoCuota key={data.movimientos[0]?.id} posicion={data} alRegistrar={() => void recargar()} /></TabsContent>
              <TabsContent value="credito" className="pt-3"><FormularioSolicitud clienteId={clienteId} alCrear={() => void recargar()} /></TabsContent>
              <TabsContent value="cdt" className="pt-3"><FormularioCDT clienteId={clienteId} cuentas={data.cuentas} permitirEfectivo={false} alCrear={() => void recargar()} /></TabsContent>
            </Tabs>
          </Seccion>
        </div>
      </div>
    </div>
  );
}
