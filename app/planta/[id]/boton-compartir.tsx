"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";

/**
 * Copia el link de la planta al portapapeles.
 *
 * Usa el menú nativo de compartir cuando el navegador lo tiene —en celular
 * abre WhatsApp, Instagram y el resto— y cae al portapapeles cuando no, que
 * es lo que pasa en casi todos los navegadores de escritorio.
 */
export default function BotonCompartir({
  nombre,
  url,
}: {
  readonly nombre: string;
  readonly url: string;
}) {
  const [copiado, setCopiado] = useState(false);

  const compartir = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `${nombre} · Milokira`, url });
        return;
      } catch {
        // Cancelar el menú nativo tira un error: no es un fallo, así que no
        // se avisa nada y tampoco se cae al portapapeles.
        return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Algunos navegadores niegan el portapapeles sin HTTPS o sin permiso.
      window.prompt("Copia el link de la planta:", url);
    }
  };

  return (
    <button
      type="button"
      onClick={compartir}
      className="inline-flex items-center justify-center gap-2 bg-white border-2 border-milokira-verde/40 text-milokira-verde hover:bg-milokira-verde hover:text-white font-bold px-5 py-3 rounded-full transition-colors"
    >
      {copiado ? (
        <>
          <Check size={16} strokeWidth={2.5} aria-hidden="true" />
          ¡Link copiado!
        </>
      ) : (
        <>
          <Link2 size={16} strokeWidth={2.5} aria-hidden="true" />
          Compartir
        </>
      )}
    </button>
  );
}
