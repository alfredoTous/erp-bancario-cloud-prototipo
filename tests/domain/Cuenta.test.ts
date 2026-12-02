import { describe, expect, it } from "vitest";
import { Cuenta } from "@/domain/Cuenta";

const fecha = new Date("2026-11-01");

describe("Cuenta", () => {
  it("una cuenta de ahorro no puede quedar con saldo negativo", () => {
    const c = Cuenta.abrir({ tipo: "AHORRO", clienteId: "CLI-1", fecha });
    c.depositar(100_000);
    expect(() => c.retirar(100_001)).toThrow(/saldo negativo/);
    expect(c.saldo).toBe(100_000);
    c.retirar(100_000);
    expect(c.saldo).toBe(0);
  });

  it("la cuenta corriente permite sobregiro solo hasta su cupo", () => {
    const c = Cuenta.abrir({ tipo: "CORRIENTE", clienteId: "EMP-1", cupoSobregiro: 500_000, fecha });
    c.depositar(100_000);
    c.retirar(600_000);
    expect(c.saldo).toBe(-500_000);
    expect(() => c.retirar(1)).toThrow(/sobregiro/);
  });

  it("rechaza montos no positivos", () => {
    const c = Cuenta.abrir({ tipo: "AHORRO", clienteId: "CLI-1", fecha });
    expect(() => c.depositar(0)).toThrow();
    expect(() => c.depositar(-5)).toThrow();
  });

  it("la cuenta de ahorro ignora el cupo de sobregiro", () => {
    const c = Cuenta.abrir({ tipo: "AHORRO", clienteId: "CLI-1", cupoSobregiro: 1_000_000, fecha });
    expect(c.cupoSobregiro).toBe(0);
  });
});
