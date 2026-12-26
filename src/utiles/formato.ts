import { DEFINICION, type Conteo, type Dimension, type Indicador } from '../../shared/dominio.ts'
import type { Clave, Idioma } from '../i18n.tsx'

type T = (clave: Clave, datos?: Record<string, string>) => string

export const entero = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const unDecimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })
const esTasa = (i: Indicador) => i === 'infeccion'

export function formatear(i: Indicador, v: number | null): string {
  if (v === null) return '–'
  return esTasa(i) ? v.toFixed(2) : `${(v * 100).toFixed(1)}%`
}
/** Para las celdas del mapa: tiene que caber en un celular. */
export const corto = (i: Indicador, v: number | null) =>
  v === null ? '–' : esTasa(i) ? v.toFixed(1) : `${Math.round(v * 100)}%`
/** Marcas del eje y metas: con decimales solo cuando hacen falta. */
export const deEje = (i: Indicador, v: number) => (esTasa(i) ? unDecimal.format(v) : `${unDecimal.format(v * 100)}%`)

export interface Cambio { texto: string; sentido: -1 | 0 | 1; bueno: boolean | null }

export function cambioDe(i: Indicador, actual: Conteo, anterior: Conteo, t: T): Cambio | null {
  const [a, b] = [DEFINICION[i].valor(actual), DEFINICION[i].valor(anterior)]
  if (a === null || b === null) return null
  const dif = a - b
  const texto = esTasa(i) ? Math.abs(dif).toFixed(2) : `${Math.abs(dif * 100).toFixed(1)} ${t('puntos')}`
  const sentido = parseFloat(texto) === 0 ? 0 : dif > 0 ? 1 : -1
  return { texto, sentido, bueno: sentido === 0 ? null : (sentido > 0) === DEFINICION[i].subirEsMejor }
}

const local = (idioma: Idioma) => (idioma === 'es' ? 'es' : 'en-US')

export function nombreMes(mes: string, idioma: Idioma, largo = false): string {
  const f = new Date(`${mes}-15T00:00:00Z`)
  return largo
    ? f.toLocaleDateString(local(idioma), { month: 'long', year: 'numeric', timeZone: 'UTC' })
    : f.toLocaleDateString(local(idioma), { month: 'short', timeZone: 'UTC' }).slice(0, 3)
}

export const nombreFecha = (iso: string, idioma: Idioma) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(local(idioma), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

export const aIso = (dia: number) => new Date(dia * 86_400_000).toISOString().slice(0, 10)
export const fechaCorta = (dia: number, idioma: Idioma) =>
  new Date(dia * 86_400_000).toLocaleDateString(local(idioma), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export const etiqueta = (d: Dimension, valor: string, t: T, idioma: Idioma) =>
  d === 'mes' ? nombreMes(valor, idioma, true) : t(`${d}.${valor}` as Clave)
