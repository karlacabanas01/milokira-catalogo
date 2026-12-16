/**
 * Fondo ilustrado del catálogo: plantas dibujadas repetidas por toda la
 * página, igual que antes hacía el patrón de ladrillos.
 *
 * El PNG trae transparencia real, así que se apoya directo sobre el crema
 * del sitio sin necesidad de `mix-blend-mode`. Va muy atenuado para que
 * funcione como textura de fondo y no compita con las fotos del catálogo.
 *
 * Es `fixed`: el patrón se queda quieto y el contenido scrollea por encima.
 */
export default function FondoMacetas() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 select-none opacity-[0.14] sm:opacity-[0.17]"
      style={{
        backgroundImage: "url('/img/plantas-patron.png')",
        backgroundRepeat: "repeat",
        // El PNG es un patrón que ya trae el motivo repetido dos veces, así
        // que el tile se ve a la mitad de este número.
        backgroundSize: "640px 640px",
      }}
    />
  );
}
