import { useCallback, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { pacientesMes, type Sesion } from '../../shared/dominio.ts'
import { useIdioma } from '../i18n.tsx'
import { useReporte } from '../reporte.tsx'
import { useTema } from '../tema.ts'
import { nombreFecha } from '../utiles/formato.ts'
import { BarraFiltros } from './BarraFiltros.tsx'
import { useExportar } from './exportarContexto.ts'
import { Fondo } from './Fondo.tsx'
import { Icono } from './Iconos.tsx'
import { Marca } from './Marca.tsx'
import { Presentacion } from './Presentacion.tsx'

export const VISTAS = [
  { ruta: '/', clave: 'vista.resumen' }, { ruta: '/accesos', clave: 'vista.accesos' },
  { ruta: '/pacientes', clave: 'vista.pacientes' }, { ruta: '/usuarios', clave: 'vista.usuarios' },
] as const
export const puedeVerUsuarios = (s: Sesion) => s.rol === 'admin' || s.rol === 'visitante'

export function Marco({ alSalir }: { alSalir: () => void }) {
  const { t, idioma, cambiar } = useIdioma()
  const tema = useTema()
  const { datos, estado, sesion, limpiar, reintentar } = useReporte()
  const { exportarPdf, ocupado } = useExportar()
  const { pathname, search } = useLocation()
  const [presentando, setPresentando] = useState(false)
  const cerrar = useCallback(() => setPresentando(false), [])
  const vista = VISTAS.find((v) => v.ruta === pathname) ?? VISTAS[0]
  const hayDatos = datos !== null && (estado === 'listo' || estado === 'actualizando')
  const exportable = hayDatos && pacientesMes(datos.actual) > 0
  const vistas = VISTAS.filter((v) => v.ruta !== '/usuarios' || puedeVerUsuarios(sesion))
  const enUsuarios = pathname === '/usuarios'
  const enlace = 'flex min-h-11 items-center rounded-md px-3 text-left font-semibold hover:bg-campo2'

  return (
    <div className="isolate min-h-dvh lg:grid lg:grid-cols-[14rem_minmax(0,1fr)]">
      <Fondo fijo className="text-azul/15" />
      <aside className="sobre-campo relative isolate bg-campo text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:p-3">
        <Fondo className="text-white/10" />
        <div className="flex items-center gap-3 px-4 pt-4 text-lg leading-tight font-bold lg:px-3 lg:pt-3 lg:pb-8"><Marca /><span>{t('marca')}<br /><span className="text-sm font-normal">{t('lema')}</span></span></div>
        <nav aria-label={t('navegacion')} className="flex gap-1 overflow-x-auto px-1 py-2 lg:flex-col lg:p-0">
          {vistas.map((v) => (
            <NavLink key={v.ruta} end to={{ pathname: v.ruta, search }}
              className={({ isActive }) => `${enlace} ${isActive ? 'bg-white text-[#1d3aa3] hover:bg-white' : ''}`}>{t(v.clave)}</NavLink>
          ))}
        </nav>
        <div className="flex flex-wrap px-1 pb-2 text-[15px] lg:mt-auto lg:flex-col lg:p-0">
          <button type="button" className={enlace} onClick={cambiar} lang={idioma === 'es' ? 'en' : 'es'}>{t('idioma')}</button>
          <button type="button" className={enlace} onClick={tema.cambiar}>{t(tema.oscuro ? 'temaClaro' : 'temaOscuro')}</button>
          <button type="button" className={enlace} onClick={alSalir}>{t('salir')}</button>
          <p className="hidden px-3 pt-4 pb-2 text-sm lg:block">{sesion.nombre && <><b>{sesion.nombre}</b><br /></>}{t(`rol.${sesion.rol}`)}{sesion.unidad && `, ${t(`unidad.${sesion.unidad}`)}`}<br />{t('ficticio')}</p>
        </div>
      </aside>

      <main className="mx-auto w-full max-w-[1500px] min-w-0 p-4 lg:p-6">
        <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl leading-tight font-bold">{t(vista.clave)}</h1>
            <p className="text-sm text-texto2" aria-live="polite">
              {estado === 'actualizando' ? t('actualizando') : datos ? `${t('corte')} ${nombreFecha(datos.corte, idioma)}. ${t('enTratamiento', { n: String(datos.pacientes) })}` : t('cargando')}
              <span className="lg:hidden">. {t('ficticio')}.</span>
            </p>
          </div>
          {!enUsuarios && <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!exportable} onClick={() => setPresentando(true)}
              className="flex h-11 items-center gap-2 rounded-md bg-superficie px-4 font-semibold disabled:opacity-50"><Icono nombre="presentar" />{t('presentar')}</button>
            <button type="button" disabled={!exportable || ocupado} onClick={exportarPdf}
              className="flex h-11 items-center gap-2 rounded-md bg-campo px-4 font-semibold text-white disabled:opacity-50"><Icono nombre="bajar" />{t(ocupado ? 'generando' : 'pdf')}</button>
          </div>}
        </header>

        {enUsuarios ? <Outlet /> : estado === 'denegado' ? (
          <Aviso titulo={t('denegado')} texto={t('denegadoTexto')} boton={t('verMiUnidad')} accion={limpiar} />
        ) : (
          <>
            <BarraFiltros />
            <div className={`mt-4 transition-opacity ${estado === 'actualizando' ? 'opacity-60' : ''}`} aria-busy={!hayDatos || estado === 'actualizando'}>
              {estado === 'error' ? <Aviso titulo={t('errorCarga')} boton={t('reintentar')} accion={reintentar} />
                : hayDatos ? <Outlet /> : <Esqueleto />}
            </div>
          </>
        )}
      </main>
      {presentando && <Presentacion alCerrar={cerrar} />}
    </div>
  )
}

function Aviso({ titulo, texto, boton, accion }: { titulo: string; texto?: string; boton: string; accion: () => void }) {
  return (
    <section role="alert" className="grid min-h-80 place-content-center justify-items-center gap-3 rounded-lg bg-superficie p-6 text-center">
      <h2 className="text-2xl font-bold">{titulo}</h2>
      {texto && <p className="max-w-prose text-texto2">{texto}</p>}
      <button type="button" onClick={accion} className="mt-2 h-11 rounded-md bg-campo px-5 font-semibold text-white">{boton}</button>
    </section>
  )
}

const Esqueleto = () => (
  <div className="grid animate-pulse gap-4 lg:grid-cols-3" aria-hidden="true">
    <div className="h-[30rem] rounded-lg bg-superficie" /><div className="h-[30rem] rounded-lg bg-superficie lg:col-span-2" />
    <div className="h-72 rounded-lg bg-superficie lg:col-span-3" />
  </div>
)
