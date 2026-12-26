import { cumpleMeta, DEFINICION, INDICADORES } from '../../shared/dominio.ts'
import { useIdioma } from '../i18n.tsx'
import { useReporte } from '../reporte.tsx'
import { cambioDe, deEje, formatear, type Cambio } from '../utiles/formato.ts'
import { Icono } from './Iconos.tsx'

export function Variacion({ cambio }: { cambio: Cambio | null }) {
  if (!cambio) return null
  const color = cambio.bueno === null ? 'text-texto2' : cambio.bueno ? 'text-bien' : 'text-mal'
  return (
    <span className={`inline-flex items-center gap-0.5 font-semibold whitespace-nowrap ${color}`}>
      {cambio.sentido !== 0 && <Icono nombre={cambio.sentido > 0 ? 'sube' : 'baja'} tam={14} />}{cambio.texto}
    </span>
  )
}

/** Los indicadores. El elegido manda en el resto de la página. */
export function Indicadores() {
  const { t } = useIdioma()
  const { datos, indicador, elegirIndicador, fijo } = useReporte()
  const r = datos!
  return (
    <section aria-label={t('indicadores')} className="flex min-w-0 flex-col rounded-lg bg-superficie p-2">
      {!fijo && <p className="px-3 pt-3 pb-2 text-sm text-texto2">{t('eligeIndicador')}</p>}
      <ul className="grid grow gap-0.5 sm:max-lg:grid-cols-2">
        {INDICADORES.map((i) => {
          const valor = DEFINICION[i].valor(r.actual)
          const cumple = cumpleMeta(i, valor)
          const activo = i === indicador
          return (
            <li key={i} className="flex">
              <button type="button" aria-pressed={activo} disabled={fijo} onClick={() => elegirIndicador(i)}
                className={`grid w-full grid-cols-[minmax(0,1fr)_auto] content-center items-baseline gap-x-3 rounded-md px-3 py-2 text-left ${
                  activo ? 'bg-campo text-white' : 'enabled:hover:bg-plano'}`}>
                <span className="font-semibold">{t(`i.${i}`)}</span>
                <span className="text-right text-xl font-bold">{formatear(i, valor)}</span>
                <span className={`flex items-center gap-1.5 text-sm ${activo ? 'text-white' : 'text-texto2'}`}>
                  {cumple !== null && (
                    <span className={`grid size-4 place-items-center rounded-full text-white ${cumple ? 'bg-[#007a5e]' : 'bg-[#c4540f]'}`}>
                      <Icono nombre={cumple ? 'si' : 'cerrar'} tam={11} />
                    </span>
                  )}
                  <span>{t('meta')} {deEje(i, DEFINICION[i].meta)}</span>
                </span>
                <span className={`text-right text-sm ${activo ? '[&_*]:text-white' : ''}`}><Variacion cambio={cambioDe(i, r.actual, r.anterior, t)} /></span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
