/** Una C abierta con la tendencia dentro; el punto naranja es el dato que pide atención. Igual a public/icono.svg, sin fondo. */
export const Marca = ({ tam = 32 }: { tam?: number }) => (
  <svg width={tam} height={tam} viewBox="8 8 48 48" aria-hidden="true" className="shrink-0">
    <g fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M33 12A20 20 0 1 0 52 31" />
      <path strokeWidth="5" d="M24 37l6-6 5 4 7-8" />
    </g>
    <circle cx="48.5" cy="15.5" r="6.5" fill="#ff8a3d" />
  </svg>
)
