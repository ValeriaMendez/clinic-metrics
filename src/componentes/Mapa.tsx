import { useState } from 'react'
import { DEFINICION, type Indicador } from '../../shared/dominio.ts'
import { useIdioma } from '../i18n.tsx'
import { useReporte } from '../reporte.tsx'
import { corto, formatear, nombreMes } from '../utiles/formato.ts'

const PASOS = 6

/** Cada unidad mes a mes. El azul es "más es mejor"; el naranja, "más es peor". */
export function Mapa({ indicador }: { indicador: Indicador }) {
  const { t, idioma } = useIdioma()
  const { datos, filtros, alternar, fijo } = useReporte()
  const [foco, setFoco] = useState<{ unidad: string; mes: string } | null>(null)
  const { valor, subirEsMejor } = DEFINICION[indicador]
  const { mapa, meses } = datos!

  const valores = mapa.flatMap((u) => u.meses.map(valor)).filter((v): v is number => v !== null)
  const [min, max] = [Math.min(...valores), Math.max(...valores)]
  const paso = (v: number) => (max === min ? 3 : Math.min(PASOS, 1 + Math.floor(((v - min) / (max - min)) * PASOS)))
  const rampa = subirEsMejor ? 'a' : 'n'
  const enFoco = foco && mapa.find((u) => u.unidad === foco.unidad)?.meses.find((m) => m.id === foco.mes)

  return (
    <div className="flex grow flex-col justify-between">
      <p className="mb-3 min-h-6 text-sm text-texto2">
        {foco && enFoco
          ? <><b className="text-base text-texto">{formatear(indicador, valor(enFoco))}</b> {t(`unidad.${foco.unidad}` as 'unidad.norte')}, {nombreMes(foco.mes, idioma, true)}</>
          : !fijo && t('mapaAyuda')}
      </p>
      <div className="overflow-x-auto">
        <div className="grid gap-0.5" onPointerLeave={() => setFoco(null)}
          style={{ gridTemplateColumns: `4.5rem repeat(${meses.length}, minmax(2.6rem, 1fr))` }}>
          <span className="sticky left-0 bg-superficie" />
          {meses.map((m) => <span key={m} className="pb-1 text-center text-sm text-texto2">{nombreMes(m, idioma)}</span>)}
          {mapa.map(({ unidad, meses: filas }) => [
            <span key={unidad} className="sticky left-0 z-10 flex items-center bg-superficie pr-2 text-[15px]">{t(`unidad.${unidad}`)}</span>,
            ...filas.map((f) => {
              const v = valor(f)
              const n = v === null ? 0 : paso(v)
              const activo = filtros.mes.includes(f.id)
              const atenuada = (filtros.mes.length && !activo) || (filtros.unidad.length && !filtros.unidad.includes(unidad))
              return (
                <button key={unidad + f.id} type="button" disabled={fijo} aria-pressed={activo}
                  aria-label={`${t(`unidad.${unidad}`)}, ${nombreMes(f.id, idioma, true)}: ${formatear(indicador, v)}`}
                  onClick={() => alternar('mes', f.id)} onPointerEnter={() => setFoco({ unidad, mes: f.id })}
                  onFocus={() => setFoco({ unidad, mes: f.id })} onBlur={() => setFoco(null)}
                  className={`h-14 rounded-sm text-sm font-semibold tabular-nums -outline-offset-2 enabled:hover:outline-2 enabled:hover:outline-texto ${atenuada ? 'opacity-45' : ''}`}
                  style={{ background: n ? `var(--${rampa}${n})` : 'var(--plano)', color: `var(--rampa-${n >= 4 ? 'alta' : 'baja'})` }}>
                  {corto(indicador, v)}
                </button>
              )
            }),
          ])}
        </div>
      </div>
      <div className="mt-4 flex items-center justify-end gap-2 text-sm text-texto2">
        {t('menos')}
        <span className="flex gap-0.5" aria-hidden="true">
          {Array.from({ length: PASOS }, (_, i) => <i key={i} className="h-3 w-6 rounded-xs" style={{ background: `var(--${rampa}${i + 1})` }} />)}
        </span>
        {t('mas')}
      </div>
    </div>
  )
}
