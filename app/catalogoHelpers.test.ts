import { describe, expect, it } from "vitest";
import {
  compararNombres,
  coincideConBusqueda,
  estaDisponible,
  formatearNombre,
  ordenarCatalogo,
  textoActualizacion,
  ultimaActualizacion,
  type PlantaOrdenable,
} from "./catalogoHelpers";

const planta = (
  nombre: string,
  stock?: number,
  disponible?: boolean,
): PlantaOrdenable => ({
  nombre,
  stock,
  ...(disponible === undefined ? {} : { precio: { disponible } }),
});

describe("estaDisponible", () => {
  it("con stock y sin marca está disponible", () => {
    expect(estaDisponible(planta("Monstera", 5))).toBe(true);
  });

  it("sin stock está agotada", () => {
    expect(estaDisponible(planta("Monstera", 0))).toBe(false);
  });

  it("marcada como no disponible está agotada aunque haya stock", () => {
    expect(estaDisponible(planta("Monstera", 10, false))).toBe(false);
  });

  it("sin el campo stock se asume que hay", () => {
    // Las plantas cargadas antes del campo no deben desaparecer.
    expect(estaDisponible({ nombre: "Antigua" })).toBe(true);
  });
});

describe("compararNombres", () => {
  it("ordena alfabéticamente", () => {
    expect(compararNombres("Aloe", "Begonia")).toBeLessThan(0);
    expect(compararNombres("Begonia", "Aloe")).toBeGreaterThan(0);
  });

  it("distingue nombres que comparten las primeras letras", () => {
    // El orden viejo comparaba solo 3 letras y los dejaba arbitrarios.
    expect(
      compararNombres("Monstera Adansonii", "Monstera Deliciosa"),
    ).toBeLessThan(0);
  });

  it("ignora mayúsculas y tildes", () => {
    expect(compararNombres("áloe", "ALOE")).toBe(0);
    expect(compararNombres("MONSTERA", "monstera")).toBe(0);
  });

  it("la ñ es su propia letra, después de la n", () => {
    // En español no es una "n con tilde": Ñandú va después de Nogal.
    expect(compararNombres("Ñandú", "Nogal")).toBeGreaterThan(0);
  });

  it("ordena los números como números", () => {
    expect(compararNombres("Maceta 2", "Maceta 10")).toBeLessThan(0);
  });

  it("ignora espacios al principio y al final", () => {
    expect(compararNombres("  Aloe  ", "Aloe")).toBe(0);
  });
});

describe("ordenarCatalogo", () => {
  it("mezcla agotadas y disponibles en un solo orden alfabético", () => {
    const r = ordenarCatalogo([
      planta("Zamia", 5),
      planta("Aloe", 0),
    ]);
    expect(r.map((p) => p.nombre)).toEqual(["Aloe", "Zamia"]);
  });

  it("el estado no altera el orden alfabético", () => {
    const r = ordenarCatalogo([
      planta("Zamia", 3),
      planta("Begonia", 0),
      planta("Aloe", 2),
      planta("Yuca", 0),
    ]);
    expect(r.map((p) => p.nombre)).toEqual([
      "Aloe",
      "Begonia",
      "Yuca",
      "Zamia",
    ]);
  });

  it("la marcada como no disponible tampoco se va al final", () => {
    const r = ordenarCatalogo([
      planta("Zamia", 1),
      planta("Aloe", 10, false),
    ]);
    expect(r.map((p) => p.nombre)).toEqual(["Aloe", "Zamia"]);
  });

  it("no muta el arreglo original", () => {
    const original = [planta("Zamia", 0), planta("Aloe", 5)];
    ordenarCatalogo(original);
    expect(original[0].nombre).toBe("Zamia");
  });

  it("con todas disponibles queda solo el alfabético", () => {
    const r = ordenarCatalogo([
      planta("Zamia", 1),
      planta("Aloe", 1),
      planta("Monstera", 1),
    ]);
    expect(r.map((p) => p.nombre)).toEqual(["Aloe", "Monstera", "Zamia"]);
  });

  it("con todas agotadas queda solo el alfabético", () => {
    const r = ordenarCatalogo([
      planta("Zamia", 0),
      planta("Aloe", 0),
    ]);
    expect(r.map((p) => p.nombre)).toEqual(["Aloe", "Zamia"]);
  });

  it("con la lista vacía devuelve vacío", () => {
    expect(ordenarCatalogo([])).toEqual([]);
  });
});

describe("stock cero vs marca de no disponible", () => {
  it("una planta con stock 0 y disponible true cuenta como agotada", () => {
    // La card mostraba estas a la venta porque solo miraba `disponible`.
    const p = planta("Monstera", 0, true);
    expect(estaDisponible(p)).toBe(false);
  });

  it("las dos formas de estar agotada se ordenan como cualquier otra", () => {
    const r = ordenarCatalogo([
      planta("Yuca", 0, true),
      planta("Zamia", 4),
      planta("Aloe", 7, false),
      planta("Begonia", 2),
    ]);
    expect(r.map((p) => p.nombre)).toEqual([
      "Aloe",
      "Begonia",
      "Yuca",
      "Zamia",
    ]);
  });
});

describe("ultimaActualizacion", () => {
  it("devuelve la fecha más reciente entre las plantas", () => {
    const r = ultimaActualizacion([
      { nombre: "Aloe", updated_at: "2026-10-01T10:00:00" },
      { nombre: "Zamia", updated_at: "2026-10-20T10:00:00" },
      { nombre: "Monstera", updated_at: "2026-10-05T10:00:00" },
    ]);
    expect(r?.toISOString()).toBe(new Date("2026-10-20T10:00:00").toISOString());
  });

  it("devuelve null si ninguna tiene fecha", () => {
    // Las 200 plantas cargadas antes de que existiera el campo.
    expect(ultimaActualizacion([{ nombre: "Aloe" }, { nombre: "Zamia" }])).toBeNull();
  });

  it("ignora las que no tienen fecha y usa las que sí", () => {
    const r = ultimaActualizacion([
      { nombre: "Aloe" },
      { nombre: "Zamia", updated_at: "2026-10-20T10:00:00" },
    ]);
    expect(r).not.toBeNull();
  });

  it("ignora fechas ilegibles", () => {
    expect(
      ultimaActualizacion([{ nombre: "Aloe", updated_at: "no es fecha" }]),
    ).toBeNull();
  });

  it("con la lista vacía devuelve null", () => {
    expect(ultimaActualizacion([])).toBeNull();
  });
});

describe("textoActualizacion", () => {
  const HOY = new Date("2026-10-29T15:00:00");

  it("dice hoy cuando es del mismo día", () => {
    expect(textoActualizacion(new Date("2026-10-29T08:00:00"), HOY)).toBe("hoy");
  });

  it("dice ayer", () => {
    expect(textoActualizacion(new Date("2026-10-28T20:00:00"), HOY)).toBe("ayer");
  });

  it("cuenta los días dentro de la semana", () => {
    expect(textoActualizacion(new Date("2026-10-26T10:00:00"), HOY)).toBe(
      "hace 3 días",
    );
  });

  it("pasada la semana muestra la fecha escrita", () => {
    expect(textoActualizacion(new Date("2026-10-10T10:00:00"), HOY)).toBe(
      "10 de octubre",
    );
  });

  it("agrega el año si es de otro año", () => {
    expect(textoActualizacion(new Date("2025-10-10T10:00:00"), HOY)).toContain(
      "2025",
    );
  });

  it("una fecha futura se muestra como hoy", () => {
    // Un reloj desfasado no debería decir "hace -2 días".
    expect(textoActualizacion(new Date("2026-10-31T10:00:00"), HOY)).toBe("hoy");
  });
});

describe("formatearNombre", () => {
  it("baja los nombres que vienen gritados del proveedor", () => {
    expect(formatearNombre("BEGONIA REX GRIS")).toBe("Begonia Rex Gris");
    expect(formatearNombre("ANTHURIUM ANDREANUM M12")).toBe(
      "Anthurium Andreanum M12",
    );
  });

  it("deja los códigos de maceta en mayúscula", () => {
    // M17, C15, B22x24 son referencias del proveedor, no palabras.
    expect(formatearNombre("ABELIA M17")).toBe("Abelia M17");
    expect(formatearNombre("Cryptanthus Acaulis m10")).toBe(
      "Cryptanthus Acaulis M10",
    );
    expect(formatearNombre("AZUCENA B22x24")).toBe("Azucena B22X24");
  });

  it("deja los conectores en minúscula, salvo al principio", () => {
    expect(formatearNombre("JAZMIN DEL CABO M15")).toBe("Jazmin del Cabo M15");
    expect(formatearNombre("Árbol de Jade (Pequeño)")).toBe(
      "Árbol de Jade (Pequeño)",
    );
    // Pero si el nombre empieza con el conector, va en mayúscula.
    expect(formatearNombre("DE LA ROSA")).toBe("De la Rosa");
  });

  it("capitaliza dentro de paréntesis y barras", () => {
    expect(formatearNombre("CINTA / MALAMADRE (VERDE)")).toBe(
      "Cinta / Malamadre (Verde)",
    );
    expect(formatearNombre("Collar de Rubíes (S)")).toBe("Collar de Rubíes (S)");
  });

  it("respeta las siglas del rubro", () => {
    // PH es Philodendron en las facturas, no la palabra "Ph".
    expect(formatearNombre("PH Cordatum Lemon (M)")).toBe(
      "PH Cordatum Lemon (M)",
    );
    expect(formatearNombre("ARR. HYPOESTE")).toBe("ARR. Hypoeste");
  });

  it("limpia espacios de más", () => {
    expect(formatearNombre("  Aspidistra  ")).toBe("Aspidistra");
    expect(formatearNombre("Monstera    Deliciosa")).toBe("Monstera Deliciosa");
    expect(formatearNombre("")).toBe("");
  });

  it("no toca lo que ya está bien", () => {
    expect(formatearNombre("Monstera Adansonii")).toBe("Monstera Adansonii");
    expect(formatearNombre("Sansev. Black Diamond")).toBe(
      "Sansev. Black Diamond",
    );
  });
});

describe("ordenarCatalogo con criterio", () => {
  const conPrecio = (
    nombre: string,
    valor?: number,
    updated_at?: string,
  ): PlantaOrdenable => ({
    nombre,
    stock: 5,
    precio: { disponible: true, valor },
    ...(updated_at ? { updated_at } : {}),
  });

  const nombres = (ps: PlantaOrdenable[]) => ps.map((p) => p.nombre);

  it("ordena de menor a mayor precio", () => {
    const ps = [
      conPrecio("Cara", 20000),
      conPrecio("Barata", 3000),
      conPrecio("Media", 9000),
    ];
    expect(nombres(ordenarCatalogo(ps, "precio-asc"))).toEqual([
      "Barata",
      "Media",
      "Cara",
    ]);
  });

  it("ordena de mayor a menor precio", () => {
    const ps = [
      conPrecio("Barata", 3000),
      conPrecio("Cara", 20000),
      conPrecio("Media", 9000),
    ];
    expect(nombres(ordenarCatalogo(ps, "precio-desc"))).toEqual([
      "Cara",
      "Media",
      "Barata",
    ]);
  });

  it("las plantas sin precio no encabezan el orden ascendente", () => {
    const ps = [conPrecio("Sin precio"), conPrecio("Con precio", 5000)];
    expect(nombres(ordenarCatalogo(ps, "precio-asc"))).toEqual([
      "Con precio",
      "Sin precio",
    ]);
  });

  it("ordena por novedad, lo más reciente primero", () => {
    const ps = [
      conPrecio("Vieja", 1000, "2025-01-01T00:00:00Z"),
      conPrecio("Nueva", 1000, "2026-12-01T00:00:00Z"),
      conPrecio("Media", 1000, "2026-06-01T00:00:00Z"),
    ];
    expect(nombres(ordenarCatalogo(ps, "nuevo"))).toEqual([
      "Nueva",
      "Media",
      "Vieja",
    ]);
  });

  it("las plantas sin fecha van al final por novedad", () => {
    const ps = [
      conPrecio("Sin fecha", 1000),
      conPrecio("Con fecha", 1000, "2026-01-01T00:00:00Z"),
    ];
    expect(nombres(ordenarCatalogo(ps, "nuevo"))).toEqual([
      "Con fecha",
      "Sin fecha",
    ]);
  });

  it("una fecha inválida no rompe el orden", () => {
    const ps = [
      conPrecio("Rota", 1000, "no-es-fecha"),
      conPrecio("Buena", 1000, "2026-01-01T00:00:00Z"),
    ];
    expect(nombres(ordenarCatalogo(ps, "nuevo"))).toEqual(["Buena", "Rota"]);
  });

  it("una agotada barata aparece antes que una disponible cara", () => {
    const agotada: PlantaOrdenable = {
      nombre: "Agotada barata",
      stock: 0,
      precio: { disponible: true, valor: 1000 },
    };
    const ps = [conPrecio("Disponible cara", 50000), agotada];
    expect(nombres(ordenarCatalogo(ps, "precio-asc"))).toEqual([
      "Agotada barata",
      "Disponible cara",
    ]);
  });

  it("empates de precio se desempatan alfabéticamente", () => {
    const ps = [
      conPrecio("Zamioculca", 8000),
      conPrecio("Aloe", 8000),
      conPrecio("Monstera", 8000),
    ];
    expect(nombres(ordenarCatalogo(ps, "precio-asc"))).toEqual([
      "Aloe",
      "Monstera",
      "Zamioculca",
    ]);
  });

  it("sin criterio mantiene el orden alfabético de siempre", () => {
    const ps = [conPrecio("Zamioculca", 1000), conPrecio("Aloe", 50000)];
    expect(nombres(ordenarCatalogo(ps))).toEqual(["Aloe", "Zamioculca"]);
  });

  it("no muta el arreglo que recibe", () => {
    const ps = [conPrecio("Cara", 20000), conPrecio("Barata", 3000)];
    ordenarCatalogo(ps, "precio-asc");
    expect(nombres(ps)).toEqual(["Cara", "Barata"]);
  });
});

describe("coincideConBusqueda", () => {
  const monstera = {
    nombre: "Monstera Deliciosa",
    descripcion: "Planta de interior, hojas grandes. Tolera poca luz.",
  };

  it("encuentra por nombre", () => {
    expect(coincideConBusqueda(monstera, "monstera")).toBe(true);
  });

  it("encuentra por descripción", () => {
    expect(coincideConBusqueda(monstera, "poca luz")).toBe(true);
    expect(coincideConBusqueda(monstera, "interior")).toBe(true);
  });

  it("no busca en las categorías: para eso están los filtros", () => {
    const soloCategoria = { nombre: "Aloe", categorias: ["SUCULENTAS"] };
    expect(coincideConBusqueda(soloCategoria, "suculentas")).toBe(false);
  });

  it("ignora tildes en los dos lados", () => {
    const cactus = { nombre: "Cáctus Erizo", descripcion: "Pide mucho sol." };
    expect(coincideConBusqueda(cactus, "cactus")).toBe(true);
    expect(coincideConBusqueda(cactus, "CÁCTUS")).toBe(true);

    const aloe = { nombre: "Aloe", descripcion: "Riego esporádico." };
    expect(coincideConBusqueda(aloe, "esporadico")).toBe(true);
  });

  it("la ñ se puede escribir como n", () => {
    const pequena = { nombre: "Monstera", descripcion: "Hoja pequeña." };
    expect(coincideConBusqueda(pequena, "pequeña")).toBe(true);
    // En el teclado del celular la ñ cuesta, así que conviene encontrarla
    // igual aunque se escriba con n.
    expect(coincideConBusqueda(pequena, "pequena")).toBe(true);
  });

  it("exige todas las palabras, aunque estén en campos distintos", () => {
    expect(coincideConBusqueda(monstera, "monstera luz")).toBe(true);
    expect(coincideConBusqueda(monstera, "monstera cactus")).toBe(false);
  });

  it("una búsqueda vacía trae todo", () => {
    expect(coincideConBusqueda(monstera, "")).toBe(true);
    expect(coincideConBusqueda(monstera, "   ")).toBe(true);
  });

  it("no rompe sin descripción", () => {
    const pelada = { nombre: "Aloe" };
    expect(coincideConBusqueda(pelada, "aloe")).toBe(true);
    expect(coincideConBusqueda(pelada, "interior")).toBe(false);
  });

  it("encuentra aunque la palabra esté a medias", () => {
    expect(coincideConBusqueda(monstera, "delic")).toBe(true);
  });
});
