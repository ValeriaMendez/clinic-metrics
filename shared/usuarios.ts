import { ROLES, UNIDADES, type Rol, type Unidad } from './dominio.ts'

// Reglas de la gestión de usuarios. El servidor aporta el cifrado y el archivo donde se guardan.

export interface Usuario {
  id: string
  nombre: string
  correo: string
  rol: Rol
  unidad: Unidad | null
  activo: boolean
  /** Cuenta inventada para la demo: no tiene clave hasta que alguien se la ponga. */
  ejemplo: boolean
  creado: string
}
export interface Registro extends Usuario {
  huella: string | null
  /** Sube al cambiar clave, rol, unidad o estado: las sesiones anteriores dejan de valer. */
  version: number
}
export interface EntradaUsuario {
  nombre: string
  correo: string
  rol: Rol
  unidad: Unidad | null
  activo: boolean
  clave?: string
}
export const ACCIONES = ['entrada', 'entrada_fallida', 'crear', 'editar', 'activar', 'desactivar', 'eliminar', 'acceso_denegado'] as const
export interface Actividad { fecha: string; quien: string; accion: (typeof ACCIONES)[number]; detalle: string }

export const ERRORES = ['nombre', 'correo', 'correo_repetido', 'rol', 'unidad', 'clave', 'no_existe', 'propia_cuenta', 'cuenta_principal'] as const
export type CodigoUsuarios = (typeof ERRORES)[number]
export class ErrorUsuarios extends Error {
  codigo: CodigoUsuarios
  constructor(codigo: CodigoUsuarios) { super(codigo); this.codigo = codigo }
}

export const CLAVE_MINIMA = 12
const CLAVE_MAXIMA = 128
const MAX_ACTIVIDAD = 200
/** Id de la cuenta que se define al desplegar. No se puede quitar ni degradar. */
export const ID_PRINCIPAL = 'principal'

const ejemplo = (n: number, nombre: string, correo: string, rol: Rol, unidad: Unidad | null, activo = true): Registro => ({
  id: `ejemplo-${n}`, nombre, correo: `${correo}@example.com`, rol, unidad, activo, ejemplo: true,
  creado: '2026-01-15T00:00:00.000Z', huella: null, version: 1,
})
export const EJEMPLOS: Registro[] = [
  ejemplo(1, 'Analista de ejemplo', 'analista', 'analista', null),
  ejemplo(2, 'Jefatura Norte', 'jefatura.norte', 'jefatura', 'norte'),
  ejemplo(3, 'Jefatura Mirador', 'jefatura.mirador', 'jefatura', 'mirador'),
  ejemplo(4, 'Cuenta de baja', 'baja', 'analista', null, false),
]

export function validar(e: unknown, { exigirClave }: { exigirClave: boolean }): EntradaUsuario {
  const o = (typeof e === 'object' && e !== null ? e : {}) as Record<string, unknown>
  const nombre = typeof o.nombre === 'string' ? o.nombre.trim() : ''
  if (nombre.length < 2 || nombre.length > 80) throw new ErrorUsuarios('nombre')
  const correo = typeof o.correo === 'string' ? o.correo.trim().toLowerCase() : ''
  if (correo.length > 120 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>".]+$/.test(correo)) throw new ErrorUsuarios('correo')
  const rol = ROLES.find((r) => r === o.rol)
  if (!rol) throw new ErrorUsuarios('rol')
  // Solo la jefatura está atada a una unidad; en los demás roles se ignora.
  const unidad = rol === 'jefatura' ? UNIDADES.find((u) => u === o.unidad) : null
  if (unidad === undefined) throw new ErrorUsuarios('unidad')
  const clave = typeof o.clave === 'string' && o.clave !== '' ? o.clave : undefined
  if (clave ? clave.length < CLAVE_MINIMA || clave.length > CLAVE_MAXIMA : exigirClave) throw new ErrorUsuarios('clave')
  return { nombre, correo, rol, unidad, activo: o.activo !== false, clave }
}

const publico = ({ huella: _h, version: _v, ...u }: Registro): Usuario => u

interface Opciones {
  registros: Registro[]
  actividad?: Actividad[]
  cifrar: (clave: string) => Promise<string>
  guardar?: (datos: { registros: Registro[]; actividad: Actividad[] }) => Promise<void>
}

export function crearGestor({ registros: iniciales, actividad: previa = [], cifrar, guardar = async () => {} }: Opciones) {
  let registros = [...iniciales]
  let actividad = [...previa]

  const anotar = (quien: string, accion: Actividad['accion'], detalle = '') => {
    actividad = [{ fecha: new Date().toISOString(), quien, accion, detalle }, ...actividad].slice(0, MAX_ACTIVIDAD)
    return guardar({ registros, actividad })
  }
  const buscar = (id: string) => {
    const r = registros.find((x) => x.id === id)
    if (!r) throw new ErrorUsuarios('no_existe')
    return r
  }
  const correoLibre = (correo: string, excepto?: string) => {
    if (registros.some((r) => r.correo === correo && r.id !== excepto)) throw new ErrorUsuarios('correo_repetido')
  }

  return {
    /** Quien no administra solo ve las cuentas de ejemplo, nunca correos reales. */
    listar: (soloEjemplos: boolean): Usuario[] => registros.filter((r) => !soloEjemplos || r.ejemplo).map(publico),
    actividad: () => actividad,
    porId: (id: string) => registros.find((r) => r.id === id),
    porCorreo: (correo: string) => registros.find((r) => r.correo === correo.trim().toLowerCase()),
    anotar,

    async crear(actor: { nombre: string }, entrada: unknown): Promise<Usuario> {
      const { clave, ...datos } = validar(entrada, { exigirClave: true })
      correoLibre(datos.correo)
      const huella = await cifrar(clave!)
      correoLibre(datos.correo) // otra petición pudo usarlo mientras se cifraba
      const nuevo: Registro = {
        ...datos, id: crypto.randomUUID(), ejemplo: false, creado: new Date().toISOString(), huella, version: 1,
      }
      registros = [...registros, nuevo]
      await anotar(actor.nombre, 'crear', nuevo.correo)
      return publico(nuevo)
    },

    async editar(actor: { id: string; nombre: string }, id: string, entrada: unknown): Promise<Usuario> {
      buscar(id)
      const { clave, ...datos } = validar(entrada, { exigirClave: false })
      const huella = clave ? await cifrar(clave) : undefined
      const antes = buscar(id)
      correoLibre(datos.correo, id)
      const pierdeAcceso = !datos.activo || datos.rol !== 'admin'
      if (id === ID_PRINCIPAL && (pierdeAcceso || clave || datos.correo !== antes.correo)) throw new ErrorUsuarios('cuenta_principal')
      if (id === actor.id && pierdeAcceso) throw new ErrorUsuarios('propia_cuenta')

      const cambiaAcceso = Boolean(huella) || datos.rol !== antes.rol || datos.unidad !== antes.unidad || datos.activo !== antes.activo
      const nuevo: Registro = {
        ...antes, ...datos, huella: huella ?? antes.huella, version: antes.version + (cambiaAcceso ? 1 : 0),
        // Con una clave propia deja de ser un ejemplo y ya no se muestra a los visitantes.
        ejemplo: antes.ejemplo && !huella && datos.correo === antes.correo,
      }
      registros = registros.map((r) => (r.id === id ? nuevo : r))
      const accion = datos.activo === antes.activo ? 'editar' : datos.activo ? 'activar' : 'desactivar'
      await anotar(actor.nombre, accion, nuevo.correo)
      return publico(nuevo)
    },

    async eliminar(actor: { id: string; nombre: string }, id: string): Promise<void> {
      const r = buscar(id)
      if (id === ID_PRINCIPAL) throw new ErrorUsuarios('cuenta_principal')
      if (id === actor.id) throw new ErrorUsuarios('propia_cuenta')
      registros = registros.filter((x) => x.id !== id)
      await anotar(actor.nombre, 'eliminar', r.correo)
    },
  }
}
export type Gestor = ReturnType<typeof crearGestor>
