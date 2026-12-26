import { DEMOS, type Demo, type FichaPaciente, type Filtros, type Resumen, type Sesion } from '../shared/dominio.ts'
import { crearGestor, EJEMPLOS, ErrorUsuarios, ID_PRINCIPAL, type Actividad, type EntradaUsuario, type Usuario } from '../shared/usuarios.ts'

export class ErrorApi extends Error {
  estado: number
  codigo: string
  constructor(estado: number, codigo = '') { super(`Error ${estado}`); this.estado = estado; this.codigo = codigo }
}

export function aParametros(filtros: Filtros): URLSearchParams {
  const q = new URLSearchParams()
  for (const [clave, valor] of Object.entries(filtros)) {
    if (Array.isArray(valor)) valor.forEach((v) => q.append(clave, v))
    else q.set(clave, valor)
  }
  return q
}

export interface PantallaUsuarios { usuarios: Usuario[]; actividad: Actividad[]; persistente: boolean }
interface Api {
  sesion(): Promise<Sesion | null>
  entrar(correo: string, clave: string): Promise<Sesion>
  entrarDemo(demo: Demo | 'admin'): Promise<Sesion>
  salir(): Promise<void>
  reporte(filtros: Filtros, senal: AbortSignal): Promise<Resumen>
  pacientes(filtros: Filtros, senal: AbortSignal): Promise<FichaPaciente[]>
  usuarios(): Promise<PantallaUsuarios>
  guardarUsuario(id: string | null, datos: EntradaUsuario): Promise<Usuario>
  eliminarUsuario(id: string): Promise<void>
}

async function pedir<T>(ruta: string, opciones?: RequestInit): Promise<T> {
  const r = await fetch(`/api${ruta}`, opciones)
  if (!r.ok) throw new ErrorApi(r.status, (await r.json().catch(() => null))?.error)
  return r.status === 204 ? (undefined as T) : r.json()
}
const enviar = <T,>(method: string, ruta: string, cuerpo: unknown) =>
  pedir<T>(ruta, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) })

const conServidor: Api = {
  sesion: () => pedir('/sesion'),
  entrar: (correo, clave) => enviar('POST', '/sesion', { correo, clave }),
  entrarDemo: (demo) => enviar('POST', '/sesion/demo', { demo }),
  salir: () => pedir('/sesion', { method: 'DELETE' }),
  reporte: (filtros, signal) => pedir(`/reportes/accesos?${aParametros(filtros)}`, { signal }),
  pacientes: (filtros, signal) => pedir(`/pacientes?${aParametros(filtros)}`, { signal }),
  usuarios: () => pedir('/usuarios'),
  guardarUsuario: (id, datos) => (id ? enviar('PUT', `/usuarios/${encodeURIComponent(id)}`, datos) : enviar('POST', '/usuarios', datos)),
  eliminarUsuario: (id) => pedir(`/usuarios/${encodeURIComponent(id)}`, { method: 'DELETE' }),
}

/** Demo sin servidor: mismas reglas y mismos cálculos, pero en la memoria del navegador. */
function sinServidor(): Api {
  let actual: Sesion | null = null
  const motor = Promise.all([import('../shared/generar.ts'), import('../shared/resumen.ts')]).then(([g, r]) => {
    const pacientes = g.generarPacientes()
    return { ...r, pacientes, aportes: r.calcularAportes(pacientes) }
  })
  const admin: Sesion = { id: ID_PRINCIPAL, nombre: 'Administración', rol: 'admin', unidad: null }
  const gestor = crearGestor({
    registros: [{
      ...admin, correo: 'admin@example.com', activo: true, ejemplo: true, creado: '2026-01-15T00:00:00.000Z', huella: null, version: 1,
    }, ...EJEMPLOS],
    cifrar: async () => 'sin-servidor',
  })
  const exigir = () => { if (!actual) throw new ErrorApi(401); return actual }
  async function calcular<T>(hacer: (m: Awaited<typeof motor>, s: Sesion) => T): Promise<T> {
    const m = await motor
    try { return hacer(m, exigir()) } catch (e) { throw e instanceof m.SinPermiso ? new ErrorApi(403) : e }
  }
  async function administrar<T>(hacer: (s: Sesion) => Promise<T>): Promise<T> {
    if (exigir().rol !== 'admin') throw new ErrorApi(403)
    try { return await hacer(exigir()) } catch (e) { throw e instanceof ErrorUsuarios ? new ErrorApi(400, e.codigo) : e }
  }
  return {
    sesion: async () => actual,
    entrar: async () => { throw new ErrorApi(401, 'credenciales') },
    entrarDemo: async (demo) => {
      actual = demo === 'admin' ? admin : DEMOS[demo]
      if (demo === 'admin') await gestor.anotar(admin.nombre, 'entrada')
      return actual
    },
    salir: async () => { actual = null },
    reporte: (filtros) => calcular((m, s) => m.resumir(m.aportes, m.aplicarPermisos(filtros, s), s)),
    pacientes: (filtros) => calcular((m, s) => m.listarPacientes(m.pacientes, m.aplicarPermisos(filtros, s), s)),
    usuarios: async () => {
      const esAdmin = exigir().rol === 'admin'
      return { usuarios: gestor.listar(!esAdmin), actividad: esAdmin ? gestor.actividad() : [], persistente: !esAdmin }
    },
    guardarUsuario: (id, datos) => administrar((s) => (id ? gestor.editar(s, id, datos) : gestor.crear(s, datos))),
    eliminarUsuario: (id) => administrar((s) => gestor.eliminar(s, id)),
  }
}

export const ESTATICO = import.meta.env.MODE === 'estatico'
export const api = ESTATICO ? sinServidor() : conServidor
