import { describe, expect, it } from "vitest";
import { Asiento, balanceDeComprobacion } from "@/domain/Asiento";
import { PUC } from "@/domain/PlanDeCuentas";

const fecha = new Date();

describe("Asiento - partida doble", () => {
  it("se crea cuando débitos = créditos", () => {
    const a = Asiento.crear({ fecha, descripcion: "pago", referencia: "TRX-1", lineas: [
      Asiento.debe(PUC.CAJA, 1_000), Asiento.haber(PUC.CARTERA_CREDITOS, 800), Asiento.haber(PUC.INGRESOS_INTERESES, 200),
    ] });
    expect(a.cuadra).toBe(true);
    expect(a.totalDebitos).toBe(1_000);
  });

  it("rechaza un asiento descuadrado", () => {
    expect(() => Asiento.crear({ fecha, descripcion: "x", referencia: "r", lineas: [Asiento.debe(PUC.CAJA, 1_000), Asiento.haber(PUC.DEPOSITOS_AHORRO, 999)] })).toThrow(/no cuadra/);
  });

  it("rechaza asientos de una sola línea o con valores negativos", () => {
    expect(() => Asiento.crear({ fecha, descripcion: "x", referencia: "r", lineas: [Asiento.debe(PUC.CAJA, 1)] })).toThrow();
    expect(() => Asiento.crear({ fecha, descripcion: "x", referencia: "r", lineas: [Asiento.debe(PUC.CAJA, -1), Asiento.haber(PUC.CDT, -1)] })).toThrow();
  });

  it("el balance de comprobación cuadra y calcula saldos por cuenta", () => {
    const a1 = Asiento.crear({ fecha, descripcion: "apertura", referencia: "1", lineas: [Asiento.debe(PUC.CAJA, 500), Asiento.haber(PUC.DEPOSITOS_AHORRO, 500)] });
    const a2 = Asiento.crear({ fecha, descripcion: "retiro", referencia: "2", lineas: [Asiento.debe(PUC.DEPOSITOS_AHORRO, 200), Asiento.haber(PUC.CAJA, 200)] });
    const b = balanceDeComprobacion([a1, a2]);
    expect(b.cuadra).toBe(true);
    const caja = b.filas.find((f) => f.codigoCuenta === PUC.CAJA.codigo)!;
    expect(caja.saldoDeudor).toBe(300);
    const ahorro = b.filas.find((f) => f.codigoCuenta === PUC.DEPOSITOS_AHORRO.codigo)!;
    expect(ahorro.saldoAcreedor).toBe(300);
  });
});
