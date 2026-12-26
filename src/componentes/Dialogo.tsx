import { useEffect, useId, useRef, type ReactNode } from 'react'
import { useIdioma } from '../i18n.tsx'
import { BotonIcono } from './Tarjeta.tsx'

export function Dialogo({ titulo, alCerrar, ancho = 'max-w-3xl', children }: {
  titulo: string; alCerrar: () => void; ancho?: string; children: ReactNode
}) {
  const { t } = useIdioma()
  const caja = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => { caja.current?.showModal() }, [])
  return (
    <dialog ref={caja} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); alCerrar() }}
      onPointerDown={(e) => { if (e.target === caja.current) alCerrar() }}
      className={`m-auto max-h-[92dvh] w-[calc(100vw-2rem)] ${ancho} overflow-auto rounded-lg bg-superficie text-texto backdrop:bg-black/60`}>
      <div className="p-5 sm:p-6">
        <header className="mb-4 flex items-start justify-between gap-4">
          <h2 id={id} className="text-2xl leading-tight font-bold">{titulo}</h2>
          <BotonIcono titulo={t('cerrar')} nombre="cerrar" onClick={alCerrar} />
        </header>
        {children}
      </div>
    </dialog>
  )
}
