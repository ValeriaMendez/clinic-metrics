import { randomBytes } from 'node:crypto'
import { NOMBRE } from '../shared/marca.ts'
import { abrirUsuarios } from './almacen.ts'
import { crearApp } from './app.ts'

const { NODE_ENV, SESSION_SECRET, PORT, DATOS_DIR, ADMIN_CORREO, ADMIN_CLAVE } = process.env
const produccion = NODE_ENV === 'production'
if (produccion && !SESSION_SECRET) throw new Error('Falta la variable SESSION_SECRET')

const usuarios = await abrirUsuarios({ carpeta: DATOS_DIR || null, correo: ADMIN_CORREO, clave: ADMIN_CLAVE })
if (!ADMIN_CORREO || !ADMIN_CLAVE) console.log('Sin ADMIN_CORREO y ADMIN_CLAVE no hay cuenta de administración: solo entran los perfiles de demostración.')
if (!DATOS_DIR) console.log('Sin DATOS_DIR los usuarios viven en memoria y se pierden al reiniciar.')

const puerto = Number(PORT) || 4000
crearApp({ secreto: SESSION_SECRET || randomBytes(32).toString('hex'), produccion, usuarios, persistente: Boolean(DATOS_DIR) })
  .listen(puerto, () => console.log(`${NOMBRE} en http://localhost:${puerto}`))
