"use client";
import Link from "next/link";
import { Smartphone } from "lucide-react";
import type { PosicionVM } from "@/adapters/presenters/ClientePresenter";
import { Cargando, Encabezado, Seccion, UC } from "../components/comunes";
import { FormularioCDT } from "../components/FormularioCDT";
import { DatosCliente, Expediente, FormularioNomina, FormularioTransferencia, RedencionCDT } from "../components/OperacionesCliente";
import { Posicion } from "../components/Posicion";
import { Button } from "../components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { useDatos } from "../hooks/useDatos";
import { FormularioSolicitud } from "./BandejaCreditos";
import { PagoCuota } from "./Caja";

/** Portal cliente (personas) y portal empresarial (corporativos). */
export function PortalCliente({ clienteId, corporativo }: { clienteId: string; corporativo: boolean }) {
  const { data, error } = useDatos<PosicionVM>(`/api/clientes/${clienteId}/posicion`);
  if (!data) return <Cargando error={error} />;
  const clave = data.movimientos[0]?.id ?? "0";
  return (
    <div>
      <Encabezado
        titulo={`Hola, ${data.cliente.nombre}`}
        descripcion={`${corporativo ? "Portal empresarial" : "Portal personas"} · ${data.cliente.documento} · ${data.cliente.ciudad}`}
        acciones={<Link href="/movil"><Button variant="outline"><Smartphone /> Abrir app móvil</Button></Link>}
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="order-2 xl:order-1"><Posicion posicion={data} /></div>
        <div className="order-1 flex flex-col gap-6 xl:sticky xl:top-6 xl:order-2 xl:self-start">
          <Seccion titulo="Transacciones" descripcion="Cada operación muestra su comprobante: registrada, validada, contabilizada y auditada">
            <Tabs defaultValue="transferir">
              <TabsList className="flex h-auto w-full flex-wrap">
                <TabsTrigger value="transferir">Transferir</TabsTrigger>
                <TabsTrigger value="pago">Pagar cuota</TabsTrigger>
                <TabsTrigger value="credito">Crédito</TabsTrigger>
                <TabsTrigger value="cdt">CDT</TabsTrigger>
                {corporativo && <TabsTrigger value="nomina">Nómina</TabsTrigger>}
                <TabsTrigger value="datos">Mis datos</TabsTrigger>
              </TabsList>
              <TabsContent value="transferir" className="pt-3"><p className="mb-2"><UC id="UC-010" /></p><FormularioTransferencia key={clave} posicion={data} /></TabsContent>
              <TabsContent value="pago" className="pt-3"><p className="mb-2"><UC id="UC-010" /></p><PagoCuota key={clave} posicion={data} alRegistrar={() => undefined} /></TabsContent>
              <TabsContent value="credito" className="pt-3"><p className="mb-2"><UC id="UC-006" /></p><FormularioSolicitud clienteId={clienteId} alCrear={() => undefined} /></TabsContent>
              <TabsContent value="cdt" className="flex flex-col gap-5 pt-3">
                <div><p className="mb-2 text-sm font-medium">Constituir <UC id="UC-004" /></p><FormularioCDT key={clave} clienteId={clienteId} cuentas={data.cuentas} permitirEfectivo={false} alCrear={() => undefined} /></div>
                <div className="border-t pt-4"><p className="mb-2 text-sm font-medium">Redimir / cancelar <UC id="UC-004" /></p><RedencionCDT key={clave} posicion={data} /></div>
              </TabsContent>
              {corporativo && <TabsContent value="nomina" className="pt-3"><p className="mb-2"><UC id="UC-010" /> Dispersión masiva</p><FormularioNomina posicion={data} /></TabsContent>}
              <TabsContent value="datos" className="flex flex-col gap-5 pt-3">
                <div><p className="mb-2 text-sm font-medium">Datos de contacto <UC id="UC-001" /></p><DatosCliente posicion={data} /></div>
                <div className="border-t pt-4"><p className="mb-2 text-sm font-medium">Mis documentos</p><Expediente clienteId={clienteId} /></div>
              </TabsContent>
            </Tabs>
          </Seccion>
        </div>
      </div>
    </div>
  );
}
