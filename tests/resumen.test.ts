import { describe, expect, it } from 'vitest'
import { DEFINICION, DEMOS, INDICADORES, pacientesMes, type Acceso, type Evento, type Paciente } from '../shared/dominio.ts'
import { aDia, FIN, generarPacientes } from '../shared/generar.ts'
import { aplicarPermisos, calcularAportes, leerFiltros, listarPacientes, resumir, SinPermiso } from '../shared/resumen.ts'

const pacientes = generarPacientes()
const aportes = calcularAportes(pacientes)
const filtros = (q = '') => leerFiltros(new URLSearchParams(q))
const calcular = (q = '') => resumir(aportes, filtros(q), DEMOS.visitante)

// Un paciente armado a mano, para comprobar cada regla con un resultado conocido.
const caso = (accesos: Acceso[], eventos: Evento[] = [], extra: Partial<Paciente> = {}): Paciente => ({
  id: 'X', unidad: 'norte', turno: 'tarde', inicio: Math.min(...accesos.map((a) => a.uso ?? Infinity)), fin: null, accesos, eventos, revisiones: [], sinOpcion: null, ...extra,
})
const enMes = (p: Paciente, mes: string) => calcularAportes([p]).find((a) => a.mes === mes)!.conteo
const cateter = (uso: string, fin: string | null = null): Acceso => ({ tipo: 'cateter', creado: aDia(uso), uso: aDia(uso), fin: fin ? aDia(fin) : null })
const fistula = (creado: string, uso: string | null, fin: string | null = null): Acceso =>
  ({ tipo: 'fistula', creado: aDia(creado), uso: uso ? aDia(uso) : null, fin: fin ? aDia(fin) : null })

describe('reglas clínicas', () => {
  it('el catéter es prolongado a partir del día 91', () => {
    // Cierre del 30 de junio: 90 días desde el 1 de abril, 91 desde el 31 de marzo.
    expect(enMes(caso([cateter('2026-04-01')]), '2026-06').prolongado).toBe(0)
    expect(enMes(caso([cateter('2026-03-31')]), '2026-06').prolongado).toBe(1)
  })
  it('cuenta los días de catéter del mes, sin el día del retiro', () => {
    expect(enMes(caso([cateter('2026-04-10', '2026-04-20'), fistula('2026-01-01', '2026-04-15')]), '2026-04').diasCateter).toBe(10)
    expect(enMes(caso([cateter('2026-02-01')]), '2026-04').diasCateter).toBe(30)
  })
  it('la infección se mide por cada 1,000 días de catéter', () => {
    const c = enMes(caso([cateter('2026-02-01')], [{ dia: aDia('2026-04-05'), tipo: 'infeccion', acceso: 0 }]), '2026-04')
    expect(DEFINICION.infeccion.valor(c)).toBeCloseTo(1000 / 30)
  })
  it('una fístula cuenta como madura si se usa dentro de 180 días', () => {
    const base = cateter('2025-01-01')
    const mes = '2026-06' // 180 días después del 1 de enero es el 30 de junio
    expect(enMes(caso([base, fistula('2026-01-01', '2026-06-30')]), mes)).toMatchObject({ evaluadas: 1, maduras: 1 })
    expect(enMes(caso([base, fistula('2026-01-01', '2026-07-01')]), mes)).toMatchObject({ evaluadas: 1, maduras: 0 })
    expect(enMes(caso([base, fistula('2026-01-01', null)], [], { fin: aDia('2026-06-10') }), mes).evaluadas).toBe(0)
  })
  it('marca un acceso con más de 3 intervenciones en 12 meses', () => {
    const con = (n: number) => enMes(caso([fistula('2024-06-01', '2025-01-01')],
      Array.from({ length: n }, (_, i): Evento => ({ dia: aDia('2026-01-10') + i * 30, tipo: 'angioplastia', acceso: 0 }))), '2026-06')
    expect(con(3).excedidos).toBe(0)
    expect(con(4).excedidos).toBe(1)
  })
  it('el plan vence a los 365 días', () => {
    const con = (dia: string) => enMes(caso([cateter('2025-01-01')], [], { revisiones: [aDia(dia)] }), '2026-06').planVigente
    expect(con('2025-06-30')).toBe(1)
    expect(con('2025-06-29')).toBe(0)
  })
})

describe('datos generados', () => {
  it('son siempre los mismos', () => expect(generarPacientes()).toEqual(pacientes))
  it('cada historia es coherente', () => {
    for (const p of pacientes) {
      for (const a of p.accesos) {
        if (a.uso !== null) expect(a.uso).toBeGreaterThanOrEqual(a.creado)
        if (a.fin !== null) expect(a.fin).toBeGreaterThanOrEqual(a.creado)
      }
      for (const e of p.eventos) {
        expect(e.dia).toBeLessThanOrEqual(p.fin ?? FIN)
        expect(e.dia).toBeGreaterThanOrEqual(p.accesos[e.acceso].creado)
        if (e.tipo === 'infeccion') expect(p.accesos[e.acceso].tipo).toBe('cateter')
      }
    }
  })
})

describe('resumen', () => {
  it('cuadra con la lista de pacientes al corte', () => {
    const lista = listarPacientes(pacientes, filtros(), DEMOS.visitante)
    const nov = calcular('mes=2026-11')
    expect(nov.pacientes).toBe(lista.length)
    expect(nov.actual.fistula).toBe(lista.filter((p) => p.tipo === 'fistula').length)
    expect(nov.actual.prolongado).toBe(lista.filter((p) => p.alertas.includes('cateter')).length)
    const conCateter = nov.cateteres.flatMap((c) => Object.values(c.tramos)).reduce((a, b) => a + b, 0)
    expect(conCateter).toBe(nov.actual.cateter)
  })
  it('todos los desgloses suman el total', () => {
    const r = calcular()
    for (const g of [r.unidades, r.turnos, r.antiguedades, r.tendencia, r.mapa.flatMap((m) => m.meses)]) {
      for (const k of ['fistula', 'infecciones', 'diasCateter', 'evaluadas'] as const) {
        expect(g.reduce((s, f) => s + f[k], 0)).toBe(r.actual[k])
      }
    }
  })
  it('cada filtro cambia el total, y su propio desglose sigue mostrando el resto', () => {
    const todo = calcular()
    for (const q of ['unidad=norte', 'turno=tarde', 'antiguedad=3%2B', 'mes=2026-05', 'periodo=3m']) {
      expect(pacientesMes(calcular(q).actual)).toBeLessThan(pacientesMes(todo.actual))
    }
    expect(calcular('unidad=norte').unidades).toEqual(todo.unidades)
  })
  it('sin datos devuelve null y no NaN', () => {
    const { actual } = resumir([], filtros(), DEMOS.visitante)
    for (const i of INDICADORES) expect(DEFINICION[i].valor(actual)).toBeNull()
  })
  it('descarta filtros desconocidos', () => {
    expect(filtros('unidad=luna&unidad=norte&periodo=99m')).toMatchObject({ periodo: '12m', unidad: ['norte'] })
  })
  it('la jefatura solo ve su unidad', () => {
    expect(() => aplicarPermisos(filtros('unidad=norte'), DEMOS.jefatura)).toThrow(SinPermiso)
    const f = aplicarPermisos(filtros(), DEMOS.jefatura)
    expect(resumir(aportes, f, DEMOS.jefatura).unidades.map((u) => u.id)).toEqual(['parque'])
    expect(listarPacientes(pacientes, f, DEMOS.jefatura).every((p) => p.unidad === 'parque')).toBe(true)
  })
})
