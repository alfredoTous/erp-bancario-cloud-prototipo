import { beforeEach, describe, expect, it } from "vitest";
import { crearContenedor, Contenedor } from "@/infrastructure/contenedor";
import { DatosCliente } from "@/domain/Cliente";
import { Actor } from "@/domain/Usuario";

const asesor: Actor = { usuario: "asesor.test", rol: "ASESOR_COMERCIAL" };
const analista: Actor = { usuario: "analista.test", rol: "ANALISTA_CREDITO" };
const gerente: Actor = { usuario: "gerente.test", rol: "GERENTE_OFICINA" };
const cajero: Actor = { usuario: "cajero.test", rol: "CAJERO" };

const datos = (doc: string, ingresos = 8_000_000): DatosCliente => ({
  tipo: "NATURAL", documento: doc, nombre: "Cliente Prueba", ciudad: "Cali", email: "p@x.co", telefono: "300",
  ingresosMensuales: ingresos, actividadEconomica: "Empleado", origenFondos: "Salario",
});

let c: Contenedor;
beforeEach(() => {
  c = crearContenedor();
});

async function clienteConCuenta(doc = "1000000001", saldo = 2_000_000, ingresos?: number) {
  const cliente = await c.casos.registrarCliente.ejecutar(datos(doc, ingresos), asesor);
  const cuenta = await c.casos.abrirCuenta.ejecutar({ clienteId: cliente.id, tipo: "AHORRO", montoInicial: saldo }, asesor);
  return { cliente, cuenta };
}

describe("UC-002/003 AbrirCuenta", () => {
  it("registra, contabiliza, publica evento y audita", async () => {
    const { cuenta } = await clienteConCuenta();
    expect(cuenta.saldo).toBe(2_000_000);
    const asientos = await c.d.contabilidad.listarAsientos();
    expect(asientos).toHaveLength(1);
    expect(asientos[0].cuadra).toBe(true);
    const eventos = await c.d.dataLake.listarEventos();
    expect(eventos.map((e) => e.topico)).toEqual(["cliente.registrado", "cuenta.abierta"]);
    const auditoria = await c.d.auditoria.listar();
    expect(auditoria.map((a) => a.operacion)).toContain("UC-002 AbrirCuentaAhorro");
    expect((await c.d.cloud.listarNotificaciones()).length).toBeGreaterThan(0);
  });

  it("no abre cuenta a un cliente con KYC pendiente", async () => {
    const cliente = await c.casos.registrarCliente.ejecutar({ ...datos("1000000002"), origenFondos: "" }, asesor);
    await expect(c.casos.abrirCuenta.ejecutar({ clienteId: cliente.id, tipo: "AHORRO", montoInicial: 50_000 }, asesor)).rejects.toThrow(/KYC/);
    const fallos = (await c.d.auditoria.listar()).filter((a) => a.resultado === "FALLO");
    expect(fallos).toHaveLength(1);
  });
});

describe("UC-004 ConstituirCDT", () => {
  it("debita la cuenta y no permite dejar saldo negativo", async () => {
    const { cliente, cuenta } = await clienteConCuenta("1000000003", 3_000_000);
    await c.casos.constituirCDT.ejecutar({ clienteId: cliente.id, monto: 2_000_000, plazoDias: 90, cuentaOrigenId: cuenta.id }, asesor);
    expect(cuenta.saldo).toBe(1_000_000);
    await expect(c.casos.constituirCDT.ejecutar({ clienteId: cliente.id, monto: 1_500_000, plazoDias: 90, cuentaOrigenId: cuenta.id }, asesor)).rejects.toThrow(/Fondos insuficientes/);
    expect(await c.d.core.cdtsDeCliente(cliente.id)).toHaveLength(1);
  });
});

describe("Flujo de crédito UC-006 -> UC-010", () => {
  it("solicita, aprueba, desembolsa, consulta cuotas y paga", async () => {
    const { cliente, cuenta } = await clienteConCuenta("1000000004", 1_000_000);
    const { credito, evaluacion } = await c.casos.solicitarCredito.ejecutar({ clienteId: cliente.id, tipo: "LIBRE_INVERSION", monto: 10_000_000, plazoMeses: 24 }, asesor);
    expect(evaluacion.recomendacion).toBe("APROBAR");
    await c.casos.aprobarCredito.ejecutar({ creditoId: credito.id, decision: "APROBAR" }, analista);
    await c.casos.desembolsarCredito.ejecutar({ creditoId: credito.id, cuentaDestinoId: cuenta.id }, analista);
    expect(cuenta.saldo).toBe(11_000_000);

    const resumen = await c.casos.administrarCuotas.ejecutar(credito.id, analista);
    expect(resumen.pendientes).toBe(24);

    const pago = await c.casos.gestionarPago.ejecutar({ tipo: "PAGO_CUOTA", creditoId: credito.id, origen: "CUENTA", cuentaId: cuenta.id }, cajero);
    expect(pago.asiento.cuadra).toBe(true);
    expect(cuenta.saldo).toBe(11_000_000 - credito.valorCuota);
    expect(credito.saldoCapital).toBeLessThan(10_000_000);

    const topicos = (await c.d.dataLake.listarEventos()).map((e) => e.topico);
    expect(topicos).toEqual(expect.arrayContaining(["credito.solicitado", "credito.aprobado", "credito.desembolsado", "pago.registrado"]));
    expect((await c.d.contabilidad.balanceComprobacion()).cuadra).toBe(true);
  });

  it("aplica atribuciones: el analista no aprueba más de 100 millones, el gerente sí", async () => {
    const { cliente } = await clienteConCuenta("1000000005", 1_000_000, 40_000_000);
    const { credito } = await c.casos.solicitarCredito.ejecutar({ clienteId: cliente.id, tipo: "LIBRE_INVERSION", monto: 120_000_000, plazoMeses: 60 }, asesor);
    await expect(c.casos.aprobarCredito.ejecutar({ creditoId: credito.id, decision: "APROBAR" }, analista)).rejects.toThrow(/excede su atribución/);
    expect(credito.estado).toBe("SOLICITADO");
    await c.casos.aprobarCredito.ejecutar({ creditoId: credito.id, decision: "APROBAR" }, gerente);
    expect(credito.estado).toBe("APROBADO");
  });

  it("no aprueba un crédito con score insuficiente", async () => {
    const { cliente } = await clienteConCuenta("1000000006", 1_000_000, 1_500_000);
    const { credito } = await c.casos.solicitarCredito.ejecutar({ clienteId: cliente.id, tipo: "LIBRE_INVERSION", monto: 40_000_000, plazoMeses: 24 }, asesor);
    await expect(c.casos.aprobarCredito.ejecutar({ creditoId: credito.id, decision: "APROBAR" }, gerente)).rejects.toThrow(/Score/);
  });

  it("el pago de cuota sin fondos falla sin afectar el crédito", async () => {
    const { cliente, cuenta } = await clienteConCuenta("1000000007", 10_000);
    const { credito } = await c.casos.solicitarCredito.ejecutar({ clienteId: cliente.id, tipo: "EDUCATIVO", monto: 5_000_000, plazoMeses: 12 }, asesor);
    await c.casos.aprobarCredito.ejecutar({ creditoId: credito.id, decision: "APROBAR" }, analista);
    await c.casos.desembolsarCredito.ejecutar({ creditoId: credito.id, cuentaDestinoId: cuenta.id }, analista);
    await c.casos.gestionarPago.ejecutar({ tipo: "RETIRO", cuentaId: cuenta.id, monto: 5_000_000 }, cajero);
    await expect(c.casos.gestionarPago.ejecutar({ tipo: "PAGO_CUOTA", creditoId: credito.id, origen: "CUENTA", cuentaId: cuenta.id }, cajero)).rejects.toThrow(/Fondos insuficientes/);
    expect(credito.cuotas.every((q) => !q.pagada)).toBe(true);
  });
});

describe("UC-010 GestionarPago y AML", () => {
  it("un recaudo mayor a 10 millones genera alerta AML y evento alerta.aml", async () => {
    const { cuenta } = await clienteConCuenta("1000000008");
    const r = await c.casos.gestionarPago.ejecutar({ tipo: "RECAUDO", cuentaId: cuenta.id, monto: 12_000_000 }, cajero);
    expect(r.alertas).toBeGreaterThanOrEqual(1);
    expect((await c.d.riesgos.listarAlertas()).some((a) => a.tipo === "AML_UMBRAL")).toBe(true);
    expect((await c.d.dataLake.listarEventos()).some((e) => e.topico === "alerta.aml")).toBe(true);
  });
});

describe("Seguridad por propietario", () => {
  it("un cliente no puede consultar productos de otro cliente", async () => {
    const { cliente } = await clienteConCuenta("1000000009");
    const intruso: Actor = { usuario: "otro", rol: "CLIENTE_PERSONAL", clienteId: "CLI-99999" };
    await expect(c.casos.consultarSaldos.ejecutar(cliente.id, intruso)).rejects.toThrow(/otro cliente/);
  });

  it("un cliente no puede hacer retiros en efectivo por canal digital", async () => {
    const { cliente, cuenta } = await clienteConCuenta("1000000010");
    const propio: Actor = { usuario: "yo", rol: "CLIENTE_PERSONAL", clienteId: cliente.id };
    await expect(c.casos.gestionarPago.ejecutar({ tipo: "RETIRO", cuentaId: cuenta.id, monto: 1_000 }, propio)).rejects.toThrow(/solo se realizan en caja/);
  });
});
