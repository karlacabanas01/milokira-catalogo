import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, MapPin, Truck } from "lucide-react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../../firebaseConfig";
import { formatearNombre, estaDisponible } from "../../catalogoHelpers";
import { NEGOCIO } from "../../lib/negocio";
import BotonCompartir from "./boton-compartir";

/**
 * Página de una planta.
 *
 * Existe para que compartir sirva: es un server component, así que WhatsApp
 * y Google reciben el nombre, la foto y el precio en el HTML. Si fuera
 * cliente, la vista previa del link saldría vacía porque los datos llegan
 * después, por Firebase.
 */

type PlantaDetalle = {
  id: string;
  nombre: string;
  descripcion?: string;
  imagenUrl?: string;
  categorias?: string[];
  stock?: number;
  dificultad?: "facil" | "media" | "dificil";
  aptaMascotas?: "apta" | "moderada" | "toxica" | "sin-info";
  oferta?: { activa: boolean; precioOriginal: number; porcentaje: number };
  precio?: { valor?: number; tipo?: string; disponible?: boolean };
};

const traerPlanta = async (id: string): Promise<PlantaDetalle | null> => {
  try {
    const snap = await getDoc(doc(db, "Plantas", id));
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as PlantaDetalle;
  } catch {
    // Si Firebase falla devolvemos null y sale un 404 en vez de romper la
    // página: para quien abre el link es la misma experiencia.
    return null;
  }
};

const precioLegible = (planta: PlantaDetalle): string => {
  const valor = planta.precio?.valor;
  if (typeof valor !== "number" || valor <= 0) return "Consultar precio";
  return `$${valor.toLocaleString("es-CL")}`;
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const planta = await traerPlanta(id);
  if (!planta) return { title: "Planta no encontrada" };

  const nombre = formatearNombre(planta.nombre);
  const precio = precioLegible(planta);
  const descripcion =
    planta.descripcion?.trim() ||
    `${nombre} en Milokira, vivero en ${NEGOCIO.ciudad}. ${precio}. Despacho en ${NEGOCIO.ciudad} y envíos a todo Chile.`;

  return {
    title: nombre,
    description: descripcion.slice(0, 160),
    alternates: { canonical: `/planta/${planta.id}` },
    openGraph: {
      title: `${nombre} · ${precio}`,
      description: descripcion.slice(0, 200),
      url: `${NEGOCIO.sitio}/planta/${planta.id}`,
      type: "website",
      ...(planta.imagenUrl
        ? { images: [{ url: planta.imagenUrl, alt: nombre }] }
        : {}),
    },
    twitter: {
      card: planta.imagenUrl ? "summary_large_image" : "summary",
      title: `${nombre} · ${precio}`,
      description: descripcion.slice(0, 200),
      ...(planta.imagenUrl ? { images: [planta.imagenUrl] } : {}),
    },
  };
}

export default async function PaginaPlanta({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const planta = await traerPlanta(id);
  if (!planta) notFound();

  const nombre = formatearNombre(planta.nombre);
  const hayStock = estaDisponible(planta);
  const precio = precioLegible(planta);
  const oferta = planta.oferta?.activa ? planta.oferta : null;
  const url = `${NEGOCIO.sitio}/planta/${planta.id}`;

  const mensajeWhatsapp = encodeURIComponent(
    `Hola! Vi ${nombre} en el catálogo de Milokira y quiero consultar 🌿\n${url}`,
  );

  // Datos estructurados: es lo que hace que Google muestre el precio y la
  // disponibilidad en los resultados, no solo el título.
  const datosProducto = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: nombre,
    ...(planta.descripcion ? { description: planta.descripcion } : {}),
    ...(planta.imagenUrl ? { image: planta.imagenUrl } : {}),
    brand: { "@type": "Brand", name: NEGOCIO.nombre },
    ...(typeof planta.precio?.valor === "number" && planta.precio.valor > 0
      ? {
          offers: {
            "@type": "Offer",
            price: planta.precio.valor,
            priceCurrency: "CLP",
            availability: hayStock
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
            url,
          },
        }
      : {}),
  };

  return (
    <main className="min-h-screen px-4 py-6 sm:py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(datosProducto) }}
      />

      <div className="max-w-3xl mx-auto">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-milokira-verde hover:underline"
        >
          <ArrowLeft size={16} strokeWidth={2.5} aria-hidden="true" />
          Ver todo el catálogo
        </Link>

        <article className="mt-4 bg-white/80 backdrop-blur-sm border border-stone-200/80 rounded-2xl overflow-hidden shadow-sm">
          <div className="grid sm:grid-cols-2">
            <div className="relative aspect-square bg-stone-100">
              {planta.imagenUrl ? (
                <Image
                  src={planta.imagenUrl}
                  alt={nombre}
                  fill
                  sizes="(max-width: 640px) 100vw, 50vw"
                  className="object-cover"
                  priority
                />
              ) : (
                <div className="flex h-full items-center justify-center text-stone-400 text-sm">
                  Sin foto
                </div>
              )}
              {!hayStock && (
                <span className="absolute top-3 left-3 bg-stone-800/85 text-white text-xs font-bold px-3 py-1 rounded-full">
                  Agotada
                </span>
              )}
              {oferta && hayStock && (
                <span className="absolute top-3 left-3 bg-rose-500 text-white text-xs font-black px-3 py-1 rounded-full">
                  Oferta −{oferta.porcentaje}%
                </span>
              )}
              {hayStock && planta.stock === 1 && (
                <span className="absolute bottom-3 left-3 bg-amber-500 text-white text-xs font-black px-3 py-1 rounded-full uppercase tracking-wide">
                  Última unidad
                </span>
              )}
            </div>

            <div className="p-5 sm:p-6 flex flex-col">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-stone-800">
                {nombre}
              </h1>

              <div className="mt-2 flex items-baseline gap-2">
                {oferta && (
                  <span className="text-sm text-stone-400 line-through">
                    ${oferta.precioOriginal.toLocaleString("es-CL")}
                  </span>
                )}
                <span
                  className={`text-2xl font-black ${oferta ? "text-rose-500" : "text-milokira-verde"}`}
                >
                  {precio}
                </span>
              </div>

              {planta.descripcion && (
                <p className="mt-3 text-stone-600 text-sm leading-relaxed">
                  {planta.descripcion}
                </p>
              )}

              <div className="mt-5 flex flex-col gap-2.5">
                <a
                  href={`https://wa.me/${NEGOCIO.telefono.replace("+", "")}?text=${mensajeWhatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#1DA851] text-white font-bold px-5 py-3 rounded-full shadow-sm transition-colors"
                >
                  {hayStock ? "Consultar por WhatsApp" : "Preguntar si vuelve"}
                </a>

                <BotonCompartir nombre={nombre} url={url} />
              </div>

              <div className="mt-5 pt-4 border-t border-stone-200/80 space-y-1.5 text-xs text-stone-500">
                <p className="flex items-center gap-1.5">
                  <MapPin
                    size={13}
                    strokeWidth={2.5}
                    className="text-milokira-verde shrink-0"
                    aria-hidden="true"
                  />
                  Retiro en {NEGOCIO.ciudad}, sector Bicentenario
                </p>
                <p className="flex items-center gap-1.5">
                  <Truck
                    size={13}
                    strokeWidth={2.5}
                    className="text-milokira-verde shrink-0"
                    aria-hidden="true"
                  />
                  Delivery gratis sobre $15.000 · Envíos a todo Chile
                </p>
              </div>
            </div>
          </div>
        </article>
      </div>
    </main>
  );
}
