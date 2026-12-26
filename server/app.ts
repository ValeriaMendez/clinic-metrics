import compression from 'compression'
import express, { type NextFunction, type Request, type Response } from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import jwt from 'jsonwebtoken'
import path from 'node:path'
import { DEMOS, type Resumen, type Sesion } from '../shared/dominio.ts'
import { generarPacientes } from '../shared/generar.ts'
import { aplicarPermisos, calcularAportes, leerFiltros, listarPacientes, resumir, SinPermiso } from '../shared/resumen.ts'
import { ErrorUsuarios, type Gestor } from '../shared/usuarios.ts'
import { verificar } from './almacen.ts'

const COOKIE = 'sesion'
const DURACION_SESION_S = 8 * 60 * 60
const MAX_CACHE = 200

const registrar = (evento: string, detalle: Record<string, unknown> = {}) =>
  console.log(JSON.stringify({ fecha: new Date().toISOString(), evento, ...detalle }))

const leerCookie = (req: Request) =>
  req.headers.cookie?.split(';').map((c) => c.trim().split('=')).find(([k]) => k === COOKIE)?.[1]

interface Opciones {
  secreto: string
  produccion: boolean
  usuarios: Gestor
  /** false cuando el disco se borra al reiniciar, como en el plan gratuito de Render. */
  persistente: boolean
}

export function crearApp({ secreto, produccion, usuarios, persistente }: Opciones) {
  const pacientes = generarPacientes()
  const aportes = calcularAportes(pacientes)
  const cache = new Map<string, Resumen>()
  const app = express()

  app.set('trust proxy', 1)
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        'default-src': ["'self'"],
        'img-src': ["'self'", 'data:', 'blob:'],
        'font-src': ["'self'", 'data:'],
        'style-src': ["'self'", "'unsafe-inline'"],
        'connect-src': ["'self'", 'data:'],
        'upgrade-insecure-requests': produccion ? [] : null,
      },
    },
    strictTransportSecurity: produccion,
  }))
  app.use(compression())
  app.use(express.json({ limit: '2kb' }))

  /** Lee la sesión y la contrasta con la cuenta actual: un cambio de rol o una baja aplican al momento. */
  const sesionDe = (req: Request): Sesion | null => {
    try {
      const { id, v } = jwt.verify(leerCookie(req) ?? '', secreto, { algorithms: ['HS256'] }) as { id: string; v: number }
      const demo = Object.values(DEMOS).find((d) => d.id === id)
      if (demo) return demo
      const u = usuarios.porId(id)
      return u?.activo && u.version === v ? { id, nombre: u.nombre, rol: u.rol, unidad: u.unidad } : null
    } catch {
      return null
    }
  }
  const abrirSesion = (res: Response, id: string, v: number) =>
    res.cookie(COOKIE, jwt.sign({ id, v }, secreto, { expiresIn: DURACION_SESION_S }), {
      httpOnly: true, sameSite: 'lax', secure: produccion, maxAge: DURACION_SESION_S * 1000,
    })
  const conSesion = (req: Request, res: Response, next: NextFunction) => {
    const sesion = sesionDe(req)
    if (!sesion) { res.status(401).json({ error: 'sin_sesion' }); return }
    res.locals.sesion = sesion
    next()
  }
  const denegar = (res: Response, detalle: string) => {
    const sesion = res.locals.sesion as Sesion
    registrar('acceso_denegado', { usuario: sesion.id, detalle })
    res.status(403).json({ error: 'sin_permiso' })
  }
  const soloAdmin = (req: Request, res: Response, next: NextFunction) => {
    if ((res.locals.sesion as Sesion).rol === 'admin') next()
    else denegar(res, `${req.method} usuarios`)
  }

  app.get('/api/health', (_req, res) => { res.json({ ok: true }) })

  app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next() })
  app.use('/api', rateLimit({ windowMs: 60_000, limit: 240, standardHeaders: true, legacyHeaders: false }))

  app.get('/api/sesion', (req, res) => { res.json(sesionDe(req)) })

  // Acceso de demostración: sin clave y de solo lectura.
  app.post('/api/sesion/demo', (req, res) => {
    const demo = Object.entries(DEMOS).find(([nombre]) => nombre === req.body?.demo)?.[1]
    if (!demo) { res.status(400).json({ error: 'peticion_invalida' }); return }
    abrirSesion(res, demo.id, 0)
    registrar('entrada', { usuario: demo.id })
    res.json(demo)
  })

  const intentos = rateLimit({
    windowMs: 15 * 60_000, limit: 10, skipSuccessfulRequests: true, standardHeaders: true, legacyHeaders: false,
    message: { error: 'muchos_intentos' },
  })
  app.post('/api/sesion', intentos, async (req, res, next) => {
    try {
      const { correo, clave } = req.body ?? {}
      if (typeof correo !== 'string' || typeof clave !== 'string' || clave.length > 128) {
        res.status(400).json({ error: 'peticion_invalida' }); return
      }
      const u = usuarios.porCorreo(correo)
      if (!(await verificar(clave, u?.huella)) || !u?.activo) {
        registrar('entrada_fallida', { usuario: u?.id ?? null })
        if (u) await usuarios.anotar(u.nombre, 'entrada_fallida')
        res.status(401).json({ error: 'credenciales' }); return
      }
      abrirSesion(res, u.id, u.version)
      registrar('entrada', { usuario: u.id })
      await usuarios.anotar(u.nombre, 'entrada')
      res.json({ id: u.id, nombre: u.nombre, rol: u.rol, unidad: u.unidad } satisfies Sesion)
    } catch (e) { next(e) }
  })

  app.delete('/api/sesion', (_req, res) => { res.clearCookie(COOKIE); res.status(204).end() })

  const filtrosDe = (req: Request, sesion: Sesion) =>
    aplicarPermisos(leerFiltros(new URL(req.originalUrl, 'http://local').searchParams), sesion)

  app.get('/api/reportes/accesos', conSesion, (req, res) => {
    const sesion = res.locals.sesion as Sesion
    const filtros = filtrosDe(req, sesion)
    const clave = JSON.stringify([sesion.unidad, filtros])
    let resumen = cache.get(clave)
    if (!resumen) {
      resumen = resumir(aportes, filtros, sesion)
      if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value!)
      cache.set(clave, resumen)
    }
    res.json(resumen)
  })

  app.get('/api/pacientes', conSesion, (req, res) => {
    const sesion = res.locals.sesion as Sesion
    res.json(listarPacientes(pacientes, filtrosDe(req, sesion), sesion))
  })

  // El visitante solo ve las cuentas de ejemplo, para mostrar la pantalla sin exponer correos.
  app.get('/api/usuarios', conSesion, (req, res) => {
    const { rol } = res.locals.sesion as Sesion
    if (rol !== 'admin' && rol !== 'visitante') { denegar(res, `${req.method} usuarios`); return }
    res.json({ usuarios: usuarios.listar(rol !== 'admin'), actividad: rol === 'admin' ? usuarios.actividad() : [], persistente })
  })
  const actor = (res: Response) => res.locals.sesion as Sesion
  app.post('/api/usuarios', conSesion, soloAdmin, (req, res, next) => {
    usuarios.crear(actor(res), req.body).then((u) => res.status(201).json(u)).catch(next)
  })
  app.put('/api/usuarios/:id', conSesion, soloAdmin, (req, res, next) => {
    usuarios.editar(actor(res), req.params.id, req.body).then((u) => res.json(u)).catch(next)
  })
  app.delete('/api/usuarios/:id', conSesion, soloAdmin, (req, res, next) => {
    usuarios.eliminar(actor(res), req.params.id).then(() => res.status(204).end()).catch(next)
  })

  app.use('/api', (_req, res) => { res.status(404).json({ error: 'no_existe' }) })

  const dist = path.resolve(import.meta.dirname, '../dist')
  app.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '1y' }))
  app.use(express.static(dist))
  app.get('*', (_req, res) => { res.sendFile(path.join(dist, 'index.html')) })

  app.use((err: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SinPermiso) { denegar(res, 'otra unidad'); return }
    if (err instanceof ErrorUsuarios) {
      const estado = err.codigo === 'no_existe' ? 404 : ['correo_repetido', 'propia_cuenta', 'cuenta_principal'].includes(err.codigo) ? 409 : 400
      res.status(estado).json({ error: err.codigo }); return
    }
    const estado = err.status ?? 500
    if (estado >= 500) registrar('error', { mensaje: err.message })
    res.status(estado).json({ error: estado >= 500 ? 'interno' : 'peticion_invalida' })
  })
  return app
}
