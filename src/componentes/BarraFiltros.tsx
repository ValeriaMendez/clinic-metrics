import { useEffect, useRef, useState } from 'react'
import { ANTIGUEDADES, DIMENSIONES, PERIODOS, TURNOS, UNIDADES, type Dimension } from '../../shared/dominio.ts'
import { useIdioma } from '../i18n.tsx'
import { useReporte } from '../reporte.tsx'
import { etiqueta } from '../utiles/formato.ts'
import { Icono } from './Iconos.tsx'

function Selector({ dimension, opciones }: { dimension: Dimension; opciones: readonly string[] }) {
  const { t, idioma } = useIdioma()
  const { filtros, alternar } = useReporte()
  const [abierto, setAbierto] = useState(false)
  const caja = useRef<HTMLDivElement>(null)
  const boton = useRef<HTMLButtonElement>(null)
  const n = filtros[dimension].length

  useEffect(() => {
    if (!abierto) return
    const fuera = (e: PointerEvent) => { if (!caja.current?.contains(e.target as Node)) setAbierto(false) }
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAbierto(false); boton.current?.focus() } }
    document.addEventListener('pointerdown', fuera)
    document.addEventListener('keydown', tecla)
    return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', tecla) }
  }, [abierto])

  return (
    <div ref={caja} className="relative">
      <button ref={boton} type="button" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}
        className="flex h-11 items-center gap-2 rounded-md bg-superficie px-3 font-semibold">
        {t(dimension)}
        {n > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-campo px-1 text-xs text-white">{n}</span>}
        <Icono nombre="abajo" tam={16} />
      </button>
      {abierto && (
        <fieldset className="absolute top-12 left-0 z-20 w-60 rounded-md border border-linea bg-superficie p-1.5 shadow-xl">
          <legend className="sr-only">{t(dimension)}</legend>
          {opciones.map((o) => (
            <label key={o} className="flex min-h-10 cursor-pointer items-center gap-3 rounded px-2 hover:bg-plano">
              <input type="checkbox" className="size-4 accent-campo" checked={filtros[dimension].includes(o)} onChange={() => alternar(dimension, o)} />
              {etiqueta(dimension, o, t, idioma)}
            </label>
          ))}
        </fieldset>
      )}
    </div>
  )
}

export function BarraFiltros() {
  const { t, idioma } = useIdioma()
  const { filtros, setPeriodo, alternar, limpiar, sesion } = useReporte()
  const pastillas = DIMENSIONES.flatMap((d) => filtros[d].map((v) => ({ d, v })))
  return (
    <div role="group" aria-label={t('filtros')} className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label={t('periodo')} className="flex h-11 rounded-md bg-superficie p-1">
        {PERIODOS.map((p) => (
          <button key={p} type="button" aria-pressed={filtros.periodo === p} onClick={() => setPeriodo(p)}
            className={`rounded px-3 font-semibold whitespace-nowrap ${filtros.periodo === p ? 'bg-campo text-white' : 'hover:bg-plano'}`}>{t(p)}</button>
        ))}
      </div>
      {!sesion.unidad && <Selector dimension="unidad" opciones={UNIDADES} />}
      <Selector dimension="turno" opciones={TURNOS} />
      <Selector dimension="antiguedad" opciones={ANTIGUEDADES} />
      {pastillas.map(({ d, v }) => (
        <button key={d + v} type="button" onClick={() => alternar(d, v)} aria-label={`${t('quitar')}: ${etiqueta(d, v, t, idioma)}`}
          className="flex h-9 items-center gap-1.5 rounded-full bg-texto pr-2.5 pl-3.5 text-sm font-semibold text-plano">
          <span className="first-letter:uppercase">{etiqueta(d, v, t, idioma)}</span><Icono nombre="cerrar" tam={14} />
        </button>
      ))}
      {pastillas.length > 0 && <button type="button" onClick={limpiar} className="h-11 px-2 font-semibold underline underline-offset-4">{t('limpiar')}</button>}
    </div>
  )
}
