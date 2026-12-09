import { describe, expect, it } from "vitest";
import {
  estadoDePago,
  estaSaldado,
  montoPagado,
  saldoPendiente,
  totalCobrado,
  totalPorCobrar,
} from "./pagoHelpers";

describe("estadoDePago", () => {
  it("los pedidos viejos sin el campo cuentan como por pagar", () => {
    // Es preferible revisar de más que dar por cobrado algo que no entró.
    expect(estadoDePago({ total_amount: 10000 })).toBe("por_pagar");
  });

  it("respeta el estado guardado", () => {
    expect(estadoDePago({ estado_pago: "pagado" })).toBe("pagado");
    expect(estadoDePago({ estado_pago: "abonado" })).toBe("abonado");
  });
});

describe("montoPagado y saldoPendiente", () => {
  it("pagado: entró todo, no falta nada", () => {
    const p = { estado_pago: "pagado" as const, total_amount: 12000 };
    expect(montoPagado(p)).toBe(12000);
    expect(saldoPendiente(p)).toBe(0);
  });

  it("por pagar: no entró nada, falta todo", () => {
    const p = { estado_pago: "por_pagar" as const, total_amount: 12000 };
    expect(montoPagado(p)).toBe(0);
    expect(saldoPendiente(p)).toBe(12000);
  });

  it("abonado: entró el abono, falta la diferencia", () => {
    const p = {
      estado_pago: "abonado" as const,
      total_amount: 12000,
      monto_abonado: 5000,
    };
    expect(montoPagado(p)).toBe(5000);
    expect(saldoPendiente(p)).toBe(7000);
  });

  it("un abono mayor al total no genera saldo negativo", () => {
    // Pasa si el pedido se edita a la baja después de abonar.
    const p = {
      estado_pago: "abonado" as const,
      total_amount: 8000,
      monto_abonado: 10000,
    };
    expect(montoPagado(p)).toBe(8000);
    expect(saldoPendiente(p)).toBe(0);
    expect(estaSaldado(p)).toBe(true);
  });

  it("abonado sin monto cuenta como que no entró nada", () => {
    const p = { estado_pago: "abonado" as const, total_amount: 9000 };
    expect(montoPagado(p)).toBe(0);
    expect(saldoPendiente(p)).toBe(9000);
  });

  it("aguanta montos basura sin romperse", () => {
    expect(saldoPendiente({ estado_pago: "pagado" })).toBe(0);
    expect(
      montoPagado({
        estado_pago: "abonado",
        total_amount: 5000,
        monto_abonado: -3000,
      }),
    ).toBe(0);
  });
});

describe("totales de varios pedidos", () => {
  const pedidos = [
    { estado_pago: "pagado" as const, total_amount: 10000 },
    { estado_pago: "abonado" as const, total_amount: 20000, monto_abonado: 8000 },
    { estado_pago: "por_pagar" as const, total_amount: 5000 },
    { total_amount: 3000 }, // viejo, sin campo
  ];

  it("suma lo que ya entró", () => {
    expect(totalCobrado(pedidos)).toBe(18000);
  });

  it("suma lo que falta cobrar", () => {
    expect(totalPorCobrar(pedidos)).toBe(20000);
  });

  it("lo cobrado más lo pendiente da el total de los pedidos", () => {
    const total = pedidos.reduce((s, p) => s + (p.total_amount ?? 0), 0);
    expect(totalCobrado(pedidos) + totalPorCobrar(pedidos)).toBe(total);
  });

  it("sin pedidos, cero", () => {
    expect(totalCobrado([])).toBe(0);
    expect(totalPorCobrar([])).toBe(0);
  });
});
