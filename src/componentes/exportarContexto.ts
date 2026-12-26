import { createContext, useContext } from 'react'

interface Contexto {
  exportarPng: (id: string) => void
  exportarPdf: () => void
  ocupado: boolean
}
export const CtxExportar = createContext<Contexto | null>(null)
export const useExportar = () => useContext(CtxExportar)!
