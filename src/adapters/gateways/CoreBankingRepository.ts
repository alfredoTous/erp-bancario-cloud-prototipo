import type { ICoreBanking } from "@/application/puertos";
import { CDT } from "@/domain/CDT";
import { Cliente } from "@/domain/Cliente";
import { Credito } from "@/domain/Credito";
import { Cuenta } from "@/domain/Cuenta";
import { Transaccion } from "@/domain/Transaccion";
import { GestionCobranza } from "@/domain/GestionCobranza";

/**
 * Adaptador de salida del Core Banking. Repositorio en memoria que respeta el contrato
 * de ICoreBanking; se puede reemplazar por uno sobre un RDBMS sin tocar dominio ni casos de uso.
 */
export class CoreBankingRepository implements ICoreBanking {
  private clientes = new Map<string, Cliente>();
  private cuentas = new Map<string, Cuenta>();
  private cdts = new Map<string, CDT>();
  private creditos = new Map<string, Credito>();
  private transacciones: Transaccion[] = [];
  private gestiones: GestionCobranza[] = [];

  async guardarCliente(c: Cliente) { this.clientes.set(c.id, c); }
  async obtenerCliente(id: string) { return this.clientes.get(id) ?? null; }
  async buscarClientePorDocumento(documento: string) { return [...this.clientes.values()].find((c) => c.documento === documento) ?? null; }
  async listarClientes() { return [...this.clientes.values()]; }

  async guardarCuenta(c: Cuenta) { this.cuentas.set(c.id, c); }
  async obtenerCuenta(id: string) { return this.cuentas.get(id) ?? [...this.cuentas.values()].find((c) => c.numero === id) ?? null; }
  async cuentasDeCliente(clienteId: string) { return [...this.cuentas.values()].filter((c) => c.clienteId === clienteId); }
  async listarCuentas() { return [...this.cuentas.values()]; }

  async guardarCDT(c: CDT) { this.cdts.set(c.id, c); }
  async cdtsDeCliente(clienteId: string) { return [...this.cdts.values()].filter((c) => c.clienteId === clienteId); }
  async listarCDTs() { return [...this.cdts.values()]; }
  async obtenerCDT(id: string) { return this.cdts.get(id) ?? [...this.cdts.values()].find((c) => c.numero === id) ?? null; }

  async guardarCredito(c: Credito) { this.creditos.set(c.id, c); }
  async obtenerCredito(id: string) { return this.creditos.get(id) ?? null; }
  async creditosDeCliente(clienteId: string) { return [...this.creditos.values()].filter((c) => c.clienteId === clienteId); }
  async listarCreditos() { return [...this.creditos.values()]; }

  async registrarTransaccion(tx: Transaccion) { this.transacciones.push(tx); }
  async transaccionesDeCliente(clienteId: string) { return this.transacciones.filter((t) => t.clienteId === clienteId); }
  async listarTransacciones() { return [...this.transacciones]; }

  async guardarGestionCobranza(g: GestionCobranza) { this.gestiones.push(g); }
  async listarGestionesCobranza(creditoId?: string) { return this.gestiones.filter((g) => !creditoId || g.creditoId === creditoId); }
}
