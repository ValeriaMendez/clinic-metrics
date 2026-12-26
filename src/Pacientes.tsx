import { useEffect, useState } from 'react'
import { ALERTAS, type Alerta, type FichaPaciente } from '../shared/dominio.ts'
import { ARCHIVO } from '../shared/marca.ts'
import { api, aParametros } from './api.ts'
import { COLOR_TIPO } from './componentes/Graficos.tsx'
import { Historia } from './componentes/Historia.tsx'
import { Icono } from './componentes/Iconos.tsx'
import { useIdioma, type Clave } from './i18n.tsx'
import { useReporte } from './reporte.tsx'
import { descargarCsv } from './utiles/descargar.ts'
import { aIso, fechaCorta } from './utiles/formato.ts'

const PASO = 40
const COLUMNAS = {
  id: { clave: 'pac.codigo', valor: (p: FichaPaciente) => p.id },
  unidad: { clave: 'unidad', valor: (p: FichaPaciente) => p.unidad },
  turno: { clave: 'turno', valor: (p: FichaPaciente) => p.turno },
  tipo: { clave: 'pac.acceso', valor: (p: FichaPaciente) => p.tipo },
  dias: { clave: 'pac.dias', valor: (p: FichaPaciente) => p.diasAcceso },
  intervenciones: { clave: 'pac.int', valor: (p: FichaPaciente) => p.intervenciones },
  plan: { clave: 'pac.plan', valor: (p: FichaPaciente) => p.ultimoPlan ?? 0 },
  alertas: { clave: 'pac.alertas', valor: (p: FichaPaciente) => p.alertas.length },
} as const satisfies Record<string, { clave: Clave; valor: (p: FichaPaciente) => string | number }>
type Columna = keyof typeof COLUMNAS
const NUMERICAS: Columna[] = ['dias', 'intervenciones']

export function Pacientes() {
  const { t, idioma } = useIdioma()
  const { filtros, datos } = useReporte()
  const [lista, setLista] = useState<FichaPaciente[] | null>(null)
  const [error, setError] = useState(false)
  const [intento, setIntento] = useState(0)
  const [alerta, setAlerta] = useState<Alerta | null>(null)
  const [orden, setOrden] = useState<{ columna: Columna; baja: boolean }>({ columna: 'alertas', baja: true })
  const [visibles, setVisibles] = useState(PASO)
  const [abierto, setAbierto] = useState<FichaPaciente | null>(null)

  const consulta = aParametros({ ...filtros, mes: [] }).toString()
  useEffect(() => {
    const control = new AbortController()
    api.pacientes(filtros, control.signal)
      .then((l) => { if (!control.signal.aborted) { setLista(l); setError(false) } })
      .catch(() => { if (!control.signal.aborted) setError(true) })
    return () => control.abort()
    // `consulta` resume los filtros que cambian esta lista.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [consulta, intento])

  if (error) {
    return (
      <div role="alert" className="grid min-h-60 place-content-center justify-items-center gap-3 rounded-lg bg-superficie p-6">
        <p className="text-xl font-bold">{t('errorCarga')}</p>
        <button type="button" onClick={() => setIntento((n) => n + 1)} className="h-11 rounded-md bg-campo px-5 font-semibold text-white">{t('reintentar')}</button>
      </div>
    )
  }
  if (!lista) return <div className="h-96 animate-pulse rounded-lg bg-superficie" aria-label={t('cargando')} />

  const { valor } = COLUMNAS[orden.columna]
  const filas = lista.filter((p) => !alerta || p.alertas.includes(alerta)).sort((a, b) => {
    const [x, y] = [valor(a), valor(b)]
    const c = typeof x === 'string' ? x.localeCompare(String(y)) : x - Number(y)
    return (orden.baja ? -c : c) || b.diasAcceso - a.diasAcceso
  })

  const csv = () => descargarCsv([
    Object.values(COLUMNAS).map((c) => t(c.clave)),
    ...filas.map((p) => [p.id, t(`unidad.${p.unidad}`), t(`turno.${p.turno}`), t(`tipo.${p.tipo}`), p.diasAcceso, p.intervenciones,
      p.ultimoPlan === null ? null : aIso(p.ultimoPlan), p.alertas.map((a) => t(`alerta.${a}`)).join('; ')]),
  ], `${ARCHIVO}-pacientes-${datos?.corte ?? ''}.csv`)

  const filtro = (a: Alerta | null, n: number, nombre: string) => (
    <button key={nombre} type="button" aria-pressed={alerta === a} onClick={() => { setAlerta(a); setVisibles(PASO) }}
      className={`grid min-w-36 grow basis-0 content-between gap-1 rounded-lg p-4 text-left ${alerta === a ? 'bg-campo text-white' : 'bg-superficie hover:bg-linea'}`}>
      <span className="text-3xl leading-none font-bold">{n}</span>
      <span className="text-sm leading-snug">{nombre}</span>
    </button>
  )

  return (
    <div className="grid gap-4">
      <div role="group" aria-label={t('pac.alertas')} className="flex flex-wrap gap-2">
        {filtro(null, lista.length, t('pac.todos'))}
        {ALERTAS.map((a) => filtro(a, lista.filter((p) => p.alertas.includes(a)).length, t(`alerta.${a}`)))}
      </div>
      <section className="min-w-0 rounded-lg bg-superficie p-5">
        <header className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold" aria-live="polite">{t('pac.cuenta', { n: String(filas.length) })}</h2>
            <p className="text-sm text-texto2">{t('pac.corte')}</p>
          </div>
          <button type="button" onClick={csv} disabled={!filas.length} className="flex h-11 items-center gap-2 rounded-md px-3 font-semibold hover:bg-plano disabled:opacity-40"><Icono nombre="bajar" />{t('csv')}</button>
        </header>
        {filas.length === 0 ? <p className="py-12 text-center text-texto2">{t('pac.ninguno')}</p> : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t('vista.pacientes')}>
            <table className="w-full min-w-[62rem] text-[15px]">
              <thead>
                <tr className="border-b border-linea">
                  {(Object.keys(COLUMNAS) as Columna[]).map((c) => {
                    const activa = orden.columna === c
                    return (
                      <th key={c} scope="col" aria-sort={activa ? (orden.baja ? 'descending' : 'ascending') : 'none'} className={`p-0 ${NUMERICAS.includes(c) ? 'text-right' : 'text-left'}`}>
                        <button type="button" onClick={() => setOrden({ columna: c, baja: activa ? !orden.baja : NUMERICAS.includes(c) || c === 'alertas' })}
                          className={`inline-flex min-h-11 items-center gap-1 px-2 text-sm font-semibold hover:text-texto ${activa ? 'text-texto' : 'text-texto2'}`}>
                          {t(COLUMNAS[c].clave)}{activa && <Icono nombre={orden.baja ? 'baja' : 'sube'} tam={13} />}
                        </button>
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {filas.slice(0, visibles).map((p) => (
                  <tr key={p.id} className="border-b border-linea last:border-0">
                    <td className="px-2">
                      <button type="button" onClick={() => setAbierto(p)} aria-label={t('pac.historia', { id: p.id })}
                        className="min-h-11 font-bold whitespace-nowrap underline decoration-gris underline-offset-4 hover:decoration-texto">{p.id}</button>
                    </td>
                    <td className="px-2">{t(`unidad.${p.unidad}`)}</td>
                    <td className="px-2">{t(`turno.${p.turno}`)}</td>
                    <td className="px-2"><span className="flex items-center gap-2"><i className="size-3 rounded-sm" style={{ background: COLOR_TIPO[p.tipo] }} />{t(`tipo.${p.tipo}`)}</span></td>
                    <td className="px-2 text-right tabular-nums">{p.diasAcceso.toLocaleString('en-US')}</td>
                    <td className="px-2 text-right tabular-nums">{p.tipo === 'cateter' ? '–' : p.intervenciones}</td>
                    <td className="px-2 whitespace-nowrap">{p.ultimoPlan === null ? t('pac.sinPlan') : fechaCorta(p.ultimoPlan, idioma)}</td>
                    <td className="px-2 py-1.5">
                      <span className="flex flex-wrap gap-1">
                        {p.alertas.map((a) => <span key={a} className="rounded bg-(--n1) px-2 py-0.5 text-sm">{t(`alerta.${a}`)}</span>)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {filas.length > visibles && (
          <button type="button" onClick={() => setVisibles(visibles + PASO)} className="mt-3 h-11 w-full rounded-md bg-plano font-semibold hover:bg-linea">{t('pac.masFilas')}</button>
        )}
      </section>
      {abierto && <Historia paciente={abierto} alCerrar={() => setAbierto(null)} />}
    </div>
  )
}
