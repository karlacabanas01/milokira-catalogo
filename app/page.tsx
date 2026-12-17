"use client";

import { useEffect, useState } from "react";
import PlantCard from "./components/plant-card";
import AgregarPlantaModal from "./components/agregar-planta-modal";

import Image from "next/image";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "./firebaseConfig";
import Link from "next/link";
import { Search, X, Truck, MapPin } from "lucide-react";
import { CartProvider } from "./context/CartContext";
import CartDrawer from "./components/cart-drawer";
import PlantChat from "./components/plant-chat";
import FondoMacetas from "./components/fondo-macetas";
import CuidadosYFaq from "./components/cuidados-y-faq";
import BotonHojas from "./components/boton-hojas";
import estilosFiltro from "./components/filtro-categoria.module.css";
import { useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebaseConfig";
import {
  estaDisponible,
  ordenarCatalogo,
  textoActualizacion,
  ultimaActualizacion,
  ORDENES,
  type OrdenCatalogo,
} from "./catalogoHelpers";

interface Planta {
  id: string;
  nombre: string;
  descripcion: string;
  imagenUrl: string;
  imagenPosition?: string;
  imagenZoom?: number;
  categorias: string[];
  stock?: number;
  dificultad?: "facil" | "media" | "dificil";
  aptaMascotas?: "apta" | "moderada" | "toxica" | "sin-info";
  oferta?: { activa: boolean; precioOriginal: number; porcentaje: number };
  /** Última vez que se tocó. Las cargadas antes del campo no lo traen. */
  updated_at?: string;
  // Datos de compra: solo se usan en modo admin, para ver el costo real.
  // No todas las plantas los tienen (las cargadas a mano no pasan por mercadería).
  precioCompraUnitaria?: number;
  unidadesCompradas?: number;
  plantasPorMaceta?: number;
  ivaCompra?: number;
  costo?: number;
  precio: {
    valor: number;
    tipo: string;
    disponible: boolean;
  };
}

/**
 * Filtros que cubren más de una categoría del catálogo.
 *
 * Las plantas se siguen guardando con su categoría propia en Firebase; esto
 * solo junta varias bajo un mismo botón. Un filtro que no esté acá busca
 * por su propio nombre.
 */
const CATEGORIAS_DEL_FILTRO: Record<string, readonly string[]> = {
  CACTUS_SUCULENTAS: ["CACTUS", "SUCULENTAS"],
};

/** Nombre visible de cada filtro. El resto se capitaliza solo. */
const ETIQUETA_FILTRO: Record<string, string> = {
  TODAS: "Todas",
  COLECCION: "Colección",
  CACTUS_SUCULENTAS: "Cactus y sucus",
};

export default function Home() {
  const [plantas, setPlantas] = useState<Planta[]>([]);
  const PAGE_SIZE = 8;
  const [categoriaActiva, setCategoriaActiva] = useState("TODAS");
  const [orden, setOrden] = useState<OrdenCatalogo>("destacados");
  const [busqueda, setBusqueda] = useState("");
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  // Modo admin = sesión real de Firebase. Antes era un flag que se activaba
  // con una clave incrustada en el bundle, así que cualquiera podía ponerlo.
  const [isAdmin, setIsAdmin] = useState(false);
  const router = useRouter();

  useEffect(() => {
    // Quien ya entró al panel ve el catálogo en modo admin sin volver a entrar.
    const cancelar = onAuthStateChanged(auth, (user) => setIsAdmin(!!user));
    return cancelar;
  }, []);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Reset visibleCount cuando cambia filtro/búsqueda — patrón derived state.
  // Mantenemos el último filtro/búsqueda como referencia y reseteamos en render.
  const [lastFilter, setLastFilter] = useState({
    cat: categoriaActiva,
    q: busqueda,
  });
  if (lastFilter.cat !== categoriaActiva || lastFilter.q !== busqueda) {
    setVisibleCount(PAGE_SIZE);
    setLastFilter({ cat: categoriaActiva, q: busqueda });
  }
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "Plantas"),
      (snapshot) => {
        const listaFirebase = snapshot.docs.map(
          (doc) =>
            ({
              id: doc.id,
              ...doc.data(),
            }) as Planta,
        );

        setPlantas(listaFirebase);
        setIsLoadingData(false);
      },
      (error) => {
        console.error("Error en Firebase: ", error);
        setIsLoadingData(false);
      },
    );

    return () => unsubscribe();
  }, []);

  const categorias = [
    "TODAS",
    "OFERTAS",
    "CACTUS_SUCULENTAS",
    "INTERIOR",
    "EXTERIOR",
    "COLECCION",
    "IMPLEMENTOS",
  ];

  const plantasFiltradas = ordenarCatalogo(
    plantas.filter((planta) => {
      const disponible = estaDisponible(planta);
      // Un filtro puede cubrir más de una categoría del catálogo: "Cactus y
      // sucus" es un solo botón pero las plantas siguen guardadas con su
      // categoría propia, así que acepta las dos.
      const categoriasDelFiltro = CATEGORIAS_DEL_FILTRO[categoriaActiva] ?? [
        categoriaActiva,
      ];
      const coincideCategoria =
        categoriaActiva === "TODAS" ||
        (categoriaActiva === "OFERTAS"
          ? planta.oferta?.activa === true
          : planta.categorias?.some((c) =>
              categoriasDelFiltro.includes(c.toUpperCase()),
            ));
      const coincideBusqueda =
        busqueda.trim() === "" ||
        planta.nombre.toLowerCase().includes(busqueda.toLowerCase());
      // En modo admin se ven todas, mezcladas con las disponibles en el
      // mismo orden alfabético; en público solo lo que se puede comprar.
      const visiblePorEstado = isAdmin || disponible;
      return visiblePorEstado && coincideCategoria && coincideBusqueda;
    }),
    orden,
  );

  // Sobre todas las plantas y no sobre las filtradas: la fecha del catálogo
  // no cambia según la categoría que se esté mirando.
  const actualizado = ultimaActualizacion(plantas);

  const [plantaAEditar, setPlantaAEditar] = useState<Planta | null>(null);

  const SkeletonCard = () => (
    <div className="bg-white rounded-xl overflow-hidden shadow-sm border-2 border-transparent relative flex flex-col">
      <div className="w-full aspect-[4/5] bg-gray-200 animate-pulse shrink-0"></div>
      <div className="p-3 sm:p-5 flex flex-col flex-grow justify-between">
        <div>
          <div className="h-6 bg-gray-200 rounded animate-pulse mb-3 w-3/4"></div>
          <div className="h-4 bg-gray-200 rounded animate-pulse mb-2 w-full"></div>
          <div className="h-4 bg-gray-200 rounded animate-pulse mb-6 w-2/3"></div>
        </div>
        <div className="flex items-center justify-between mt-auto">
          <div className="h-6 bg-gray-200 rounded animate-pulse w-1/3"></div>
          <div className="h-8 bg-gray-200 rounded animate-pulse w-1/4"></div>
        </div>
      </div>
    </div>
  );

  // SEGURIDAD
  const [logoClicks, setLogoClicks] = useState(0);
  const [isChatOpen, setIsChatOpen] = useState(false);

  // Cinco clics en el logo llevan al panel, donde se entra con la cuenta.
  // Ya no hay clave acá: la que había viajaba en el bundle a la vista de todos.
  const handleLogoClick = () => {
    const nuevosClics = logoClicks + 1;
    setLogoClicks(nuevosClics);

    if (nuevosClics === 5) {
      setLogoClicks(0);
      router.push("/admin");
    }
  };

  return (
    <CartProvider>
      <FondoMacetas />
      <main
        className="relative z-10 min-h-screen px-2 pb-8 overflow-x-hidden"
        style={{ fontFamily: "var(--font-quicksand), system-ui, sans-serif" }}
      >
        {isAdmin && (
          <button
            onClick={() => {
              setPlantaAEditar(null);
              setIsModalOpen(true);
            }}
            className="fixed bottom-6 right-6 z-cabecera bg-milokira-verde text-white w-14 h-14 rounded-full flex items-center justify-center shadow-lg hover:scale-110 hover:bg-green-700 transition-all duration-300 text-2xl pb-1"
            title="Agregar nueva planta"
          >
            +
          </button>
        )}

        {/* FAB WhatsApp para clientes */}
        {!isAdmin && (
          <a
            href="https://wa.me/56994955949?text=Hola%2C%20vi%20el%20cat%C3%A1logo%20de%20Milokira%20y%20quiero%20consultar%20por%20una%20planta%20%F0%9F%8C%BF"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Consultar por WhatsApp"
            className="group fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-40 inline-flex items-center gap-2 bg-[#25D366] hover:bg-[#1DA851] text-white pl-4 pr-5 py-3 rounded-full shadow-lg shadow-emerald-900/30 transition-all duration-300 hover:scale-105 active:scale-95"
          >
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              className="w-6 h-6 shrink-0"
            >
              <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448L.057 24zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
            </svg>
            <span className="text-sm font-bold hidden sm:inline">
              Pedir por WhatsApp
            </span>
            <span className="text-sm font-bold sm:hidden">Comprar</span>
          </a>
        )}

        <AgregarPlantaModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setPlantaAEditar(null);
          }}
          plantaAEditar={plantaAEditar}
        />

        {/* Barra superior: logo + redes sociales (encima del banner) */}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleLogoClick}
            aria-label="Logo Milokira"
            className="cursor-pointer select-none shrink-0 hover:scale-105 transition-transform duration-300"
          >
            <Image
              src="/img/logo.png"
              alt="Logo Milokira Plantitas"
              width={100}
              height={40}
              className="object-contain w-[90px] sm:w-[140px]"
              style={{ height: "auto" }}
              priority
            />
          </button>

          {/* Pill de ubicación */}
          <a
            href="#ubicacion"
            className="hidden xs:inline-flex items-center gap-1 sm:gap-1.5 bg-white/80 backdrop-blur-sm border border-milokira-verde/30 text-milokira-verde rounded-full px-2.5 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-xs font-bold shadow-sm hover:bg-white hover:scale-105 transition-all"
            title="Ver ubicación en el mapa"
          >
            <MapPin size={12} strokeWidth={2.5} className="shrink-0" />
            <span>
              Bicentenario, <span className="hidden sm:inline">Talca</span>
            </span>
          </a>

          <div className="flex items-center gap-1 sm:gap-3">
            {isAdmin && (
              <Link href="/admin/pedidos">
                <button className="bg-amber-500 text-white p-1.5 sm:px-4 sm:py-2 rounded-full flex items-center justify-center shadow-md hover:scale-105 hover:bg-amber-400 transition-all duration-300 font-bold gap-1.5 text-xs sm:text-sm">
                  <Truck size={14} strokeWidth={2.5} />
                  <span className="hidden sm:inline">Pedidos</span>
                </button>
              </Link>
            )}
            {isAdmin && (
              <Link href="/admin">
                <button className="bg-milokira-verde text-white px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-full flex items-center justify-center shadow-md hover:scale-105 hover:bg-milokira-verde/90 transition-all duration-300 font-bold text-[11px] sm:text-sm">
                  <span>Admin</span>
                </button>
              </Link>
            )}

            <a
              href="https://wa.me/56994955949"
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 sm:p-2.5 rounded-full hover:bg-milokira-lila/40 hover:scale-110 transition-all duration-300"
              title="WhatsApp"
            >
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                className="w-7 h-7 sm:w-8 sm:h-8 text-milokira-verde"
              >
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
              </svg>
            </a>
            <a
              href="https://www.tiktok.com/@milokira.plantas"
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 sm:p-2.5 rounded-full hover:bg-milokira-lila/40 hover:scale-110 transition-all duration-300"
              title="TikTok"
            >
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                className="w-7 h-7 sm:w-8 sm:h-8 text-milokira-verde"
              >
                <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 00-.79-.05A6.34 6.34 0 003.15 15.2a6.34 6.34 0 0010.86 4.46V13a8.28 8.28 0 005.58 2.17v-3.48a4.85 4.85 0 01-3.77-1.23V6.69h3.77z" />
              </svg>
            </a>
            <a
              href="https://www.instagram.com/milokira.plantitas/"
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 sm:p-2.5 rounded-full hover:bg-milokira-lila/40 hover:scale-110 transition-all duration-300"
              title="Instagram"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-7 h-7 sm:w-8 sm:h-8 text-milokira-verde"
              >
                <rect x="2" y="2" width="20" height="20" rx="5" />
                <circle cx="12" cy="12" r="5" />
                <circle
                  cx="17.5"
                  cy="6.5"
                  r="1"
                  fill="currentColor"
                  stroke="none"
                />
              </svg>
            </a>
          </div>
        </div>

        {/* Banner ilustrado */}
        <section className="relative max-w-7xl mx-auto mt-2 sm:mt-3 mb-8 sm:mb-10 px-2 sm:px-4">
          {/* Solo texto, centrado y bajo a propósito: el catálogo es lo que
              la clienta vino a ver, así que no hay que hacerla scrollear
              para llegar. Las plantas ya están en el patrón del fondo. */}
          <div className="relative w-full px-5 py-6 sm:px-8 sm:py-7">
            {/* Velo de crema: sin la caja blanca, el patrón de plantas
                pasaba justo por detrás de las letras y le comía la
                legibilidad al título. */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_48%_58%_at_50%_45%,rgba(247,244,235,0.82)_0%,rgba(247,244,235,0.45)_55%,rgba(247,244,235,0)_80%)]"
            />
            {/* Destello lila encima del velo. Va difuminado hasta
                transparente, así que no se le ve borde: solo tiñe el fondo
                justo donde está el título. */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_52%_62%_at_50%_42%,rgba(236,212,255,0.5)_0%,rgba(236,212,255,0.24)_45%,rgba(236,212,255,0)_75%)]"
            />
            <div className="relative text-center">
              <h1
                className="text-[1.75rem] sm:text-4xl md:text-[2.75rem] font-black tracking-tight text-stone-800 leading-[1.1] text-balance"
                style={{ fontFamily: "var(--font-geist-sans), system-ui, sans-serif" }}
              >
                {/* El buscador necesita leer la marca y la ciudad en el H1,
                    que el título visible ya no nombra. `sr-only` lo deja
                    disponible para Google y los lectores de pantalla sin
                    cambiar lo que se ve. */}
                <span className="sr-only">
                  Milokira, vivero en Talca, Región del Maule.{" "}
                </span>
                <span className="block">Catálogo de plantas</span>
                {/* `whitespace-nowrap`: si la frase se parte en dos líneas,
                    el subrayado lila queda solo bajo la última. */}
                <span className="relative inline-block mt-0.5 sm:mt-1 whitespace-nowrap text-[1.35rem] sm:text-[inherit]">
                  <span className="relative z-10 text-milokira-verde">
                    Elige la que más te guste 🌿
                  </span>
                  <span className="absolute inset-x-0 bottom-1 h-2.5 sm:h-3 bg-milokira-lila/60 -z-0 rounded-full" />
                </span>
              </h1>
              <p className="mt-2.5 text-stone-600 text-sm sm:text-base font-medium max-w-md mx-auto leading-snug">
                Las elegimos, las criamos y te las llevamos — con tres perros
                supervisando 🐾
              </p>

              {/* Chip de ubicación + envíos bajo el hero */}
              <a
                href="#ubicacion"
                className="mt-3.5 inline-flex flex-wrap items-center justify-center gap-2 bg-white/80 backdrop-blur-sm border border-milokira-verde/30 rounded-full px-3 sm:px-4 py-1.5 shadow-sm hover:bg-white hover:scale-105 transition-all"
                title="Ver ubicación en el mapa"
              >
                <span className="inline-flex items-center gap-1 text-milokira-verde text-xs sm:text-sm font-bold">
                  <MapPin size={14} strokeWidth={2.5} />
                  Bicentenario, Talca
                </span>
                <span className="text-stone-300">·</span>
                <span className="inline-flex items-center gap-1 text-stone-600 text-xs sm:text-sm font-medium">
                  <Truck size={14} strokeWidth={2.5} className="text-milokira-verde" />
                  Envíos a todo Chile
                </span>
              </a>

              {/* Solo aparece cuando hay fecha: las plantas cargadas antes
                  de que existiera el campo no tienen ninguna. */}
              {actualizado && (
                <p className="mt-2 text-[11px] sm:text-xs text-stone-500 font-medium">
                  Catálogo actualizado {textoActualizacion(actualizado)}
                </p>
              )}
            </div>

          </div>
        </section>

        {/* Los filtros llevan un halo de 4px alrededor del borde, así que
            necesitan más separación y más aire vertical que unas pills
            normales: con menos, los halos de dos filtros vecinos se pisan
            y el de arriba queda cortado. */}
        <div className="mb-8 sm:mb-10 max-w-3xl mx-auto flex sm:flex-wrap sm:justify-center gap-4 sm:gap-5 px-5 sm:px-8 py-3 overflow-x-auto scrollbar-hide snap-x snap-mandatory">
          {categorias.map((categoria) => {
            const activa = categoriaActiva === categoria;
            const label =
              ETIQUETA_FILTRO[categoria] ??
              categoria.charAt(0) + categoria.slice(1).toLowerCase();
            return (
              <button
                key={categoria}
                type="button"
                onClick={() => setCategoriaActiva(categoria)}
                aria-pressed={activa}
                className={`${estilosFiltro.filtro} ${activa ? estilosFiltro.activo : ""}`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="max-w-xl mx-auto mb-8 sm:mb-10 px-4 sm:px-8">
          <div className="relative group">
            <div className="absolute inset-0 bg-milokira-lila/20 rounded-full blur-md opacity-0 group-focus-within:opacity-100 transition-opacity duration-500" />
            <Search
              className="absolute left-4 top-1/2 -translate-y-1/2 text-milokira-verde/60 group-focus-within:text-milokira-verde transition-colors duration-300 z-10"
              size={18}
            />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Busca tu plantita 🔎"
              className="relative w-full pl-11 pr-10 py-3.5 bg-white/80 backdrop-blur-sm border-2 border-milokira-verde/20 rounded-full text-sm text-gray-700 font-medium placeholder:text-milokira-verde/40 placeholder:font-normal focus:outline-none focus:border-milokira-verde/50 focus:bg-white shadow-sm hover:shadow-md hover:border-milokira-verde/30 transition-all duration-300"
            />
            {busqueda && (
              <button
                onClick={() => setBusqueda("")}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-milokira-verde transition-colors z-10"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        {/* CTA "¿Dudas con tu planta?" — temporalmente oculto
      <div className="max-w-6xl mx-auto mb-6 sm:mb-8 px-1 sm:px-0">
        <button
          type="button"
          onClick={() => setIsChatOpen(true)}
          className="group relative w-full overflow-hidden bg-linear-to-r from-milokira-lila/10 via-white to-milokira-verde/10 border-2 border-milokira-lila/20 hover:border-milokira-lila/50 rounded-2xl px-4 sm:px-6 py-4 sm:py-5 flex items-center gap-3 sm:gap-4 text-left shadow-sm hover:shadow-lg hover:shadow-milokira-lila/20 transition-all duration-300 active:scale-[0.99]"
        >
          <div className="relative shrink-0">
            <div className="absolute inset-0 bg-milokira-lila/30 rounded-2xl blur-xl group-hover:bg-milokira-lila/50 transition-colors" />
            <div className="relative h-11 w-11 sm:h-12 sm:w-12 rounded-2xl bg-linear-to-br from-milokira-lila to-milokira-verde flex items-center justify-center shadow-md">
              <Leaf className="text-white" size={20} strokeWidth={2.5} />
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-0.5">
              <h3 className="font-black text-stone-800 text-sm sm:text-base tracking-tight">
                ¿Dudas con tu planta?
              </h3>
              <span className="bg-milokira-verde text-white text-[9px] font-black px-1.5 py-0.5 rounded-full">
                IA
              </span>
            </div>
            <p className="text-xs sm:text-sm text-stone-500 font-medium line-clamp-2">
              Pregúntale a Kira 🐶 — manda una foto o describe qué le pasa.
            </p>
          </div>

          <div className="shrink-0 hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-milokira-lila text-white text-xs font-bold shadow-md group-hover:bg-milokira-verde transition-colors">
            <Sparkles size={14} strokeWidth={2.5} />
            Preguntar
          </div>
        </button>
      </div>
      */}

        {/* Barra de orden. Solo aparece con resultados: sobre una lista
            vacía no hay nada que ordenar. */}
        {!isLoadingData && plantasFiltradas.length > 0 && (
          <div className="max-w-3xl mx-auto px-3 sm:px-6 mb-4 flex items-center justify-between gap-3">
            {/* El total va acá arriba; abajo del botón "Ver más" se dice
                cuántas se están viendo de ese total. */}
            <span className="text-xs sm:text-sm text-stone-500 font-medium">
              {plantasFiltradas.length}{" "}
              {plantasFiltradas.length === 1 ? "planta" : "plantas"}
            </span>

            <label className="flex items-center gap-2 text-xs sm:text-sm">
              <span className="text-stone-500 font-medium">Ordenar por</span>
              <select
                value={orden}
                onChange={(e) => setOrden(e.target.value as OrdenCatalogo)}
                className="bg-white border-2 border-stone-200 hover:border-milokira-verde/40 focus:border-milokira-verde focus:outline-none rounded-full px-3 py-1.5 font-bold text-stone-600 cursor-pointer transition-colors"
              >
                {ORDENES.map(({ valor, label }) => (
                  <option key={valor} value={valor}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        <div
          id="catalogo"
          className={`scroll-mt-24 grid ${categoriaActiva === "IMPLEMENTOS" ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-2"} gap-3 sm:gap-6 max-w-3xl mx-auto px-3 sm:px-6`}
        >
          {isLoadingData &&
            Array(6)
              .fill(0)
              .map((_, index) => <SkeletonCard key={`skeleton-${index}`} />)}

          {!isLoadingData &&
            plantasFiltradas.length > 0 &&
            plantasFiltradas.slice(0, visibleCount).map((planta) => (
              <PlantCard
                key={planta.id}
                planta={planta}
                isAdmin={isAdmin}
                onEdit={() => {
                  setPlantaAEditar(planta);
                  setIsModalOpen(true);
                }}
              />
            ))}
        </div>

        {/* Botón "Ver más". El `isolate` le da stacking context propio: las
            hojas del botón van con z-index negativo y sin esto se esconden
            detrás del fondo de la página en vez de detrás del botón. */}
        {!isLoadingData && plantasFiltradas.length > visibleCount && (
          <div className="isolate max-w-3xl mx-auto mt-8 sm:mt-10 px-4 flex flex-col items-center gap-2">
            <BotonHojas
              onClick={() =>
                setVisibleCount((c) =>
                  Math.min(c + PAGE_SIZE, plantasFiltradas.length),
                )
              }
            >
              Ver más plantitas
            </BotonHojas>
            <span className="text-xs text-stone-500 font-medium">
              Mostrando {visibleCount} de {plantasFiltradas.length}
            </span>
          </div>
        )}

        <CuidadosYFaq />

        <footer className="mt-20 bg-white/80 backdrop-blur-md border-t-2 border-milokira-lila/30 -mx-2 rounded-t-[40px]">
          <div className="max-w-6xl mx-auto px-6 sm:px-10 py-10 sm:py-14">
            <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-8">
              {/* Info de envíos */}
              <div className="text-left space-y-3 text-sm text-gray-600 font-medium flex-1 w-full">
                <h3 className="text-milokira-verde font-black text-lg sm:text-xl mb-4 tracking-tight text-center md:text-left">
                  Envíos y entregas 🌿
                </h3>

                <p className="flex items-start gap-2.5">
                  <span className="text-lg leading-tight shrink-0">📍</span>
                  <span className="leading-relaxed">
                    Ubicados en Talca, sector Bicentenario.
                  </span>
                </p>

                <p className="flex items-start gap-2.5">
                  <span className="text-lg leading-tight shrink-0">🛵</span>
                  <span className="leading-relaxed">
                    Delivery{" "}
                    <strong className="text-milokira-verde">GRATIS</strong> en
                    Bicentenario sobre $15.000 (valor adicional a otras zonas).
                  </span>
                </p>

                <p className="flex items-start gap-2.5">
                  <span className="text-lg leading-tight shrink-0">📦</span>
                  <span className="leading-relaxed">
                    Envíos a regiones por pagar. A veces viajan sin maceta,
                    solo con su tierra, para abaratar el envío.
                  </span>
                </p>

                {/* Redes sociales */}
                <div className="flex items-center justify-center md:justify-start gap-2 pt-3">
                  <a
                    href="https://wa.me/56994955949"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 rounded-full bg-milokira-verde/10 hover:bg-milokira-verde/20 transition-colors duration-300"
                    title="WhatsApp"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      className="w-4 h-4 text-milokira-verde"
                    >
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                    </svg>
                  </a>
                  <a
                    href="https://www.tiktok.com/@milokira.plantas"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 rounded-full bg-milokira-verde/10 hover:bg-milokira-verde/20 transition-colors duration-300"
                    title="TikTok"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      className="w-4 h-4 text-milokira-verde"
                    >
                      <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 00-.79-.05A6.34 6.34 0 003.15 15.2a6.34 6.34 0 0010.86 4.46V13a8.28 8.28 0 005.58 2.17v-3.48a4.85 4.85 0 01-3.77-1.23V6.69h3.77z" />
                    </svg>
                  </a>
                  <a
                    href="https://www.instagram.com/milokira.plantitas/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 rounded-full bg-milokira-verde/10 hover:bg-milokira-verde/20 transition-colors duration-300"
                    title="Instagram"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="w-4 h-4 text-milokira-verde"
                    >
                      <rect x="2" y="2" width="20" height="20" rx="5" />
                      <circle cx="12" cy="12" r="5" />
                      <circle
                        cx="17.5"
                        cy="6.5"
                        r="1"
                        fill="currentColor"
                        stroke="none"
                      />
                    </svg>
                  </a>
                </div>
              </div>

              {/* Mapa a la derecha */}
              <a
                id="ubicacion"
                href="https://maps.app.goo.gl/5t2bx7ibwKcC3KFq9"
                target="_blank"
                rel="noopener noreferrer"
                className="relative group w-full md:w-64 h-48 rounded-2xl overflow-hidden border border-milokira-verde/20 shadow-sm shrink-0 scroll-mt-24"
              >
                <iframe
                  src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3251.952879643688!2d-71.61052662333056!3d-35.40641850033452!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x9665c7935b087329%3A0xfa9cc1215a43c887!2smilokira-plantas!5e0!3m2!1ses-419!2scl!4v1774831833603!5m2!1ses-419!2scl"
                  className="w-full h-full pointer-events-none"
                  loading="lazy"
                  title="Ubicación Milokira"
                />
                <div className="absolute inset-0 bg-milokira-verde/0 group-hover:bg-milokira-verde/10 transition-colors duration-300 flex items-end justify-center pb-3">
                  <span className="bg-white/90 backdrop-blur-sm text-milokira-verde text-[10px] font-bold px-3 py-1.5 rounded-full shadow-md opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    Abrir en Google Maps
                  </span>
                </div>
              </a>
            </div>

            {/* Línea divisora y créditos */}
            <div className="border-t border-milokira-lila/20 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-gray-800 font-black tracking-widest uppercase text-sm">
                Milokira{" "}
                <span className="text-gray-400 font-normal text-xs">
                  · Cultivado con amor 🌿
                </span>
              </p>
              <p className="text-xs text-gray-500 font-medium">
                Página creada por{" "}
                <a
                  href="https://my-portfolio-three-eta-88.vercel.app/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-milokira-verde font-bold hover:text-milokira-lila transition-colors duration-300"
                >
                  karcabcas
                </a>
              </p>
            </div>
          </div>
        </footer>

      </main>
      <CartDrawer />
      <PlantChat isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} />
    </CartProvider>
  );
}
