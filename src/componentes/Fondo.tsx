import { useId } from 'react'

const PASO = 1600 // px que recorre cada vaso antes de repetirse
// Vasos de un lado a otro de la pantalla. `medio` es media onda y debe dividir PASO en partes pares.
const VASOS = [
  { arriba: '-6%', alto: 300, medio: 800, curva: 150, grosor: 110, celulas: 23, segundos: 48 },
  { arriba: '20%', alto: 220, medio: 400, curva: 120, grosor: 54, celulas: 31, segundos: 34 },
  { arriba: '44%', alto: 340, medio: 800, curva: -170, grosor: 130, celulas: 19, segundos: 60 },
  { arriba: '76%', alto: 240, medio: 400, curva: -130, grosor: 70, celulas: 29, segundos: 40 },
]

/** Fondo decorativo: vasos con células que avanzan sin parar. El contenedor necesita `isolate`. */
export function Fondo({ fijo = false, className }: { fijo?: boolean; className: string }) {
  const id = useId()
  return (
    <div aria-hidden="true" className={`pointer-events-none inset-0 -z-10 overflow-hidden ${fijo ? 'fixed' : 'absolute'} ${className}`}>
      {VASOS.map((v, i) => {
        const onda = (desde: number, tramos: number) =>
          `M${desde} ${v.alto / 2}q${v.medio / 2} ${v.curva} ${v.medio} 0${`t${v.medio} 0`.repeat(tramos - 1)}`
        const tramos = PASO / v.medio
        return (
          <svg key={i} className="vaso absolute left-0" height={v.alto}
            style={{ top: v.arriba, width: `calc(100% + ${PASO}px)`, animationDuration: `${v.segundos}s` }}>
            <pattern id={`${id}${i}`} width={PASO} height={v.alto} patternUnits="userSpaceOnUse">
              <g fill="none" stroke="currentColor">
                {/* El trazo sobra a los lados para que la unión entre repeticiones no se note. */}
                <path d={onda(-2 * v.medio, tramos + 4)} strokeWidth={v.grosor} opacity="0.5" />
                <path d={onda(0, tramos)} strokeWidth={v.grosor / 4} strokeLinecap="round"
                  pathLength={v.celulas} strokeDasharray="0 1" strokeDashoffset="0.5" />
              </g>
            </pattern>
            <rect width="100%" height="100%" fill={`url(#${id}${i})`} />
          </svg>
        )
      })}
    </div>
  )
}
