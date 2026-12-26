import { cumpleMeta, DEFINICION, type Dimension, type Fila, type Indicador } from '../../shared/dominio.ts'
import { useIdioma } from '../i18n.tsx'
import { useReporte } from '../reporte.tsx'
import { deEje, etiqueta, formatear } from '../utiles/formato.ts'

/** Barras de un indicador. En naranja, las que no cumplen su meta fija. Clic = filtro cruzado. */
export function Barras({ filas, dimension, indicador, ordenar = true }: {
  filas: Fila[]; dimension: Dimension; indicador: Indicador; ordenar?: boolean
}) {
  const { t, idioma } = useIdioma()
  const { filtros, alternar, fijo } = useReporte()
  const { meta } = DEFINICION[indicador]
  const elegidos = filtros[dimension]

  const lista = filas.map((f) => ({ id: f.id, valor: DEFINICION[indicador].valor(f) }))
  if (ordenar) lista.sort((a, b) => (b.valor ?? -Infinity) - (a.valor ?? -Infinity))

  const valores = lista.map((f) => f.valor ?? 0)
  const pos = (v: number) => (v / Math.max(meta, ...valores)) * 100

  return (
    <div className="flex grow flex-col">
      <ul className="flex grow flex-col justify-around gap-1">
        {lista.map(({ id, valor }) => {
          const v = valor ?? 0
          const falla = cumpleMeta(indicador, valor) === false
          const activo = elegidos.includes(id)
          const nombre = etiqueta(dimension, id, t, idioma)
          return (
            <li key={id}>
              <button type="button" aria-pressed={activo} disabled={fijo} onClick={() => alternar(dimension, id)}
                className={`grid w-full grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_4.75rem] items-center gap-3 rounded-md px-1 py-1.5 text-left text-[15px] enabled:hover:bg-plano ${
                  elegidos.length && !activo ? 'opacity-45' : ''}`}>
                <span className={activo ? 'font-bold' : ''}>{nombre}</span>
                <span className="relative block h-5" aria-hidden="true">
                  <span className={`absolute inset-y-0 left-0 rounded-r ${falla ? 'bg-naranja' : 'bg-azul'}`} style={{ width: `${pos(v)}%` }} />
                  <span className="absolute -inset-y-1.5 w-0.5 bg-texto" style={{ left: `calc(${pos(meta)}% - 1px)` }} />
                </span>
                <span className="text-right font-semibold tabular-nums">{formatear(indicador, valor)}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-texto2">
          <li className="flex items-center gap-2"><i className="h-3 w-3 rounded-sm bg-azul" />{t('dentro')}</li>
          <li className="flex items-center gap-2"><i className="h-3 w-3 rounded-sm bg-naranja" />{t('fuera')}</li>
          <li className="flex items-center gap-2"><i className="h-4 w-0.5 bg-texto" />{t('meta')}: {deEje(indicador, meta)}</li>
      </ul>
    </div>
  )
}
