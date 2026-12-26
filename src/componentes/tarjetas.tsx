import type { ReactNode } from 'react'
import { DEFINICION, INTERVENCIONES, TRAMOS, type Tramo } from '../../shared/dominio.ts'
import { useIdioma, type Clave } from '../i18n.tsx'
import { useReporte } from '../reporte.tsx'
import { cambioDe, entero, formatear, nombreMes } from '../utiles/formato.ts'
import { Barras } from './Barras.tsx'
import { Composicion, Leyenda, Tendencia } from './Graficos.tsx'
import { Indicadores } from './Indicadores.tsx'
import { Mapa } from './Mapa.tsx'
import { Tarjeta } from './Tarjeta.tsx'

const Hallazgo = ({ children, texto }: { children: ReactNode; texto?: string }) => (
  <div className="mb-5">
    <p className="text-2xl leading-tight font-bold text-balance lg:text-3xl">{children}</p>
    {texto && <p className="mt-2 max-w-prose text-texto2">{texto}</p>}
  </div>
)

/** El hallazgo escrito, la cifra y su historia por mes. */
function Principal() {
  const { t } = useIdioma()
  const { datos, indicador } = useReporte()
  const r = datos!
  const { valor } = DEFINICION[indicador]
  const cambio = cambioDe(indicador, r.actual, r.anterior, t)
  const [sube, baja, igual] = t(`f.${indicador}`).split('|')
  const titulo = !cambio ? t(`i.${indicador}`)
    : cambio.sentido === 0 ? igual : `${cambio.sentido > 0 ? sube : baja} ${cambio.texto}`

  const unidades = r.unidades.map((u) => ({ id: u.id, v: valor(u) }))
    .filter((u): u is { id: string; v: number } => u.v !== null).sort((a, b) => b.v - a.v)
  const [alta, bajaU] = [unidades[0], unidades.at(-1)]

  return (
    <Tarjeta id="principal" titulo={t(`i.${indicador}`)} info={t(`d.${indicador}`)}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
        <div className="max-w-[34rem] grow basis-72">
          <p className="text-3xl leading-tight font-bold text-balance lg:text-4xl">{titulo}</p>
          {unidades.length > 1 && (
            <p className="mt-2 text-texto2">
              {t('extremos', {
                alta: t(`unidad.${alta.id}` as Clave), va: formatear(indicador, alta.v),
                baja: t(`unidad.${bajaU!.id}` as Clave), vb: formatear(indicador, bajaU!.v),
              })}
            </p>
          )}
        </div>
        <div>
          <p className="text-5xl leading-none font-bold">{formatear(indicador, valor(r.actual))}</p>
          <p className="mt-2 text-sm text-texto2">{t(`u.${indicador}`)}</p>
          <p className="text-sm text-texto2">{t('antes', { v: formatear(indicador, valor(r.anterior)) })}</p>
        </div>
      </div>
      <Tendencia indicador={indicador} />
    </Tarjeta>
  )
}

const DESGLOSES = {
  unidad: { titulo: 'porUnidad', filas: 'unidades' },
  turno: { titulo: 'porTurno', filas: 'turnos' },
  antiguedad: { titulo: 'porAntiguedad', filas: 'antiguedades' },
} as const

function Desglose({ dimension }: { dimension: keyof typeof DESGLOSES }) {
  const { t } = useIdioma()
  const { indicador, datos } = useReporte()
  const { titulo, filas } = DESGLOSES[dimension]
  return (
    <Tarjeta id={dimension} titulo={t(titulo, { i: t(`i.${indicador}`) })} info={`${t(`d.${indicador}`)} ${t('clicFiltrar')}`}>
      <Barras filas={datos![filas]} dimension={dimension} indicador={indicador} ordenar={dimension === 'unidad'} />
    </Tarjeta>
  )
}

function Meses() {
  const { t } = useIdioma()
  const { indicador } = useReporte()
  return (
    <Tarjeta id="mapa" titulo={t('mapa', { i: t(`i.${indicador}`) })} info={`${t(`d.${indicador}`)} ${t('mapaAyuda')}`}>
      <Mapa indicador={indicador} />
    </Tarjeta>
  )
}

function Reparto() {
  const { t } = useIdioma()
  return <Tarjeta id="composicion" titulo={t('composicion')} info={t('composicionInfo')}><Composicion /></Tarjeta>
}

const COLOR_TRAMO: Record<Tramo, string> = { '0-30': 'var(--n2)', '31-90': 'var(--n3)', '91-180': 'var(--n4)', '181+': 'var(--n6)' }

function Cateteres() {
  const { t, idioma } = useIdioma()
  const { cateteres, ultimoMes } = useReporte().datos!
  const filas = cateteres.map((c) => ({ ...c, total: TRAMOS.reduce((s, k) => s + c.tramos[k], 0) })).sort((a, b) => b.total - a.total)
  const total = filas.reduce((s, f) => s + f.total, 0)
  const largos = filas.reduce((s, f) => s + f.tramos['91-180'] + f.tramos['181+'], 0)
  const maximo = Math.max(1, ...filas.map((f) => f.total))
  return (
    <Tarjeta id="cateteres" titulo={t('cat.nombre')} info={t('cat.info')}>
      <Hallazgo texto={t('cat.texto', { t: String(total), m: nombreMes(ultimoMes, idioma, true) })}>
        {largos === 0 ? t('cat.cero') : largos === 1 ? t('cat.uno') : t('cat.titulo', { n: String(largos) })}
      </Hallazgo>
      <ul className="grid grow content-around gap-3">
        {filas.map((f) => (
          <li key={f.motivo} className="grid grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_2rem] items-center gap-3 text-[15px]">
            <span>{t(`motivo.${f.motivo}`)}</span>
            <span className="flex h-6 gap-0.5" style={{ width: `${(f.total / maximo) * 100}%` }}>
              {TRAMOS.filter((k) => f.tramos[k]).map((k) => (
                <span key={k} role="img" title={`${f.tramos[k]}: ${k} ${t('dias')}`} aria-label={`${k} ${t('dias')}: ${f.tramos[k]}`}
                  className="rounded-sm" style={{ flex: f.tramos[k], background: COLOR_TRAMO[k] }} />
              ))}
            </span>
            <b className="text-right tabular-nums">{f.total}</b>
          </li>
        ))}
      </ul>
      <div className="mt-5">
        <Leyenda>
          {TRAMOS.map((k) => <li key={k} className="flex items-center gap-2"><i className="size-3 rounded-sm" style={{ background: COLOR_TRAMO[k] }} />{k} {t('dias')}</li>)}
        </Leyenda>
      </div>
    </Tarjeta>
  )
}

function Maduracion() {
  const { t } = useIdioma()
  const { evaluadas, maduras, madurasConAyuda } = useReporte().datos!.actual
  const partes = [
    { clave: 'mad.sola', n: maduras - madurasConAyuda, color: 'var(--azul)' },
    { clave: 'mad.ayuda', n: madurasConAyuda, color: 'var(--verde)' },
    { clave: 'mad.no', n: evaluadas - maduras, color: 'var(--naranja)' },
  ] as const
  return (
    <Tarjeta id="maduracion" titulo={t('mad.nombre')} info={t('mad.info')}>
      <Hallazgo texto={evaluadas ? t('mad.texto', { n: String(evaluadas) }) : undefined}>
        {evaluadas ? t('mad.titulo', { p: String(Math.round((maduras / evaluadas) * 100)) }) : t('mad.cero')}
      </Hallazgo>
      {evaluadas > 0 && (
        <div className="flex grow flex-col justify-around gap-6">
          <div className="flex h-7 gap-0.5" aria-hidden="true">
            {partes.filter((p) => p.n).map((p) => <span key={p.clave} className="rounded" style={{ flex: p.n, background: p.color }} />)}
          </div>
          <ul className="grid gap-3">
            {partes.map((p) => (
              <li key={p.clave} className="flex items-baseline gap-3">
                <i className="size-3 shrink-0 rounded-sm" style={{ background: p.color }} />
                <span className="grow">{t(p.clave)}</span>
                <span className="text-texto2">{p.n}</span>
                <b className="w-14 text-right text-xl">{Math.round((p.n / evaluadas) * 100)}%</b>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Tarjeta>
  )
}

function Intervenciones() {
  const { t } = useIdioma()
  const { actual } = useReporte().datos!
  const filas = INTERVENCIONES.map((k) => ({ k, n: actual[k] }))
  const total = filas.reduce((s, f) => s + f.n, 0)
  const anios = (actual.fistula + actual.injerto) / 12
  const maximo = Math.max(1, ...filas.map((f) => f.n))
  return (
    <Tarjeta id="intervenciones" titulo={t('int.nombre')} info={t('int.info')}>
      <Hallazgo>{t('int.texto', { r: anios ? (total / anios).toFixed(1) : '0' })}</Hallazgo>
      <ul className="grid grow content-around gap-4">
        {filas.map((f) => (
          <li key={f.k} className="grid grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_3rem] items-center gap-3">
            <span>{t(`ev.${f.k}`)}</span>
            <span className="h-6 rounded-r bg-azul" style={{ width: `${(f.n / maximo) * 100}%` }} />
            <b className="text-right tabular-nums">{entero.format(f.n)}</b>
          </li>
        ))}
      </ul>
    </Tarjeta>
  )
}

// El panel, el PDF, las imágenes y la presentación usan estas mismas tarjetas.
const CATALOGO: Record<string, () => ReactNode> = {
  principal: () => <Principal />,
  indicadores: () => <Indicadores />,
  unidad: () => <Desglose dimension="unidad" />,
  turno: () => <Desglose dimension="turno" />,
  antiguedad: () => <Desglose dimension="antiguedad" />,
  mapa: () => <Meses />,
  composicion: () => <Reparto />,
  cateteres: () => <Cateteres />,
  maduracion: () => <Maduracion />,
  intervenciones: () => <Intervenciones />,
}

export const tarjeta = (id: string) => <div key={id} className="grid min-w-0">{CATALOGO[id]()}</div>
