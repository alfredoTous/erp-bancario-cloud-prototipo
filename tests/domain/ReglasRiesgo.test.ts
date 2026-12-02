import { describe, expect, it } from "vitest";
import { calcularScoreCrediticio, evaluarTransaccionAML } from "@/domain/ReglasRiesgo";
import { Transaccion } from "@/domain/Transaccion";

const tx = (monto: number, fecha = new Date("2026-11-30T10:00:00"), clienteId = "CLI-1") =>
  Transaccion.registrar({ tipo: "RECAUDO", naturaleza: "CREDITO", monto, clienteId, ciudad: "Bogotá", canal: "CAJA", descripcion: "t", fecha });

describe("Score crediticio", () => {
  it("es determinístico", () => {
    const p = { ingresosMensuales: 5_000_000, monto: 20_000_000, plazoMeses: 36, tasaEA: 0.22, nivelRiesgoKYC: "BAJO" as const };
    expect(calcularScoreCrediticio(p).score).toBe(calcularScoreCrediticio(p).score);
  });

  it("mejor score con más ingresos y menor monto", () => {
    const base = { plazoMeses: 36, tasaEA: 0.22, nivelRiesgoKYC: "BAJO" as const };
    const bueno = calcularScoreCrediticio({ ...base, ingresosMensuales: 10_000_000, monto: 10_000_000 });
    const malo = calcularScoreCrediticio({ ...base, ingresosMensuales: 2_000_000, monto: 60_000_000 });
    expect(bueno.score).toBeGreaterThan(malo.score);
    expect(bueno.recomendacion).toBe("APROBAR");
    expect(malo.recomendacion).toBe("RECHAZAR");
  });

  it("el riesgo KYC alto penaliza el score", () => {
    const base = { ingresosMensuales: 6_000_000, monto: 20_000_000, plazoMeses: 48, tasaEA: 0.22 };
    expect(calcularScoreCrediticio({ ...base, nivelRiesgoKYC: "ALTO" }).score).toBeLessThan(calcularScoreCrediticio({ ...base, nivelRiesgoKYC: "BAJO" }).score);
  });
});

describe("Reglas AML y fraude", () => {
  it("genera alerta cuando una transacción supera 10.000.000 COP", () => {
    const alertas = evaluarTransaccionAML(tx(10_000_001), []);
    expect(alertas.map((a) => a.tipo)).toEqual(["AML_UMBRAL"]);
  });

  it("no genera alerta exactamente en el umbral", () => {
    expect(evaluarTransaccionAML(tx(10_000_000), [])).toHaveLength(0);
  });

  it("genera alerta por acumulado del día mayor al umbral", () => {
    const hist = [tx(4_000_000), tx(4_000_000)];
    const alertas = evaluarTransaccionAML(tx(3_000_000), hist);
    expect(alertas.map((a) => a.tipo)).toContain("AML_ACUMULADO_DIA");
  });

  it("no acumula transacciones de otros días", () => {
    const hist = [tx(8_000_000, new Date("2026-11-29T10:00:00"))];
    expect(evaluarTransaccionAML(tx(3_000_000), hist).filter((a) => a.tipo === "AML_ACUMULADO_DIA")).toHaveLength(0);
  });

  it("detecta monto atípico frente al promedio del cliente", () => {
    const dias = ["2026-11-01", "2026-11-02", "2026-11-03"].map((d) => tx(200_000, new Date(`${d}T10:00:00`)));
    const alertas = evaluarTransaccionAML(tx(1_500_000), dias);
    expect(alertas.map((a) => a.tipo)).toEqual(["FRAUDE_MONTO_ATIPICO"]);
  });
});
