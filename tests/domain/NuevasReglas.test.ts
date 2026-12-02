import { describe, expect, it } from "vitest";
import { calificarPorMora, porcentajeProvision, bandaMora } from "@/domain/Cartera";
import { nivelRiesgo, IncidenteOperacional } from "@/domain/IncidenteOperacional";
import { validarOperacionEnCanal, CANALES_POR_DEFECTO } from "@/domain/CanalDigital";
import { probabilidadIncumplimiento, pronosticoLineal } from "@/domain/Analitica";
import { construirEstadosFinancieros } from "@/domain/EstadosFinancieros";
import { semaforoEjecucion } from "@/domain/Presupuesto";
import { Cuenta } from "@/domain/Cuenta";
import { GestionCobranza } from "@/domain/GestionCobranza";

describe("Cartera: calificación y provisión", () => {
  it("califica por altura de mora con los rangos A-E", () => {
    expect([0, 30, 31, 61, 91, 181].map(calificarPorMora)).toEqual(["A", "A", "B", "C", "D", "E"]);
    expect(porcentajeProvision("E")).toBe(1);
    expect(bandaMora(45)).toBe("31-60");
  });
});

describe("Riesgo operacional", () => {
  it("el nivel es probabilidad x impacto", () => {
    expect(nivelRiesgo(1, 2)).toBe("BAJO");
    expect(nivelRiesgo(3, 4)).toBe("ALTO");
    expect(nivelRiesgo(5, 5)).toBe("CRITICO");
  });
  it("no se cierra un incidente sin plan de tratamiento", () => {
    const i = IncidenteOperacional.registrar({ categoria: "ERROR_PROCESO", descripcion: "x", probabilidad: 1, impacto: 1, perdidaEstimada: 0, fecha: new Date(), reportadoPor: "a" });
    expect(() => i.cambiarEstado("CERRADO")).toThrow(/plan/);
  });
});

describe("Canales", () => {
  it("valida canal deshabilitado, límite por transacción y límite diario", () => {
    const movil = CANALES_POR_DEFECTO.find((c) => c.canal === "MOVIL")!;
    expect(() => validarOperacionEnCanal({ ...movil, habilitado: false }, 1, 0)).toThrow(/deshabilitado/);
    expect(() => validarOperacionEnCanal(movil, movil.limitePorTransaccion + 1, 0)).toThrow(/por transacción/);
    expect(() => validarOperacionEnCanal(movil, 1_000_000, movil.limiteDiario)).toThrow(/diario/);
    expect(() => validarOperacionEnCanal(movil, 1_000_000, 0)).not.toThrow();
  });
});

describe("Cuenta: intereses y GMF", () => {
  it("la cuenta de ahorro genera intereses y la corriente paga GMF 4x1000", () => {
    const a = Cuenta.abrir({ tipo: "AHORRO", clienteId: "c", fecha: new Date() });
    a.depositar(10_000_000);
    expect(a.interesPorDias(365)).toBe(300_000);
    const cc = Cuenta.abrir({ tipo: "CORRIENTE", clienteId: "c", fecha: new Date() });
    expect(cc.gmfPara(1_000_000)).toBe(4_000);
    expect(a.gmfPara(1_000_000)).toBe(0);
  });
});

describe("Cobranza", () => {
  it("una promesa de pago exige fecha y valor", () => {
    expect(() => GestionCobranza.registrar({ creditoId: "x", clienteId: "y", tipo: "LLAMADA", resultado: "PROMESA_PAGO", observacion: "", fecha: new Date(), usuario: "u", diasMora: 10 })).toThrow(/requiere fecha/);
  });
});

describe("Analítica", () => {
  it("la PD crece con la mora y la relación cuota/ingreso", () => {
    const base = { relacionCuotaIngreso: 0.2, diasMora: 0, cuotasPagadas: 6, nivelRiesgoKYC: "BAJO" as const, esPersonaJuridica: false };
    expect(probabilidadIncumplimiento({ ...base, diasMora: 120 }).pd).toBeGreaterThan(probabilidadIncumplimiento(base).pd);
    expect(probabilidadIncumplimiento({ ...base, relacionCuotaIngreso: 0.6 }).pd).toBeGreaterThan(probabilidadIncumplimiento(base).pd);
  });
  it("el pronóstico lineal extrapola una tendencia perfecta con R² = 1", () => {
    const r = pronosticoLineal([2, 4, 6, 8], 2);
    expect(r.pronostico).toEqual([10, 12]);
    expect(r.r2).toBeCloseTo(1);
  });
});

describe("Estados financieros y presupuesto", () => {
  it("Activo = Pasivo + Patrimonio + Utilidad", () => {
    const filas = [
      { codigoCuenta: "1105", nombreCuenta: "Caja", debitos: 1000, creditos: 200, saldoDeudor: 0, saldoAcreedor: 0 },
      { codigoCuenta: "2120", nombreCuenta: "Ahorro", debitos: 100, creditos: 600, saldoDeudor: 0, saldoAcreedor: 0 },
      { codigoCuenta: "3105", nombreCuenta: "Capital", debitos: 0, creditos: 200, saldoDeudor: 0, saldoAcreedor: 0 },
      { codigoCuenta: "4102", nombreCuenta: "Intereses", debitos: 0, creditos: 150, saldoDeudor: 0, saldoAcreedor: 0 },
      { codigoCuenta: "5102", nombreCuenta: "Gasto", debitos: 50, creditos: 0, saldoDeudor: 0, saldoAcreedor: 0 },
    ];
    const e = construirEstadosFinancieros(filas);
    expect(e.totalActivos).toBe(800);
    expect(e.utilidad).toBe(100);
    expect(e.ecuacionCuadra).toBe(true);
  });
  it("semáforo: gasto sobre el presupuesto en rojo, ingreso cumplido en verde", () => {
    expect(semaforoEjecucion("GASTO", 110, 100).semaforo).toBe("ROJO");
    expect(semaforoEjecucion("INGRESO", 95, 100).semaforo).toBe("VERDE");
  });
});
