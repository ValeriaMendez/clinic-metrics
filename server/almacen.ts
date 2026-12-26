import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { CLAVE_MINIMA, crearGestor, EJEMPLOS, ID_PRINCIPAL, type Actividad, type Gestor, type Registro } from '../shared/usuarios.ts'

const derivar = promisify(scrypt) as (clave: string, sal: Buffer, largo: number) => Promise<Buffer>
const LARGO = 64

export async function cifrar(clave: string): Promise<string> {
  const sal = randomBytes(16)
  return `${sal.toString('hex')}:${(await derivar(clave.normalize('NFKC'), sal, LARGO)).toString('hex')}`
}

// Con un correo inexistente se compara contra esta huella: la respuesta tarda lo mismo.
const huellaFalsa = cifrar(randomBytes(16).toString('hex'))

export async function verificar(clave: string, huella: string | null | undefined): Promise<boolean> {
  const [sal, hash] = (huella ?? await huellaFalsa).split(':').map((h) => Buffer.from(h, 'hex'))
  const igual = timingSafeEqual(await derivar(clave.normalize('NFKC'), sal, LARGO), hash)
  return igual && Boolean(huella)
}

interface Contenido { registros: Registro[]; actividad: Actividad[] }

async function leer(archivo: string): Promise<Contenido | null> {
  try {
    return JSON.parse(await readFile(archivo, 'utf8'))
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw e // un archivo dañado no debe reemplazarse en silencio
  }
}

/** Abre los usuarios guardados y asegura la cuenta principal definida en el entorno. */
export async function abrirUsuarios({ carpeta, correo, clave }: {
  carpeta: string | null; correo?: string; clave?: string
}): Promise<Gestor> {
  const archivo = carpeta && path.join(carpeta, 'usuarios.json')
  const previo = archivo ? await leer(archivo) : null
  let registros = previo?.registros ?? EJEMPLOS

  const anterior = registros.find((r) => r.id === ID_PRINCIPAL)
  registros = registros.filter((r) => r.id !== ID_PRINCIPAL)
  if (correo && clave) {
    if (clave.length < CLAVE_MINIMA) throw new Error(`ADMIN_CLAVE debe tener al menos ${CLAVE_MINIMA} caracteres`)
    const igual = anterior && await verificar(clave, anterior.huella)
    registros = [{
      id: ID_PRINCIPAL, nombre: anterior?.nombre ?? 'Administración', correo: correo.trim().toLowerCase(), rol: 'admin',
      unidad: null, activo: true, ejemplo: false, creado: anterior?.creado ?? new Date().toISOString(),
      huella: igual ? anterior.huella : await cifrar(clave), version: igual ? anterior.version : (anterior?.version ?? 0) + 1,
    }, ...registros]
  }

  // Las escrituras van en fila y cada una reemplaza el archivo completo de una vez.
  let fila = Promise.resolve()
  const guardar = (datos: Contenido) => {
    if (!archivo) return Promise.resolve()
    const escribir = async () => {
      await mkdir(carpeta, { recursive: true })
      await writeFile(`${archivo}.tmp`, JSON.stringify(datos, null, 2), { mode: 0o600 })
      await rename(`${archivo}.tmp`, archivo)
    }
    const turno = fila.then(escribir)
    fila = turno.catch(() => {})
    return turno
  }
  return crearGestor({ registros, actividad: previo?.actividad, cifrar, guardar })
}
