import { useState } from 'react'
import type { Demo, Sesion } from '../shared/dominio.ts'
import { api, ErrorApi, ESTATICO } from './api.ts'
import { Fondo } from './componentes/Fondo.tsx'
import { Marca } from './componentes/Marca.tsx'
import { useIdioma, type Clave } from './i18n.tsx'

// Dibujo: diez historias. Naranja es catéter; blanco, el acceso definitivo que lo reemplaza.
const HISTORIAS = [[14, 100], [0, 72, 9, 100], [31, 100], [8, 100], [55, 100], [0, 100], [22, 64, 14, 100], [100, 100], [17, 100], [38, 100]]

export function Entrada({ alEntrar }: { alEntrar: (s: Sesion) => void }) {
  const { t, idioma, cambiar } = useIdioma()
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<Clave | null>(null)
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')

  const entrar = (accion: () => Promise<Sesion>) => {
    setOcupado(true)
    setError(null)
    accion().then(alEntrar, (e) => {
      setOcupado(false)
      setError(e instanceof ErrorApi && e.estado === 401 ? 'entrada.credenciales'
        : e instanceof ErrorApi && e.estado === 429 ? 'entrada.intentos' : 'entrada.error')
    })
  }
  const demo = (d: Demo | 'admin') => entrar(() => api.entrarDemo(d))
  const secundario = 'min-h-12 rounded-md border-2 border-white px-5 font-semibold hover:bg-campo2 disabled:opacity-60'
  const campo = 'h-12 min-w-0 grow basis-52 rounded-md bg-white px-4 text-[#14172a]'

  return (
    <main className="sobre-campo relative isolate flex min-h-dvh flex-col bg-campo text-white">
      <Fondo className="text-white/10" />
      <div className="flex items-center justify-between p-5 lg:px-12 lg:pt-8">
        <span className="flex items-center gap-3 text-lg leading-tight font-bold"><Marca />{t('marca')}</span>
        <button type="button" onClick={cambiar} lang={idioma === 'es' ? 'en' : 'es'} className="h-11 rounded-md px-3 font-semibold hover:bg-campo2">{t('idioma')}</button>
      </div>
      <div className="grid grow items-center gap-10 px-5 py-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14 lg:pr-0 lg:pl-12">
        <div>
          <h1 className="max-w-[13ch] text-[clamp(2.5rem,5vw,4.5rem)] leading-none font-bold text-balance">{t('entrada.titulo')}</h1>
          <p className="mt-5 max-w-[34rem] text-lg">{t('entrada.texto')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button type="button" disabled={ocupado} onClick={() => demo('visitante')}
              className="min-h-12 rounded-md bg-white px-6 text-lg font-bold text-[#1d3aa3] hover:bg-[#e6ebfd] disabled:opacity-60">{t('entrada.visitante')}</button>
            <button type="button" disabled={ocupado} onClick={() => demo('jefatura')} className={secundario}>{t('entrada.jefatura')}</button>
            {ESTATICO && <button type="button" disabled={ocupado} onClick={() => demo('admin')} className={secundario}>{t('entrada.admin')}</button>}
          </div>
          <p className="mt-4 max-w-[34rem]">{t(ESTATICO ? 'entrada.notaAdmin' : 'entrada.nota')}</p>
          {!ESTATICO && (
            <details className="mt-6 max-w-[34rem]">
              <summary className="cursor-pointer py-2 font-semibold underline underline-offset-4">{t('entrada.cuenta')}</summary>
              <form className="mt-2 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); entrar(() => api.entrar(correo, clave)) }}>
                <input className={campo} type="email" required autoComplete="username" aria-label={t('usr.correo')} placeholder={t('usr.correo')} value={correo} onChange={(e) => setCorreo(e.target.value)} />
                <input className={campo} type="password" required maxLength={128} autoComplete="current-password" aria-label={t('usr.clave')} placeholder={t('usr.clave')} value={clave} onChange={(e) => setClave(e.target.value)} />
                <button type="submit" disabled={ocupado} className={secundario}>{t('entrada.entrar')}</button>
              </form>
            </details>
          )}
          <p role="alert" className="mt-3 min-h-6 font-semibold">{error && t(error)}</p>
        </div>
        <div className="grid gap-2 max-lg:-mr-5 lg:gap-3" aria-hidden="true">
          {HISTORIAS.map((h, i) => (
            <div key={i} className="flex h-6 gap-1 lg:h-10" style={{ marginLeft: `${(i * 37) % 29}%` }}>
              {h.map((v, k) => (k % 2
                ? <i key={k} className="rounded-sm bg-white last:rounded-r-none" style={{ flex: v }} />
                : v > 0 && <i key={k} className="rounded-sm bg-[#ff8a3d]" style={{ flex: v }} />))}
            </div>
          ))}
        </div>
      </div>
      <p className="bg-campo2 px-5 py-3 text-sm lg:px-12">{t('ficticio')}</p>
    </main>
  )
}
