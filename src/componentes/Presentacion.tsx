import { useCallback, useEffect, useRef, useState } from 'react'
import { useIdioma } from '../i18n.tsx'
import { Fijo } from '../reporte.tsx'
import { Fondo } from './Fondo.tsx'
import { Icono } from './Iconos.tsx'
import { tarjeta } from './tarjetas.tsx'

const DIAPOSITIVAS = ['principal', 'indicadores', 'composicion', 'unidad', 'mapa', 'cateteres', 'maduracion', 'intervenciones']
const BASE = { ancho: 1000, alto: 620 }

/** Una tarjeta por pantalla. Funciona con flechas, espacio o un control remoto (RePág / AvPág). */
export function Presentacion({ alCerrar }: { alCerrar: () => void }) {
  const { t } = useIdioma()
  const [n, setN] = useState(0)
  const [zoom, setZoom] = useState(1)
  const caja = useRef<HTMLDialogElement>(null)
  const mover = useCallback((d: number) => setN((x) => Math.min(DIAPOSITIVAS.length - 1, Math.max(0, x + d))), [])

  useEffect(() => {
    const dialogo = caja.current!
    dialogo.showModal()
    // El navegador puede negar la pantalla completa; el diálogo ya cubre la ventana.
    dialogo.requestFullscreen?.().catch(() => {})
    let estuvo = false
    const pantalla = () => {
      if (document.fullscreenElement) estuvo = true
      else if (estuvo) alCerrar()
    }
    const medir = () => setZoom(Math.max(0.35, Math.min((innerWidth - 48) / BASE.ancho, (innerHeight - 110) / BASE.alto)))
    medir()
    addEventListener('resize', medir)
    document.addEventListener('fullscreenchange', pantalla)
    return () => {
      removeEventListener('resize', medir)
      document.removeEventListener('fullscreenchange', pantalla)
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    }
  }, [alCerrar])

  const tecla = (e: React.KeyboardEvent) => {
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); mover(1) }
    if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); mover(-1) }
  }
  const boton = 'grid size-11 place-items-center rounded-md hover:bg-campo2 disabled:opacity-35'

  return (
    <dialog ref={caja} onKeyDown={tecla} onCancel={(e) => { e.preventDefault(); alCerrar() }} aria-label={t('presentar')}
      className="sobre-campo isolate m-0 h-dvh max-h-none w-screen max-w-none bg-campo text-white open:flex open:flex-col">
      <Fondo className="text-white/10" />
      <div className="grid min-h-0 grow place-items-center overflow-auto p-4">
        <div key={n} className="text-texto" style={{ width: BASE.ancho, zoom }}><Fijo>{tarjeta(DIAPOSITIVAS[n])}</Fijo></div>
      </div>
      <div className="flex items-center justify-between px-4 pb-3">
        <span className="font-bold">{t('marca')}</span>
        <div className="flex items-center gap-1">
          <button type="button" className={boton} aria-label={t('previa')} disabled={n === 0} onClick={() => mover(-1)}><Icono nombre="izquierda" /></button>
          <span className="min-w-14 text-center tabular-nums" aria-live="polite">{n + 1} / {DIAPOSITIVAS.length}</span>
          <button type="button" className={boton} aria-label={t('siguiente')} disabled={n === DIAPOSITIVAS.length - 1} onClick={() => mover(1)}><Icono nombre="derecha" /></button>
          <button type="button" className={boton} aria-label={t('cerrar')} onClick={alCerrar}><Icono nombre="cerrar" /></button>
        </div>
      </div>
    </dialog>
  )
}
