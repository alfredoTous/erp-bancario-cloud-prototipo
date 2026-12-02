import { beforeEach, describe, expect, it } from "vitest";
import { crearContenedor, Contenedor } from "@/infrastructure/contenedor";
import { DatosCliente } from "@/domain/Cliente";
import { Actor } from "@/domain/Usuario";
import { UsuarioSistema } from "@/domain/UsuarioSistema";
import { Asiento } from "@/domain/Asiento";
import { PUC } from "@/domain/PlanDeCuentas";

const asesor: Actor = { usuario: "asesor.test", rol: "ASESOR_COMERCIAL" };
const analista: Actor = { usuario: "analista.test", rol: "ANALISTA_CREDITO" };
const director: Actor = { usuario: "director.test", rol: "DIRECTOR_FINANCIERO" };
const seguridad: Actor = { usuario: "seguridad.test", rol: "OFICIAL_SEGURIDAD" };
const ti: Actor = { usuario: "ti.test", rol: "ADMIN_TI" };

const datos = (doc: string, tipo: "NATURAL" | "JURIDICA" = "NATURAL"): DatosCliente => ({
  tipo, documento: tipo === "NATURAL" ? doc : `${doc}-1`, nombre: `Cliente ${doc}`, ciudad: "Medellín", email: "p@x.co", telefono: "300",
  ingresosMensuales: 9_000_000, actividadEconomica: "Empleado", origenFondos: "Salario",
});

let c: Contenedor;
beforeEach(() => {
  c = crearContenedor();
});

async function conCuenta(doc: string, saldo: number, tipo: "AHORRO" | "CORRIENTE" = "AHORRO", juridica = false) {
  const cliente = await c.casos.registrarCliente.ejecutar(datos(doc, juridica ? "JURIDICA" : "NATURAL"), asesor);
  const cuenta = await c.casos.abrirCuenta.ejecutar({ clienteId: cliente.id, tipo, montoInicial: saldo, cupoSobregiro: 0 }, asesor);
  const actor: Actor = { usuario: doc, rol: juridica ? "CLIENTE_CORPORATIVO" : "CLIENTE_PERSONAL", clienteId: cliente.id };
  return { cliente, cuenta, actor };
}

describe("UC-010 TransferirFondos y nómina", () => {
  it("transfiere entre clientes, cobra GMF en corriente y cuadra contablemente", async () => {
    const a = await conCuenta("2000000001", 5_000_000, "CORRIENTE");
    const b = await conCuenta("2000000002", 100_000);
    const r = await c.casos.transferirFondos.ejecutar({ cuentaOrigenId: a.cuenta.id, cuentaDestino: b.cuenta.numero, monto: 1_000_000 }, a.actor);
    expect(r.gmf).toBe(4_000);
    expect(a.cuenta.saldo).toBe(5_000_000 - 1_004_000);
    expect(b.cuenta.saldo).toBe(1_100_000);
    expect(r.asiento.cuadra).toBe(true);
    expect((await c.d.contabilidad.balanceComprobacion()).cuadra).toBe(true);
  });

  it("respeta el límite por transacción del canal móvil y el canal deshabilitado", async () => {
    const a = await conCuenta("2000000003", 9_000_000);
    const b = await conCuenta("2000000004", 100_000);
    await expect(c.casos.transferirFondos.ejecutar({ cuentaOrigenId: a.cuenta.id, cuentaDestino: b.cuenta.id, monto: 6_000_000, canal: "MOVIL" }, a.actor)).rejects.toThrow(/límite por transacción/);
    await c.casos.administrarCanales.actualizar({ canal: "WEB", habilitado: false, mensajeMantenimiento: "Ventana de mantenimiento" }, ti);
    await expect(c.casos.transferirFondos.ejecutar({ cuentaOrigenId: a.cuenta.id, cuentaDestino: b.cuenta.id, monto: 1_000, canal: "WEB" }, a.actor)).rejects.toThrow(/deshabilitado/);
  });

  it("la nómina procesa líneas válidas y reporta las fallidas sin abortar el lote", async () => {
    const empresa = await conCuenta("900111222", 10_000_000, "CORRIENTE", true);
    const e1 = await conCuenta("2000000005", 10_000);
    const r = await c.casos.procesarNomina.ejecutar({ cuentaOrigenId: empresa.cuenta.id, lineas: [{ cuentaDestino: e1.cuenta.numero, monto: 2_000_000 }, { cuentaDestino: "999", monto: 1_000 }], concepto: "Nómina" }, empresa.actor);
    expect(r.exitosas).toBe(1);
    expect(r.fallidas).toBe(1);
    expect(e1.cuenta.saldo).toBe(2_010_000);
  });
});

describe("UC-004 RedimirCDT", () => {
  it("la cancelación anticipada penaliza el 50 % del interés causado", async () => {
    const a = await conCuenta("2000000006", 6_000_000);
    const cdt = await c.casos.constituirCDT.ejecutar({ clienteId: a.cliente.id, monto: 5_000_000, plazoDias: 360, cuentaOrigenId: a.cuenta.id }, asesor);
    c.reloj.avanzarDias(180);
    const r = await c.casos.redimirCDT.ejecutar({ cdtId: cdt.id, cuentaDestinoId: a.cuenta.id }, a.actor);
    expect(r.anticipada).toBe(true);
    expect(r.penalidad).toBeGreaterThan(0);
    expect(r.interes + r.penalidad).toBe(cdt.interesCausado(c.reloj.ahora()));
    await expect(c.casos.redimirCDT.ejecutar({ cdtId: cdt.id, cuentaDestinoId: a.cuenta.id }, a.actor)).rejects.toThrow(/ya fue redimido/);
  });
});

describe("Cierre diario, cartera y provisiones (UC-009, UC-011, UC-012)", () => {
  it("el cierre liquida intereses, genera mora y la cartera se califica y provisiona", async () => {
    const a = await conCuenta("2000000007", 1_000_000);
    const { credito } = await c.casos.solicitarCredito.ejecutar({ clienteId: a.cliente.id, tipo: "LIBRE_INVERSION", monto: 10_000_000, plazoMeses: 24 }, asesor);
    await c.casos.aprobarCredito.ejecutar({ creditoId: credito.id, decision: "APROBAR" }, analista);
    await c.casos.desembolsarCredito.ejecutar({ creditoId: credito.id, cuentaDestinoId: a.cuenta.id }, analista);
    const saldoAntes = a.cuenta.saldo;
    const r = await c.casos.ejecutarCierreDiario.ejecutar(75, director);
    expect(r.interesesAhorro).toBeGreaterThan(0);
    expect(a.cuenta.saldo).toBeGreaterThan(saldoAntes);
    expect(r.cuotasVencidas).toBe(2);
    const cartera = await c.casos.consultarCartera.ejecutar();
    expect(cartera.items[0].calificacion).toBe("B");
    expect(cartera.provisionConstituida).toBe(cartera.provisionRequerida);
    expect((await c.d.plataforma.listarRespaldos()).length).toBe(1);
    expect((await c.d.contabilidad.balanceComprobacion()).cuadra).toBe(true);
  });
});

describe("UC-012 Contabilidad", () => {
  it("rechaza ajustes manuales descuadrados y genera estados financieros que cumplen la ecuación contable", async () => {
    await conCuenta("2000000008", 500_000);
    await expect(c.casos.registrarAsientoManual.ejecutar({ descripcion: "x", lineas: [{ codigoCuenta: "1105", debito: 100, credito: 0 }, { codigoCuenta: "5195", debito: 0, credito: 90 }] }, director)).rejects.toThrow(/no cuadra/);
    await expect(c.casos.registrarAsientoManual.ejecutar({ descripcion: "x", lineas: [] }, analista)).rejects.toThrow(/director/);
    await c.casos.registrarAsientoManual.ejecutar({ descripcion: "Gasto de papelería", lineas: [{ codigoCuenta: "5195", debito: 50_000, credito: 0 }, { codigoCuenta: "1105", debito: 0, credito: 50_000 }] }, director);
    const { estados } = await c.casos.consultarEstadosFinancieros.ejecutar();
    expect(estados.utilidad).toBe(-50_000);
    expect(estados.ecuacionCuadra).toBe(true);
  });

  it("tesorería no invierte por encima del excedente de encaje", async () => {
    await c.d.contabilidad.contabilizar(Asiento.crear({ fecha: new Date(), descripcion: "capital", referencia: "K", lineas: [Asiento.debe(PUC.BANCO_REPUBLICA, 1_000_000), Asiento.haber(PUC.CAPITAL_SOCIAL, 1_000_000)] }));
    await expect(c.casos.invertirExcedentes.ejecutar({ titulo: "TES tasa fija 2028", monto: 2_000_000 }, director)).rejects.toThrow();
    const inv = await c.casos.invertirExcedentes.ejecutar({ titulo: "TES tasa fija 2028", monto: 500_000 }, director);
    expect(inv.valorActual).toBe(500_000);
  });
});

describe("UC-015 Identidades y UC-019 integridad de auditoría", () => {
  it("un colaborador bloqueado no puede autenticarse ni pasar el control de acceso", async () => {
    await c.d.identidades.guardarUsuario(UsuarioSistema.crear({ usuario: "pedro.perez", nombre: "Pedro", rol: "CAJERO", ciudad: "Cali", fecha: new Date() }));
    await c.casos.actualizarUsuario.ejecutar({ usuario: "pedro.perez", accion: "BLOQUEAR" }, seguridad);
    await expect(c.casos.autenticarColaborador.ejecutar("pedro.perez", "1.1.1.1")).rejects.toThrow(/bloqueado/);
    const acceso = await c.casos.controlDeAcceso.ejecutar({ usuario: "pedro.perez", rol: "CAJERO", recurso: "POST /api/pagos", permitidoPorPolitica: true, ip: "1.1.1.1" });
    expect(acceso.permitido).toBe(false);
    const accesos = await c.d.identidades.listarAccesos();
    expect(accesos.some((a) => a.resultado === "FALLIDO")).toBe(true);
  });

  it("los roles privilegiados no pueden desactivar MFA", async () => {
    await c.d.identidades.guardarUsuario(UsuarioSistema.crear({ usuario: "ana.ti", nombre: "Ana", rol: "ADMIN_TI", ciudad: "Cali", fecha: new Date() }));
    await expect(c.casos.actualizarUsuario.ejecutar({ usuario: "ana.ti", accion: "DESACTIVAR_MFA" }, seguridad)).rejects.toThrow(/exige MFA/);
  });

  it("el hash encadenado detecta la manipulación de un registro y se recupera al revertirla", async () => {
    await conCuenta("2000000009", 100_000);
    expect((await c.d.auditoria.verificarIntegridad()).integra).toBe(true);
    const [primero] = await c.d.auditoria.listar();
    await c.d.auditoria.pruebaDeManipulacion(primero.id, false);
    const rota = await c.d.auditoria.verificarIntegridad();
    expect(rota.integra).toBe(false);
    expect(rota.primerRegistroAlterado).toBe(primero.id);
    await c.d.auditoria.pruebaDeManipulacion(primero.id, true);
    expect((await c.d.auditoria.verificarIntegridad()).integra).toBe(true);
  });
});

describe("UC-016/017 Plataforma", () => {
  it("restaurar un respaldo devuelve el estado del negocio pero conserva la auditoría", async () => {
    const a = await conCuenta("2000000010", 1_000_000);
    const respaldo = await c.casos.gestionarRespaldo.crear(ti);
    await c.casos.gestionarPago.ejecutar({ tipo: "RETIRO", cuentaId: a.cuenta.id, monto: 400_000 }, { usuario: "cajero", rol: "CAJERO" });
    expect((await c.d.core.obtenerCuenta(a.cuenta.id))!.saldo).toBe(600_000);
    const auditoriaAntes = (await c.d.auditoria.listar()).length;
    await c.casos.gestionarRespaldo.restaurar(respaldo.id, ti);
    expect((await c.d.core.obtenerCuenta(a.cuenta.id))!.saldo).toBe(1_000_000);
    expect((await c.d.auditoria.listar()).length).toBeGreaterThan(auditoriaAntes);
  });

  it("simular la caída de un microservicio registra un incidente de riesgo operacional", async () => {
    await c.casos.operarComponente.ejecutar({ id: "ms-pagos", accion: "SIMULAR_FALLA" }, ti);
    expect(c.plataforma.servicioDisponible("ms-pagos").disponible).toBe(false);
    expect((await c.d.riesgos.listarIncidentes())[0].categoria).toBe("FALLA_TECNOLOGICA");
    await c.casos.operarComponente.ejecutar({ id: "ms-pagos", accion: "RECUPERAR" }, ti);
    expect(c.plataforma.servicioDisponible("ms-pagos").disponible).toBe(true);
  });
});

describe("UC-014 Informes y UC-018 analítica", () => {
  it("genera el ROE con las transacciones en efectivo sobre el umbral y radicado UIAF", async () => {
    const a = await conCuenta("2000000011", 100_000);
    await c.casos.gestionarPago.ejecutar({ tipo: "RECAUDO", cuentaId: a.cuenta.id, monto: 12_000_000 }, { usuario: "cajero", rol: "CAJERO" });
    const inf = await c.casos.generarInforme.ejecutar("ROE", { usuario: "cumple", rol: "OFICIAL_CUMPLIMIENTO" });
    expect(inf.radicado).toMatch(/^UIAF-\d{4}-00001$/);
    expect(inf.filas).toHaveLength(1);
  });

  it("los modelos predictivos califican los créditos con una PD entre 0 y 1", async () => {
    const a = await conCuenta("2000000012", 100_000);
    await c.casos.solicitarCredito.ejecutar({ clienteId: a.cliente.id, tipo: "VEHICULAR", monto: 20_000_000, plazoMeses: 48 }, asesor);
    const m = await c.casos.modelosPredictivos.ejecutar();
    expect(m.scoring).toHaveLength(1);
    expect(m.scoring[0].pd).toBeGreaterThan(0);
    expect(m.scoring[0].pd).toBeLessThan(1);
  });
});
