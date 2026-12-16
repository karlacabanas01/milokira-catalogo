"use client";

import { useState } from "react";
import { ChevronDown, Droplet, Sun, Thermometer, Scissors } from "lucide-react";
import { MdOutlinePets } from "react-icons/md";

/**
 * Cuidados básicos y preguntas frecuentes, al final del catálogo.
 *
 * Las preguntas van en acordeón: casi nadie las lee todas, y desplegadas
 * empujaban el footer demasiado abajo. Los cuidados sí van a la vista,
 * porque son cuatro ideas cortas y es lo que más se pregunta por WhatsApp.
 */

type Cuidado = {
  icono: typeof Droplet;
  titulo: string;
  texto: string;
};

const CUIDADOS: readonly Cuidado[] = [
  {
    icono: Droplet,
    titulo: "Riego",
    texto:
      "Mejor poco que mucho: la mayoría se muere ahogada, no de sed. Meté el dedo en la tierra y regá solo si los primeros dos centímetros están secos.",
  },
  {
    icono: Sun,
    titulo: "Luz",
    texto:
      "Luz abundante pero indirecta. El sol directo del mediodía les quema las hojas; cerca de una ventana con cortina es el lugar ideal.",
  },
  {
    icono: Thermometer,
    titulo: "Temperatura",
    texto:
      "Entre 15° y 25° están cómodas. Lejos de estufas y de corrientes de aire frío, que son los dos extremos que peor les caen.",
  },
  {
    icono: Scissors,
    titulo: "Mantención",
    texto:
      "Sacá las hojas secas o amarillas apenas aparezcan y limpiá el polvo con un paño húmedo, para que respiren bien.",
  },
];

/**
 * Escalas de las pills que lleva cada tarjeta del catálogo.
 *
 * Los colores son los mismos que usa `plant-card.tsx`: si se cambian allá,
 * hay que cambiarlos acá, porque esta sección es justamente la que explica
 * qué significa cada uno.
 */
const NIVELES_CUIDADO = [
  {
    gotas: 1,
    nombre: "Fácil",
    color: "text-sky-600 bg-sky-50 border-sky-200",
    detalle: "resistente, perdona olvidos",
  },
  {
    gotas: 2,
    nombre: "Media",
    color: "text-amber-600 bg-amber-50 border-amber-200",
    detalle: "riego regular",
  },
  {
    gotas: 3,
    nombre: "Exigente",
    color: "text-rose-600 bg-rose-50 border-rose-200",
    detalle: "necesita atención constante",
  },
] as const;

const NIVELES_MASCOTA = [
  {
    nombre: "Apta",
    color: "text-emerald-600 bg-emerald-50 border-emerald-200",
    detalle: "segura si la mordisquean",
  },
  {
    nombre: "Riesgo",
    color: "text-amber-600 bg-amber-50 border-amber-200",
    detalle: "puede irritar, mejor en alto",
  },
  {
    nombre: "Tóxica",
    color: "text-rose-600 bg-rose-50 border-rose-200",
    detalle: "mantener fuera de su alcance",
  },
] as const;

type Pregunta = {
  pregunta: string;
  respuesta: string;
};

const PREGUNTAS: readonly Pregunta[] = [
  {
    pregunta: "¿Cómo compro una planta?",
    respuesta:
      "Agregá al carro las que te gusten y mandanos el pedido por WhatsApp. Te confirmamos disponibilidad, el total y coordinamos la entrega.",
  },
  {
    pregunta: "¿Cuánto cuesta el despacho?",
    respuesta:
      "En el sector Bicentenario de Talca el delivery es gratis en compras sobre $15.000. A otras zonas de la ciudad tiene un valor adicional, y a regiones se envía por pagar.",
  },
  {
    pregunta: "¿Cómo puedo pagar?",
    respuesta:
      "Aceptamos transferencia, efectivo al momento de la entrega y tarjeta de débito o crédito.",
  },
  {
    pregunta: "¿Puedo encargar una planta que no está en el catálogo?",
    respuesta:
      "Sí, trabajamos con pedidos por encargo. Escribinos por WhatsApp contándonos qué buscás y te decimos si la podemos conseguir.",
  },
  {
    pregunta: "¿Qué pasa si mi planta llega dañada?",
    respuesta:
      "Escribinos por WhatsApp con una foto apenas la recibas y lo vemos juntas. Cada caso es distinto y buscamos la forma de solucionarlo.",
  },
  {
    pregunta: "¿Las plantas vienen con macetero?",
    respuesta:
      "En entregas dentro de Talca vienen en su macetero de cultivo. En envíos a regiones a veces las mandamos solo con su tierra, sin maceta: ocupan menos espacio y el envío te sale bastante más económico. Si preferís que viaje con maceta, avisanos y lo coordinamos.",
  },
  {
    pregunta: "¿Cómo viajan las plantas a regiones?",
    respuesta:
      "Las preparamos para que aguanten bien el viaje. Para abaratar el envío muchas veces van con la raíz y su tierra, envueltas y sin maceta, porque así ocupan menos volumen. Al llegar, plantala en una maceta con tierra y regala con moderación los primeros días.",
  },
];

export default function CuidadosYFaq() {
  // Solo una pregunta abierta a la vez: así la lista no se estira tanto que
  // haya que scrollear para volver a la que se estaba leyendo.
  const [abierta, setAbierta] = useState<number | null>(null);

  return (
    <section
      id="cuidados"
      className="max-w-3xl mx-auto mt-16 sm:mt-20 px-3 sm:px-6 scroll-mt-20"
    >
      {/* --- Cuidados básicos --- */}
      <div className="bg-white/70 backdrop-blur-sm border border-stone-200/80 rounded-2xl p-5 sm:p-6 shadow-sm">
        <h2 className="text-xl sm:text-2xl font-black tracking-tight text-stone-800 text-center">
          Cuidados básicos 🌿
        </h2>
        <p className="mt-1.5 text-center text-stone-600 text-sm max-w-lg mx-auto leading-snug">
          Lo esencial para que tu planta llegue feliz al próximo verano.
        </p>

        <ul className="mt-5 grid gap-4 sm:gap-5 sm:grid-cols-2">
          {CUIDADOS.map(({ icono: Icono, titulo, texto }) => (
            <li key={titulo} className="flex items-start gap-3">
              <span className="shrink-0 bg-milokira-verde/10 text-milokira-verde rounded-lg p-1.5">
                <Icono size={17} strokeWidth={2.2} aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-bold text-stone-800 text-sm sm:text-base">
                  {titulo}
                </h3>
                <p className="mt-0.5 text-stone-600 text-xs sm:text-sm leading-relaxed">
                  {texto}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* --- Qué dicen las pills de cada planta ---
           Va en lila para separarla de los cuidados: son dos cosas
           distintas y así se distinguen de un vistazo. */}
      <div className="mt-6 sm:mt-7 bg-milokira-lila/25 backdrop-blur-sm border border-milokira-lila/60 rounded-2xl p-5 sm:p-6 shadow-sm">
        <h2 className="text-xl sm:text-2xl font-black tracking-tight text-stone-800 text-center">
          Cómo leer el catálogo
        </h2>
        <p className="mt-1.5 text-center text-stone-600 text-sm max-w-lg mx-auto leading-snug">
          Cada planta lleva dos etiquetas: una te dice cuánto cuidado necesita y
          la otra, si convive bien con mascotas.
        </p>

        <div className="mt-5 grid gap-3 sm:gap-4 sm:grid-cols-2">
          <div className="bg-white/70 backdrop-blur-sm border border-stone-200/80 rounded-2xl p-4 sm:p-5 shadow-sm">
            <h3 className="font-bold text-stone-800 text-sm sm:text-base mb-3">
              💧 Cuánto cuidado necesita
            </h3>
            <ul className="space-y-2.5">
              {NIVELES_CUIDADO.map(({ gotas, nombre, color, detalle }) => (
                <li key={nombre} className="flex items-center gap-2.5 text-sm">
                  <span
                    className={`inline-flex items-center gap-0.5 shrink-0 px-2 py-0.5 rounded-full border ${color}`}
                  >
                    {Array.from({ length: gotas }).map((_, i) => (
                      <Droplet
                        key={i}
                        size={11}
                        strokeWidth={2.5}
                        className="fill-current"
                        aria-hidden="true"
                      />
                    ))}
                  </span>
                  <span className="font-bold text-stone-700">{nombre}</span>
                  <span className="text-stone-500 text-xs sm:text-sm">
                    — {detalle}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white/70 backdrop-blur-sm border border-stone-200/80 rounded-2xl p-4 sm:p-5 shadow-sm">
            <h3 className="font-bold text-stone-800 text-sm sm:text-base mb-3">
              🐾 Si tenés mascotas
            </h3>
            <ul className="space-y-2.5">
              {NIVELES_MASCOTA.map(({ nombre, color, detalle }) => (
                <li key={nombre} className="flex items-center gap-2.5 text-sm">
                  <span
                    className={`inline-flex items-center justify-center shrink-0 h-6 w-6 rounded-full border ${color}`}
                  >
                    <MdOutlinePets size={13} aria-hidden="true" />
                  </span>
                  <span className="font-bold text-stone-700">{nombre}</span>
                  <span className="text-stone-500 text-xs sm:text-sm">
                    — {detalle}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* --- Preguntas frecuentes --- */}
      <h2
        id="preguntas"
        className="mt-14 sm:mt-16 text-2xl sm:text-3xl font-black tracking-tight text-stone-800 text-center scroll-mt-20"
      >
        Preguntas frecuentes
      </h2>

      <div className="mt-6 space-y-2.5">
        {PREGUNTAS.map(({ pregunta, respuesta }, i) => {
          const estaAbierta = abierta === i;
          return (
            <div
              key={pregunta}
              className="bg-white/70 backdrop-blur-sm border border-stone-200/80 rounded-2xl overflow-hidden shadow-sm"
            >
              <button
                type="button"
                onClick={() => setAbierta(estaAbierta ? null : i)}
                aria-expanded={estaAbierta}
                aria-controls={`respuesta-${i}`}
                className="w-full flex items-center justify-between gap-3 text-left px-4 sm:px-5 py-3.5 hover:bg-white/60 transition-colors"
              >
                <span className="font-bold text-stone-800 text-sm sm:text-base">
                  {pregunta}
                </span>
                <ChevronDown
                  size={18}
                  strokeWidth={2.5}
                  aria-hidden="true"
                  className={`shrink-0 text-milokira-verde transition-transform duration-300 ${
                    estaAbierta ? "rotate-180" : ""
                  }`}
                />
              </button>
              {/* La respuesta queda siempre en el DOM y se oculta con CSS:
                  si se desmontara, Google no la indexaría y estas preguntas
                  son justo lo que la gente busca. */}
              <p
                id={`respuesta-${i}`}
                hidden={!estaAbierta}
                className="px-4 sm:px-5 pb-4 text-stone-600 text-sm leading-relaxed"
              >
                {respuesta}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
