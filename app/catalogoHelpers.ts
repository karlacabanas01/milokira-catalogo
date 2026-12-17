/**
 * Orden del catálogo.
 *
 * Lógica pura, sin React ni Firebase, para poder probar los casos que se
 * rompen solos: nombres que empiezan igual, tildes, agotadas mezcladas.
 */

export type PlantaOrdenable = {
  nombre: string;
  stock?: number;
  precio?: { disponible?: boolean; valor?: number };
  /** Última vez que se tocó esta planta. Las cargadas antes no lo traen. */
  updated_at?: string;
};

/** Criterios con los que la clienta puede ordenar el catálogo. */
export type OrdenCatalogo = "destacados" | "precio-asc" | "precio-desc" | "nuevo";

export const ORDENES: readonly { valor: OrdenCatalogo; label: string }[] = [
  { valor: "destacados", label: "Destacados" },
  { valor: "precio-asc", label: "Menor precio" },
  { valor: "precio-desc", label: "Mayor precio" },
  { valor: "nuevo", label: "Lo más nuevo" },
];

/**
 * Una planta está disponible si no se marcó como no disponible y le queda
 * stock. Sin el campo `stock` se asume que hay: las plantas cargadas antes de
 * que existiera el campo no deberían desaparecer del catálogo.
 */
export const estaDisponible = (planta: PlantaOrdenable): boolean =>
  planta.precio?.disponible !== false && (planta.stock ?? 1) > 0;

/**
 * Compara dos nombres alfabéticamente en español: ignora mayúsculas y tildes,
 * y ordena los números como números ("Maceta 2" antes de "Maceta 10").
 */
export const compararNombres = (a: string, b: string): number =>
  a.trim().localeCompare(b.trim(), "es", {
    sensitivity: "base",
    numeric: true,
  });

/**
 * Ordena el catálogo por el criterio elegido, alfabético por defecto.
 *
 * Disponibles y agotadas van mezcladas en una sola lista: así se lee el
 * surtido completo en orden y se ve de una qué especies se trabajan, aunque
 * alguna esté agotada hoy. Cada tarjeta ya avisa su estado.
 */
export const ordenarCatalogo = <T extends PlantaOrdenable>(
  plantas: T[],
  orden: OrdenCatalogo = "destacados",
): T[] =>
  [...plantas].sort((a, b) => {
    const desempate = compararPorCriterio(a, b, orden);
    // Alfabético como último desempate: sin esto, dos plantas del mismo
    // precio o sin fecha quedarían en el orden que vino de Firebase, que
    // cambia entre cargas y hace saltar las tarjetas de lugar.
    return desempate !== 0 ? desempate : compararNombres(a.nombre, b.nombre);
  });

const compararPorCriterio = (
  a: PlantaOrdenable,
  b: PlantaOrdenable,
  orden: OrdenCatalogo,
): number => {
  switch (orden) {
    case "precio-asc":
      return precioDe(a) - precioDe(b);
    case "precio-desc":
      return precioDe(b) - precioDe(a);
    case "nuevo":
      return fechaDe(b) - fechaDe(a);
    default:
      return 0;
  }
};

/**
 * Precio con el que se ordena. Es siempre el que paga la clienta: cuando hay
 * oferta, `precio.valor` ya viene rebajado.
 *
 * Sin precio devuelve `Infinity` para que esas plantas caigan al final del
 * orden ascendente en vez de encabezarlo como si fueran gratis.
 */
const precioDe = (planta: PlantaOrdenable): number => {
  const valor = planta.precio?.valor;
  return typeof valor === "number" && Number.isFinite(valor)
    ? valor
    : Number.POSITIVE_INFINITY;
};

/**
 * Fecha con la que se ordena por novedad. Las plantas cargadas antes de que
 * existiera el campo no traen ninguna: van al final, no al principio.
 */
const fechaDe = (planta: PlantaOrdenable): number => {
  if (!planta.updated_at) return Number.NEGATIVE_INFINITY;
  const t = new Date(planta.updated_at).getTime();
  return Number.isNaN(t) ? Number.NEGATIVE_INFINITY : t;
};

/**
 * Cuándo se actualizó el catálogo por última vez: la fecha más reciente entre
 * todas las plantas.
 *
 * Devuelve null si ninguna tiene fecha —las cargadas antes de que el campo
 * existiera— y entonces la vista no muestra nada en vez de inventar una.
 */
export const ultimaActualizacion = (
  plantas: PlantaOrdenable[],
): Date | null => {
  let masReciente: number | null = null;

  for (const planta of plantas) {
    if (!planta.updated_at) continue;
    const t = new Date(planta.updated_at).getTime();
    if (Number.isNaN(t)) continue;
    if (masReciente === null || t > masReciente) masReciente = t;
  }

  return masReciente === null ? null : new Date(masReciente);
};

/**
 * La fecha como se muestra al cliente: "hoy", "ayer" o la fecha escrita.
 *
 * Los primeros días se dicen en palabras porque es lo que responde la pregunta
 * real —¿esto está al día?— sin obligar a calcular.
 */
export const textoActualizacion = (
  fecha: Date,
  hoy: Date = new Date(),
): string => {
  const soloDia = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

  const dias = Math.round(
    (soloDia(hoy) - soloDia(fecha)) / (1000 * 60 * 60 * 24),
  );

  if (dias <= 0) return "hoy";
  if (dias === 1) return "ayer";
  if (dias < 7) return `hace ${dias} días`;

  const mismoAno = fecha.getFullYear() === hoy.getFullYear();
  return fecha.toLocaleDateString("es-CL", {
    day: "numeric",
    month: "long",
    ...(mismoAno ? {} : { year: "numeric" }),
  });
};

/**
 * Palabras que se escriben en minúscula dentro de un nombre, salvo al
 * principio: "Árbol de Jade", no "Árbol De Jade".
 */
const CONECTORES = new Set([
  "de", "del", "la", "las", "el", "los", "y", "e", "en", "con", "a", "al",
]);

/**
 * Siglas del rubro que van enteras en mayúscula. "PH" es Philodendron en las
 * facturas del proveedor, no la palabra "Ph".
 */
const SIGLAS = new Set(["ph", "arr", "var", "sp", "s"]);

/**
 * Deja un nombre de planta con la primera letra de cada palabra en mayúscula.
 *
 * No alcanza con CSS `capitalize`: eso solo toca la primera letra y deja el
 * resto como está, así que "JAZMIN DEL CABO" seguiría gritando. Y tampoco
 * alcanza con capitalizar todo a ciegas, porque el catálogo tiene cosas que
 * no son palabras:
 *
 *   - códigos de maceta: M17, C15, B22x24 — van tal cual, en mayúscula.
 *   - abreviaturas con punto: "Sansev.", "Arr.", "Passif."
 *   - conectores: "de", "del", "y" van en minúscula salvo al principio.
 *   - paréntesis: "(Pequeño)", "(S)" — la letra de adentro también cuenta.
 *
 * Es solo presentación: no toca lo que hay guardado en Firebase.
 */
export const formatearNombre = (nombre: string): string => {
  const limpio = nombre.trim().replace(/\s+/g, " ");
  if (!limpio) return "";

  return limpio
    .split(" ")
    .map((palabra, i) => capitalizarPalabra(palabra, i === 0))
    .join(" ");
};

const capitalizarPalabra = (palabra: string, esPrimera: boolean): string => {
  // Códigos de maceta (M17, C15, B22x24, 15x15): letra+números o solo
  // números. Son referencias del proveedor, se dejan en mayúscula.
  if (/^[a-zA-Z]?\d+([a-zA-Z]\d*)?$/.test(palabra)) return palabra.toUpperCase();

  const minuscula = palabra.toLowerCase();

  // Siglas del rubro, con o sin punto final: PH, VAR, ARR.
  const sinPunto = minuscula.replace(/\.$/, "");
  if (SIGLAS.has(sinPunto)) return palabra.toUpperCase();

  // Conectores en minúscula, salvo si abren el nombre.
  if (!esPrimera && CONECTORES.has(minuscula)) return minuscula;

  // El resto: primera letra de cada tramo en mayúscula. Los tramos salen de
  // separar por lo que no es letra —paréntesis, barras, guiones— para que
  // "(pequeño)" y "cinta/malamadre" también queden bien.
  return minuscula.replace(/(^|[^\p{L}\p{N}])(\p{L})/gu, (_, sep, letra) =>
    sep + letra.toUpperCase(),
  );
};

/** Lo que mira el buscador de una planta. */
export type PlantaBuscable = {
  nombre: string;
  descripcion?: string;
};

/**
 * Normaliza para comparar: sin tildes, sin mayúsculas y sin espacios de más.
 *
 * Sin esto, "cactus" no encuentra "Cáctus" ni "esporadico" encuentra
 * "esporádico", que es justo lo que se escribe apurado desde el celular.
 *
 * La ñ también pierde la virgulilla y queda como "n", así que "pequena"
 * encuentra "pequeña". No es correcto desde el idioma, pero sí es lo que
 * conviene a un buscador: en el teclado del celular la ñ cuesta.
 */
const normalizar = (texto: string): string =>
  texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();

/**
 * Busca en el nombre y en la descripción.
 *
 * Mira cada palabra por separado y las exige todas: así "monstera chica"
 * encuentra una planta que diga "Monstera" en el nombre y "chica" en la
 * descripción, cosa que una búsqueda de la frase entera no haría.
 *
 * Las categorías quedan fuera a propósito: 220 de las 267 plantas son
 * "INTERIOR", así que buscar esa palabra devolvía casi el catálogo entero.
 * Para filtrar por categoría están los botones, que hacen ese trabajo bien.
 */
export const coincideConBusqueda = (
  planta: PlantaBuscable,
  busqueda: string,
): boolean => {
  const terminos = normalizar(busqueda).split(/\s+/).filter(Boolean);
  if (terminos.length === 0) return true;

  const texto = normalizar(`${planta.nombre} ${planta.descripcion ?? ""}`);

  return terminos.every((termino) => texto.includes(termino));
};
