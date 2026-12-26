import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { abrirUsuarios } from '../server/almacen.ts'
import { crearApp } from '../server/app.ts'

const ADMIN = { correo: 'admin@example.com', clave: 'clave-de-prueba-1' }
const NUEVO = { nombre: 'Persona Nueva', correo: 'Nueva@example.com', rol: 'jefatura', unidad: 'centro', clave: 'otra-clave-larga' }
let app: ReturnType<typeof crearApp>
let carpeta: string

const armar = async () => crearApp({
  secreto: 'solo-para-pruebas', produccion: false, persistente: true, usuarios: await abrirUsuarios({ carpeta, ...ADMIN }),
})
beforeEach(async () => {
  carpeta = await mkdtemp(path.join(tmpdir(), 'usuarios-'))
  app = await armar()
})
const demo = async (nombre: string) => {
  const a = request.agent(app)
  await a.post('/api/sesion/demo').send({ demo: nombre }).expect(200)
  return a
}
const entrar = async ({ correo, clave }: { correo: string; clave: string }, estado = 200) => {
  const a = request.agent(app)
  await a.post('/api/sesion').send({ correo, clave }).expect(estado)
  return a
}

describe('sesión y permisos', () => {
  it('responde al chequeo de salud', () => request(app).get('/api/health').expect(200, { ok: true }))
  it('sin sesión, o con una cookie inventada, devuelve 401', async () => {
    for (const ruta of ['/api/reportes/accesos', '/api/pacientes', '/api/usuarios']) {
      await request(app).get(ruta).expect(401)
      await request(app).get(ruta).set('Cookie', 'sesion=a.b.c').expect(401)
    }
  })
  it('rechaza peticiones mal formadas', async () => {
    await request(app).post('/api/sesion/demo').send({ demo: 'admin' }).expect(400)
    await request(app).post('/api/sesion').send({ correo: {}, clave: [] }).expect(400)
    await request(app).post('/api/sesion').set('Content-Type', 'application/json').send('{').expect(400)
  })
  it('la jefatura recibe 403 si pide otra unidad', async () => {
    const a = await demo('jefatura')
    await a.get('/api/reportes/accesos').expect(200)
    await a.get('/api/reportes/accesos?unidad=norte').expect(403)
    await a.get('/api/pacientes?unidad=norte').expect(403)
    await a.get('/api/usuarios').expect(403)
  })
  it('frena los intentos de clave repetidos', async () => {
    for (let i = 0; i < 10; i++) await request(app).post('/api/sesion').send({ ...ADMIN, clave: 'incorrecta' }).expect(401)
    await request(app).post('/api/sesion').send(ADMIN).expect(429)
  })
})

describe('gestión de usuarios', () => {
  it('el visitante solo ve ejemplos y no puede cambiar nada', async () => {
    await (await entrar(ADMIN)).post('/api/usuarios').send(NUEVO).expect(201)
    const v = await demo('visitante')
    const { body } = await v.get('/api/usuarios').expect(200)
    expect(body.usuarios.every((u: { ejemplo: boolean }) => u.ejemplo)).toBe(true)
    expect(body.actividad).toEqual([])
    await v.post('/api/usuarios').send(NUEVO).expect(403)
    await v.put('/api/usuarios/ejemplo-1').send(NUEVO).expect(403)
    await v.delete('/api/usuarios/ejemplo-1').expect(403)
  })
  it('crea una cuenta que puede entrar, sin exponer la clave', async () => {
    const admin = await entrar(ADMIN)
    const { body } = await admin.post('/api/usuarios').send(NUEVO).expect(201)
    expect(body).toMatchObject({ correo: 'nueva@example.com', unidad: 'centro', activo: true })
    expect(JSON.stringify((await admin.get('/api/usuarios')).body)).not.toContain('huella')
    expect(await readFile(path.join(carpeta, 'usuarios.json'), 'utf8')).not.toContain(NUEVO.clave)
    await (await entrar(NUEVO)).get('/api/reportes/accesos?unidad=norte').expect(403)
  })
  it('valida los datos y no repite correos', async () => {
    const admin = await entrar(ADMIN)
    for (const [cambio, error] of [[{ nombre: ' ' }, 'nombre'], [{ correo: 'x' }, 'correo'], [{ rol: 'jefe' }, 'rol'], [{ unidad: null }, 'unidad'], [{ clave: 'corta' }, 'clave']] as const) {
      await admin.post('/api/usuarios').send({ ...NUEVO, ...cambio }).expect(400, { error })
    }
    await admin.post('/api/usuarios').send(NUEVO).expect(201)
    await admin.post('/api/usuarios').send(NUEVO).expect(409, { error: 'correo_repetido' })
  })
  it('desactivar una cuenta cierra su sesión y le impide entrar', async () => {
    const admin = await entrar(ADMIN)
    const { body } = await admin.post('/api/usuarios').send(NUEVO)
    const persona = await entrar(NUEVO)
    await admin.put(`/api/usuarios/${body.id}`).send({ ...body, activo: false }).expect(200)
    await persona.get('/api/reportes/accesos').expect(401)
    await entrar(NUEVO, 401)
  })
  it('protege la cuenta principal y la propia', async () => {
    const admin = await entrar(ADMIN)
    await admin.delete('/api/usuarios/principal').expect(409, { error: 'cuenta_principal' })
    const { body } = await admin.post('/api/usuarios').send({ ...NUEVO, rol: 'admin' })
    const otra = await entrar(NUEVO)
    await otra.put(`/api/usuarios/${body.id}`).send({ ...body, rol: 'analista' }).expect(409, { error: 'propia_cuenta' })
    await otra.delete(`/api/usuarios/${body.id}`).expect(409, { error: 'propia_cuenta' })
  })
  it('una cuenta de ejemplo no puede entrar', () => entrar({ correo: 'analista@example.com', clave: 'cualquier-clave' }, 401))
  it('los usuarios y la actividad siguen ahí después de reiniciar', async () => {
    await (await entrar(ADMIN)).post('/api/usuarios').send(NUEVO).expect(201)
    app = await armar()
    await entrar(NUEVO)
    const { body } = await (await entrar(ADMIN)).get('/api/usuarios')
    expect(body.actividad.map((a: { accion: string }) => a.accion)).toContain('crear')
  })
})
