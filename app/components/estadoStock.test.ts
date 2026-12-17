import { describe, expect, it } from "vitest";
import { estadoDesdeStock } from "./agregar-planta-modal";

const conStock = (stock?: number, disponible = true) => ({
  stock,
  precio: { valor: 5000, tipo: "fijo", disponible },
});

describe("estadoDesdeStock", () => {
  it("con una sola unidad abre en 'última unidad'", () => {
    expect(estadoDesdeStock(conStock(1))).toBe("ultima");
  });

  it("con más de una unidad abre en 'disponible'", () => {
    expect(estadoDesdeStock(conStock(2))).toBe("true");
    expect(estadoDesdeStock(conStock(20))).toBe("true");
  });

  it("sin stock abre en 'agotado'", () => {
    expect(estadoDesdeStock(conStock(0))).toBe("false");
  });

  it("la marca de no disponible manda sobre el stock", () => {
    // Puede tener unidades y estar guardada para otra cosa: si se marcó
    // agotada a mano, el selector tiene que mostrar eso.
    expect(estadoDesdeStock(conStock(5, false))).toBe("false");
    expect(estadoDesdeStock(conStock(1, false))).toBe("false");
  });

  it("sin el campo stock se asume que hay, no que queda una", () => {
    // Las plantas cargadas antes de que el campo existiera no deberían
    // anunciarse como la última unidad sin que nadie lo haya dicho.
    expect(estadoDesdeStock(conStock(undefined))).toBe("true");
  });
});
