import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { en, es, type Clave } from './textos.ts'

export type { Clave }
export type Idioma = 'es' | 'en'
type Contexto = {
  idioma: Idioma
  cambiar: () => void
  t: (clave: Clave, datos?: Record<string, string>) => string
}
const Ctx = createContext<Contexto | null>(null)
const GUARDADO = 'idioma'

function inicial(): Idioma {
  try {
    const g = localStorage.getItem(GUARDADO)
    if (g === 'es' || g === 'en') return g
  } catch { /* sin almacenamiento */ }
  return navigator.language.startsWith('en') ? 'en' : 'es'
}

export function ProveedorIdioma({ children }: { children: ReactNode }) {
  const [idioma, setIdioma] = useState<Idioma>(inicial)
  useEffect(() => {
    document.documentElement.lang = idioma
    try { localStorage.setItem(GUARDADO, idioma) } catch { /* sin almacenamiento */ }
  }, [idioma])
  const t: Contexto['t'] = (clave, datos = {}) =>
    (idioma === 'es' ? es : en)[clave].replace(/\{(\w+)\}/g, (_, k) => datos[k] ?? '')
  return (
    <Ctx.Provider value={{ idioma, t, cambiar: () => setIdioma(idioma === 'es' ? 'en' : 'es') }}>
      {children}
    </Ctx.Provider>
  )
}
export const useIdioma = () => useContext(Ctx)!
