import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { ROLES, UNIDADES, type Rol, type Unidad } from '../shared/dominio.ts'
import { CLAVE_MINIMA, ERRORES, ID_PRINCIPAL, type CodigoUsuarios, type EntradaUsuario, type Usuario } from '../shared/usuarios.ts'
import { api, ErrorApi, type PantallaUsuarios } from './api.ts'
import { Dialogo } from './componentes/Dialogo.tsx'
import { useIdioma, type Clave } from './i18n.tsx'
import { useReporte } from './reporte.tsx'

const claveError = (e: unknown): Clave =>
  e instanceof ErrorApi && ERRORES.includes(e.codigo as CodigoUsuarios) ? `err.${e.codigo as CodigoUsuarios}` : 'err.general'
const boton = 'h-11 rounded-md px-3 font-semibold hover:bg-plano disabled:opacity-40'
const primario = 'h-11 rounded-md bg-campo px-5 font-semibold text-white disabled:opacity-50'

export function Usuarios() {
  const { t, idioma } = useIdioma()
  const { sesion } = useReporte()
  const [datos, setDatos] = useState<PantallaUsuarios | null>(null)
  const [error, setError] = useState<Clave | null>(null)
  const [editando, setEditando] = useState<Usuario | 'nuevo' | null>(null)
  const [borrando, setBorrando] = useState<Usuario | null>(null)
  const admin = sesion.rol === 'admin'

  const cargar = useCallback(() => api.usuarios().then((d) => { setDatos(d); setError(null) }, () => setError('errorCarga')), [])
  useEffect(() => { void cargar() }, [cargar])

  const intentar = async (accion: () => Promise<unknown>) => {
    try { await accion(); await cargar() } catch (e) { setError(claveError(e)) }
  }
  const alternar = (u: Usuario) => intentar(() => api.guardarUsuario(u.id, { ...u, activo: !u.activo }))

  if (!datos) {
    return error
      ? <p role="alert" className="rounded-lg bg-superficie p-6">{t(error)} <button type="button" className="font-bold underline" onClick={cargar}>{t('reintentar')}</button></p>
      : <div className="h-80 animate-pulse rounded-lg bg-superficie" aria-label={t('cargando')} />
  }
  const aviso = !admin ? 'usr.lectura' : !datos.persistente ? 'usr.volatil' : null

  return (
    <div className="grid gap-4">
      {aviso && <p className="rounded-lg bg-(--a1) px-5 py-4">{t(aviso)}</p>}
      {error && <p role="alert" className="rounded-lg bg-(--n1) px-5 py-4 font-semibold">{t(error)}</p>}
      <section className="min-w-0 rounded-lg bg-superficie p-5">
        <header className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{t('vista.usuarios')} ({datos.usuarios.length})</h2>
          {admin && <button type="button" className={primario} onClick={() => setEditando('nuevo')}>{t('usr.nuevo')}</button>}
        </header>
        <ul>
          {datos.usuarios.map((u) => {
            const fijo = u.id === ID_PRINCIPAL || u.id === sesion.id
            return (
              <li key={u.id} className="grid items-center gap-x-6 gap-y-2 border-t border-linea py-3 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_6rem_auto]">
                <div className="min-w-0">
                  <p className="font-bold">{u.nombre}</p>
                  <p className="text-sm break-words text-texto2">{u.correo}</p>
                </div>
                <div>
                  <p>{t(`rol.${u.rol}`)}{u.unidad && `, ${t(`unidad.${u.unidad}`)}`}</p>
                  <p className="text-sm text-texto2">{t(`rolInfo.${u.rol}`)}</p>
                </div>
                <p className="flex items-center gap-2 font-semibold">
                  <i className={`size-2.5 rounded-full ${u.activo ? 'bg-verde' : 'border-2 border-gris'}`} />{t(u.activo ? 'usr.activo' : 'usr.inactivo')}
                </p>
                {admin && (
                  <div role="group" aria-label={`${t('usr.acciones')}: ${u.nombre}`} className="-ml-3 flex flex-wrap md:justify-end">
                    <button type="button" className={boton} onClick={() => setEditando(u)}>{t('usr.editar')}</button>
                    <button type="button" className={`${boton} md:min-w-28`} disabled={fijo} onClick={() => alternar(u)}>{t(u.activo ? 'usr.desactivar' : 'usr.activar')}</button>
                    <button type="button" className={`${boton} text-mal`} disabled={fijo} onClick={() => setBorrando(u)}>{t('usr.eliminar')}</button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      {admin && (
        <section className="rounded-lg bg-superficie p-5">
          <h2 className="mb-2 text-lg font-bold">{t('usr.actividad')}</h2>
          {datos.actividad.length === 0 ? <p className="text-texto2">{t('usr.sinActividad')}</p> : (
            <ul>
              {datos.actividad.slice(0, 20).map((a, i) => (
                <li key={i} className="flex flex-wrap justify-between gap-x-6 border-t border-linea py-2">
                  <span><b>{a.quien}</b> {t(`acc.${a.accion}`)} {a.detalle}</span>
                  <time dateTime={a.fecha} className="text-texto2 tabular-nums">
                    {new Date(a.fecha).toLocaleString(idioma === 'es' ? 'es' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' })}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {editando && (
        <Formulario usuario={editando === 'nuevo' ? null : editando} alCerrar={() => setEditando(null)}
          alGuardar={async (d) => { await api.guardarUsuario(editando === 'nuevo' ? null : editando.id, d); setEditando(null); await cargar() }} />
      )}
      {borrando && (
        <Dialogo titulo={t('usr.eliminar')} alCerrar={() => setBorrando(null)} ancho="max-w-md">
          <p className="mb-6">{t('usr.confirmar', { n: borrando.nombre })}</p>
          <div className="flex justify-end gap-2">
            <button type="button" className={boton} onClick={() => setBorrando(null)}>{t('usr.cancelar')}</button>
            <button type="button" className="h-11 rounded-md bg-[#b03e00] px-5 font-semibold text-white"
              onClick={() => { const u = borrando; setBorrando(null); void intentar(() => api.eliminarUsuario(u.id)) }}>{t('usr.eliminar')}</button>
          </div>
        </Dialogo>
      )}
    </div>
  )
}

const Campo = ({ nombre, ayuda, children }: { nombre: string; ayuda?: string; children: ReactNode }) => (
  <label className="grid gap-1">
    <span className="font-semibold">{nombre}</span>
    {children}
    {ayuda && <span className="text-sm text-texto2">{ayuda}</span>}
  </label>
)

function Formulario({ usuario, alCerrar, alGuardar }: {
  usuario: Usuario | null; alCerrar: () => void; alGuardar: (d: EntradaUsuario) => Promise<void>
}) {
  const { t } = useIdioma()
  const [d, setD] = useState<EntradaUsuario>(usuario
    ? { nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol, unidad: usuario.unidad, activo: usuario.activo, clave: '' }
    : { nombre: '', correo: '', rol: 'analista', unidad: null, activo: true, clave: '' })
  const [error, setError] = useState<Clave | null>(null)
  const [guardando, setGuardando] = useState(false)
  const principal = usuario?.id === ID_PRINCIPAL
  const entrada = 'h-11 w-full rounded-md border border-gris bg-superficie px-3 disabled:opacity-50'

  const enviar = (e: React.FormEvent) => {
    e.preventDefault()
    setGuardando(true)
    alGuardar(d).catch((x) => { setError(claveError(x)); setGuardando(false) })
  }
  return (
    <Dialogo titulo={usuario ? `${t('usr.editar')}: ${usuario.nombre}` : t('usr.nuevo')} alCerrar={alCerrar} ancho="max-w-lg">
      <form onSubmit={enviar} className="grid gap-4">
        <Campo nombre={t('usr.nombre')}><input className={entrada} required minLength={2} maxLength={80} autoComplete="off" value={d.nombre} onChange={(e) => setD({ ...d, nombre: e.target.value })} /></Campo>
        <Campo nombre={t('usr.correo')}><input className={entrada} type="email" required maxLength={120} autoComplete="off" disabled={principal} value={d.correo} onChange={(e) => setD({ ...d, correo: e.target.value })} /></Campo>
        <Campo nombre={t('usr.rol')} ayuda={t(`rolInfo.${d.rol}`)}>
          <select className={entrada} disabled={principal} value={d.rol} onChange={(e) => {
            const rol = e.target.value as Rol
            setD({ ...d, rol, unidad: rol === 'jefatura' ? d.unidad ?? UNIDADES[0] : null })
          }}>
            {ROLES.map((r) => <option key={r} value={r}>{t(`rol.${r}`)}</option>)}
          </select>
        </Campo>
        {d.rol === 'jefatura' && (
          <Campo nombre={t('unidad')}>
            <select className={entrada} value={d.unidad ?? ''} onChange={(e) => setD({ ...d, unidad: e.target.value as Unidad })}>
              {UNIDADES.map((u) => <option key={u} value={u}>{t(`unidad.${u}`)}</option>)}
            </select>
          </Campo>
        )}
        {!principal && (
          <Campo nombre={t(usuario ? 'usr.claveNueva' : 'usr.clave')} ayuda={t(usuario ? 'usr.claveVacia' : 'usr.claveAyuda')}>
            <input className={entrada} type="password" autoComplete="new-password" required={!usuario} minLength={CLAVE_MINIMA} maxLength={128} value={d.clave} onChange={(e) => setD({ ...d, clave: e.target.value })} />
          </Campo>
        )}
        {!principal && (
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" className="size-5 accent-campo" checked={d.activo} onChange={(e) => setD({ ...d, activo: e.target.checked })} />{t('usr.activo')}
          </label>
        )}
        {error && <p role="alert" className="font-semibold text-mal">{t(error)}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={boton} onClick={alCerrar}>{t('usr.cancelar')}</button>
          <button type="submit" className={primario} disabled={guardando}>{t('usr.guardar')}</button>
        </div>
      </form>
    </Dialogo>
  )
}
