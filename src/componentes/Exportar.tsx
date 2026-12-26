import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { DIMENSIONES } from '../../shared/dominio.ts'
import { ARCHIVO } from '../../shared/marca.ts'
import { useIdioma } from '../i18n.tsx'
import { Fijo, useReporte } from '../reporte.tsx'
import { descargar } from '../utiles/descargar.ts'
import { etiqueta, nombreFecha } from '../utiles/formato.ts'
import { CtxExportar } from './exportarContexto.ts'
import { tarjeta } from './tarjetas.tsx'

// Todo se exporta con ancho fijo y en claro: el archivo sale igual desde cualquier pantalla.
const ANCHO = 1500
const FILAS_PDF = [['principal', 'indicadores'], ['mapa', 'unidad'], ['composicion', 'cateteres'], ['maduracion', 'intervenciones'], ['turno', 'antiguedad']]

type Trabajo = { tipo: 'pdf' } | { tipo: 'png'; id: string }

export function ProveedorExportar({ children }: { children: ReactNode }) {
  const { t, idioma } = useIdioma()
  const { filtros, datos } = useReporte()
  const [trabajo, setTrabajo] = useState<Trabajo | null>(null)
  const [error, setError] = useState(false)
  const lienzo = useRef<HTMLDivElement>(null)

  const activos = DIMENSIONES.filter((d) => filtros[d].length)
    .map((d) => `${t(d)}: ${filtros[d].map((v) => etiqueta(d, v, t, idioma)).join(', ')}`)
  const pie = [`${t('periodo')}: ${t(filtros.periodo)}`, ...(activos.length ? activos : [t('sinFiltros')])].join('  |  ')
  const corte = datos ? `${t('corte')} ${nombreFecha(datos.corte, idioma)}` : ''

  useEffect(() => {
    if (!trabajo) return
    let vigente = true
    const generar = async () => {
      const [{ toCanvas }] = await Promise.all([import('html-to-image'), document.fonts.ready])
      // Dos cuadros más una pausa corta: los gráficos miden su espacio antes de dibujarse.
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      await new Promise((r) => setTimeout(r, 350))
      const bloques = [...lienzo.current!.querySelectorAll<HTMLElement>('[data-bloque]')]
      const fecha = datos!.corte
      const capturas: HTMLCanvasElement[] = []
      for (const b of bloques) capturas.push(await toCanvas(b, { pixelRatio: 2, backgroundColor: '#eef0f5' }))
      if (!vigente) return

      if (trabajo.tipo === 'png') {
        const png = await new Promise<Blob | null>((r) => capturas[0].toBlob(r, 'image/png'))
        if (!png) throw new Error('imagen vacía')
        descargar(png, `${ARCHIVO}-${trabajo.id}-${fecha}.png`)
        return
      }
      const { jsPDF } = await import('jspdf')
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true })
      const [w, h] = [pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight()]
      const margen = 10
      const arriba = 27
      const util = w - margen * 2
      const disponible = h - arriba - 12
      let y = arriba
      capturas.forEach((c, i) => {
        const escala = Math.min(1, disponible / ((c.height / c.width) * util))
        const [aw, ah] = [util * escala, (c.height / c.width) * util * escala]
        if (i && y + ah > arriba + disponible) { pdf.addPage(); y = arriba }
        pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', margen + (util - aw) / 2, y, aw, ah)
        y += ah + 4
      })
      const paginas = pdf.getNumberOfPages()
      for (let p = 1; p <= paginas; p++) {
        pdf.setPage(p)
        pdf.setTextColor('#14172a').setFont('helvetica', 'bold').setFontSize(14).text(`${t('marca')} - ${t('lema')}`, margen, 13)
        pdf.setTextColor('#535870').setFont('helvetica', 'normal').setFontSize(9)
        pdf.text(corte, w - margen, 13, { align: 'right' })
        const lineas = pdf.splitTextToSize(pie, util) as string[]
        pdf.text(lineas.length > 2 ? [lineas[0], `${lineas[1].slice(0, -3)}...`] : lineas, margen, 19)
        pdf.text(t('ficticio'), margen, h - 6)
        pdf.text(`${t('pagina')} ${p} / ${paginas}`, w - margen, h - 6, { align: 'right' })
      }
      descargar(pdf.output('blob'), `${ARCHIVO}-${fecha}.pdf`)
    }
    generar()
      .catch((e) => { console.error(e); if (vigente) setError(true) })
      .finally(() => { if (vigente) setTrabajo(null) })
    return () => { vigente = false }
    // Solo depende del trabajo: cambiar un filtro a mitad de una captura no debe reiniciarla.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [trabajo])

  const empezar = (nuevo: Trabajo) => { setError(false); setTrabajo(nuevo) }

  return (
    <CtxExportar.Provider value={{
      ocupado: trabajo !== null,
      exportarPdf: () => empezar({ tipo: 'pdf' }),
      exportarPng: (id) => empezar({ tipo: 'png', id }),
    }}>
      {children}
      {error && (
        <div role="alert" className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-center justify-between gap-4 rounded-md bg-texto px-4 py-3 text-plano">
          {t('errorExportar')}
          <button type="button" className="font-bold underline" onClick={() => setError(false)}>{t('cerrar')}</button>
        </div>
      )}
      {trabajo && createPortal(
        <div ref={lienzo} data-theme="light" aria-hidden="true" inert className="fixed top-0 bg-plano text-texto" style={{ left: -20_000, width: ANCHO }}>
          <Fijo>
            {trabajo.tipo === 'png'
              ? <div data-bloque className="w-[960px] bg-plano p-4">{tarjeta(trabajo.id)}</div>
              : FILAS_PDF.map((fila) => (
                <div key={fila[0]} data-bloque className={`grid gap-4 bg-plano ${
                  fila[0] === 'principal' ? 'grid-cols-[1.8fr_1fr]' : fila.length === 2 ? 'grid-cols-2' : ''}`}>
                  {fila.map(tarjeta)}
                </div>
              ))}
          </Fijo>
        </div>, document.body)}
    </CtxExportar.Provider>
  )
}
