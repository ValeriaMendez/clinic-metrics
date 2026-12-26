import { useId, useState, type ReactNode } from 'react'
import { pacientesMes } from '../../shared/dominio.ts'
import { useIdioma } from '../i18n.tsx'
import { useReporte } from '../reporte.tsx'
import { useExportar } from './exportarContexto.ts'
import { Icono } from './Iconos.tsx'

export function BotonIcono({ titulo, nombre, ...resto }: {
  titulo: string; nombre: Parameters<typeof Icono>[0]['nombre']
} & React.ComponentProps<'button'>) {
  return (
    <button type="button" aria-label={titulo} title={titulo} {...resto}
      className="grid size-9 place-items-center rounded-md text-texto2 hover:bg-plano hover:text-texto disabled:opacity-40">
      <Icono nombre={nombre} />
    </button>
  )
}

export function Tarjeta({ titulo, info, id, acciones, children, className = '' }: {
  titulo: string
  info?: string
  /** Nombre de la tarjeta en el catálogo de exportación. */
  id: string
  acciones?: ReactNode
  children: ReactNode
  className?: string
}) {
  const { t } = useIdioma()
  const { fijo, datos } = useReporte()
  const { exportarPng, ocupado } = useExportar()
  const [abierto, setAbierto] = useState(false)
  const idInfo = useId()
  const vacio = datos !== null && pacientesMes(datos.actual) === 0

  return (
    <section className={`flex min-w-0 flex-col rounded-lg bg-superficie p-5 ${className}`}>
      <header className="mb-3 flex items-start justify-between gap-3">
        <h2 className="pt-1.5 text-lg leading-snug font-bold">{titulo}</h2>
        {!fijo && (
          <div className="-mr-2 flex shrink-0">
            {acciones}
            {info && (
              <BotonIcono titulo={t('definicion')} nombre="info" aria-expanded={abierto} aria-controls={idInfo}
                onClick={() => setAbierto(!abierto)} />
            )}
            <BotonIcono titulo={t('png')} nombre="bajar" disabled={ocupado || vacio} onClick={() => exportarPng(id)} />
          </div>
        )}
      </header>
      {info && abierto && !fijo && <p id={idInfo} className="mb-4 max-w-prose rounded-md bg-plano p-3 text-sm">{info}</p>}
      {vacio ? <p className="grid grow place-items-center py-12 text-texto2">{t('sinDatos')}</p> : children}
    </section>
  )
}
