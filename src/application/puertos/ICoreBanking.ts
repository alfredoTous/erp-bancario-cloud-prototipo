import { CDT } from "@/domain/CDT";
import { Cliente } from "@/domain/Cliente";
import { Credito } from "@/domain/Credito";
import { Cuenta } from "@/domain/Cuenta";
import { Transaccion } from "@/domain/Transaccion";
import { GestionCobranza } from "@/domain/GestionCobranza";

/** Puerto del Core Banking transaccional: núcleo de captación y colocación. */
export interface ICoreBanking {
  guardarCliente(cliente: Cliente): Promise<void>;
  obtenerCliente(id: string): Promise<Cliente | null>;
  buscarClientePorDocumento(documento: string): Promise<Cliente | null>;
  listarClientes(): Promise<Cliente[]>;

  guardarCuenta(cuenta: Cuenta): Promise<void>;
  obtenerCuenta(id: string): Promise<Cuenta | null>;
  cuentasDeCliente(clienteId: string): Promise<Cuenta[]>;
  listarCuentas(): Promise<Cuenta[]>;

  guardarCDT(cdt: CDT): Promise<void>;
  cdtsDeCliente(clienteId: string): Promise<CDT[]>;
  obtenerCDT(id: string): Promise<CDT | null>;
  listarCDTs(): Promise<CDT[]>;

  guardarCredito(credito: Credito): Promise<void>;
  obtenerCredito(id: string): Promise<Credito | null>;
  creditosDeCliente(clienteId: string): Promise<Credito[]>;
  listarCreditos(): Promise<Credito[]>;

  registrarTransaccion(tx: Transaccion): Promise<void>;
  transaccionesDeCliente(clienteId: string): Promise<Transaccion[]>;
  listarTransacciones(): Promise<Transaccion[]>;

  guardarGestionCobranza(g: GestionCobranza): Promise<void>;
  listarGestionesCobranza(creditoId?: string): Promise<GestionCobranza[]>;
}
