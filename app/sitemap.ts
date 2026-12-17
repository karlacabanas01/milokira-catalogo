import type { MetadataRoute } from "next";
import { collection, getDocs } from "firebase/firestore";
import { NEGOCIO } from "./lib/negocio";
import { db } from "./firebaseConfig";
import { estaDisponible } from "./catalogoHelpers";

/**
 * El sitemap lleva la portada y una entrada por planta a la venta.
 *
 * Las agotadas quedan fuera: siguen accesibles por link, pero no tiene
 * sentido que Google mande gente a algo que no se puede comprar.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const portada: MetadataRoute.Sitemap[number] = {
    url: NEGOCIO.sitio,
    lastModified: new Date(),
    changeFrequency: "weekly",
    priority: 1,
  };

  try {
    const snap = await getDocs(collection(db, "Plantas"));
    const plantas = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as Record<string, unknown>)
      .filter((p) =>
        estaDisponible(p as Parameters<typeof estaDisponible>[0]),
      )
      .map((p) => ({
        url: `${NEGOCIO.sitio}/planta/${p.id as string}`,
        lastModified: p.updated_at ? new Date(p.updated_at as string) : new Date(),
        changeFrequency: "weekly" as const,
        priority: 0.8,
      }));

    return [portada, ...plantas];
  } catch {
    // Si Firebase no responde, al menos se sirve la portada: un sitemap
    // incompleto es mejor que un 500 que Google reintenta a ciegas.
    return [portada];
  }
}
