import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { INDICADORES, type Dimension, type Filtros, type Indicador, type Resumen, type Sesion } from '../shared/dominio.ts'
import { leerFiltros } from '../shared/resumen.ts'
import { api, aParametros, ErrorApi } from './api.ts'

export type Estado = 'cargando' | 'listo' | 'actualizando' | 'error' | 'denegado'

interface Contexto {
  sesion: Sesion
  datos: Resumen | null
  estado: Estado
  filtros: Filtros
  indicador: Indicador
  elegirIndicador: (i: Indicador) => void
  alternar: (d: Dimension, valor: string) => void
  setPeriodo: (p: Filtros['periodo']) => void
  limpiar: () => void
  reintentar: () => void
  /** true dentro de un PDF, una imagen o la presentación: sin controles ni animación. */
  fijo: boolean
}
const Ctx = createContext<Contexto | null>(null)
export const useReporte = () => useContext(Ctx)!

export function ProveedorReporte({ sesion, alVencer, children }: {
  sesion: Sesion; alVencer: () => void; children: ReactNode
}) {
  const [q, setQ] = useSearchParams()
  const filtros = useMemo(() => leerFiltros(q), [q])
  const indicador = INDICADORES.find((i) => i === q.get('ver')) ?? 'fistula'
  const consulta = aParametros(filtros).toString()
  const [datos, setDatos] = useState<Resumen | null>(null)
  const [estado, setEstado] = useState<Estado>('cargando')
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    const control = new AbortController()
    setEstado((e) => (e === 'listo' || e === 'actualizando' ? 'actualizando' : 'cargando'))
    api.reporte(leerFiltros(new URLSearchParams(consulta)), control.signal)
      .then((r) => { if (!control.signal.aborted) { setDatos(r); setEstado('listo') } })
      .catch((e) => {
        if (control.signal.aborted) return
        if (e instanceof ErrorApi && e.estado === 401) alVencer()
        else setEstado(e instanceof ErrorApi && e.estado === 403 ? 'denegado' : 'error')
      })
    return () => control.abort()
  }, [consulta, intento, alVencer])

  const escribir = (f: Filtros, ver = indicador) => {
    const nuevo = aParametros(f)
    if (f.periodo === '12m') nuevo.delete('periodo')
    if (ver !== 'fistula') nuevo.set('ver', ver)
    setQ(nuevo, { replace: true })
  }

  return (
    <Ctx.Provider value={{
      sesion, datos, estado, filtros, indicador, fijo: false,
      elegirIndicador: (i) => escribir(filtros, i),
      alternar: (d, v) => escribir({
        ...filtros, [d]: filtros[d].includes(v) ? filtros[d].filter((x) => x !== v) : [...filtros[d], v],
      }),
      setPeriodo: (periodo) => escribir({ ...filtros, periodo, mes: [] }),
      limpiar: () => escribir({ ...filtros, unidad: [], turno: [], antiguedad: [], mes: [] }),
      reintentar: () => setIntento((n) => n + 1),
    }}>
      {children}
    </Ctx.Provider>
  )
}

export function Fijo({ children }: { children: ReactNode }) {
  const valor = useReporte()
  return <Ctx.Provider value={{ ...valor, fijo: true }}>{children}</Ctx.Provider>
}
