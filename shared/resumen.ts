import {
  ANTIGUEDADES, DIAS_CATETER_PROLONGADO, DIAS_MADURACION, DIAS_PLAN_VIGENTE, DIMENSIONES,
  MAX_FACILITACION, MAX_INTERVENCIONES_ANIO, MOTIVOS, PERIODOS, RECURRENTE, TRAMOS, TURNOS, UNIDADES,
  type Alerta, type Antiguedad, type Conteo, type Dimension, type FichaPaciente, type Fila, type Filtros,
  type Motivo, type Paciente, type Resumen, type Sesion, type Tramo, type Turno, type Unidad,
} from './dominio.ts'
import { aDia, CORTE, FIN, INICIO } from './generar.ts'

const vacio = (): Conteo => ({
  fistula: 0, injerto: 0, cateter: 0, prolongado: 0, diasCateter: 0, infecciones: 0, excedidos: 0,
  evaluadas: 0, maduras: 0, madurasConAyuda: 0, planVigente: 0, angioplastia: 0, trombectomia: 0, revision: 0,
})
const CAMPOS = Object.keys(vacio()) as (keyof Conteo)[]
const sumar = (a: Conteo, b: Conteo) => { for (const k of CAMPOS) a[k] += b[k] }

/** Lo que aporta un paciente en un mes. */
interface Aporte {
  mes: string
  unidad: Unidad
  turno: Turno
  antiguedad: Antiguedad
  conteo: Conteo
  cateter: { motivo: Motivo; tramo: Tramo } | null
}

const mesMas = (mes: string, n: number) =>
  new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5)) - 1 + n, 1)).toISOString().slice(0, 7)

/** Meses del periodo, del más antiguo al más reciente. */
export function mesesDe(periodo: Filtros['periodo']): string[] {
  const n = parseInt(periodo)
  return Array.from({ length: n }, (_, i) => mesMas(CORTE.slice(0, 7), i - n + 1))
}

const antiguedadDe = (dias: number): Antiguedad => (dias < 365 ? '0-1' : dias < 1096 ? '1-3' : '3+')
const tramoDe = (dias: number): Tramo => (dias <= 30 ? '0-30' : dias <= 90 ? '31-90' : dias <= 180 ? '91-180' : '181+')

/** El acceso con el que se dializa ese día: el último que empezó a usarse y sigue abierto. */
function accesoEnUso(p: Paciente, dia: number): number {
  let mejor = -1
  p.accesos.forEach((a, i) => {
    if (a.uso === null || a.uso > dia || (a.fin !== null && a.fin <= dia)) return
    if (mejor < 0 || a.uso >= p.accesos[mejor].uso!) mejor = i
  })
  return mejor
}

const intervencionesEntre = (p: Paciente, acceso: number, desde: number, hasta: number) =>
  p.eventos.filter((e) => e.acceso === acceso && e.tipo !== 'infeccion' && e.dia > desde && e.dia <= hasta
    && e.dia >= (p.accesos[acceso].uso ?? Infinity)).length

function motivoDe(p: Paciente, dia: number): Motivo {
  if (p.accesos.some((a) => a.tipo !== 'cateter' && a.creado <= dia && (a.uso ?? Infinity) > dia && (a.fin ?? Infinity) > dia)) return 'maduracion'
  const pendiente = p.accesos.some((a) => a.tipo !== 'cateter' && a.creado > dia)
  return pendiente || !p.sinOpcion ? 'cirugia' : p.sinOpcion
}

/** Convierte las historias en aportes por paciente y mes. Se calcula una sola vez. */
export function calcularAportes(pacientes: Paciente[]): Aporte[] {
  const aportes: Aporte[] = []
  for (let mes = new Date(INICIO * 86_400_000).toISOString().slice(0, 7); mes <= CORTE.slice(0, 7); mes = mesMas(mes, 1)) {
    const desde = aDia(`${mes}-01`)
    const cierre = aDia(`${mesMas(mes, 1)}-01`) - 1

    for (const p of pacientes) {
      const salida = p.fin ?? Infinity
      if (p.inicio > cierre || salida < desde) continue
      const c = vacio()
      let cateter: Aporte['cateter'] = null

      // Eventos y días de exposición de todo el mes, aunque el paciente salga antes del cierre.
      const hasta = Math.min(cierre, salida)
      p.accesos.forEach((a, i) => {
        if (a.tipo === 'cateter') {
          const ultimo = Math.min(hasta, (a.fin ?? Infinity) - 1)
          c.diasCateter += Math.max(0, ultimo - Math.max(desde, a.uso!) + 1)
        }
        if (a.tipo === 'fistula' && a.creado >= p.inicio) {
          const plazo = a.creado + DIAS_MADURACION
          const logro = a.uso !== null && a.uso <= plazo
          // Quien salió antes del plazo sin usarla no se puede evaluar.
          if (plazo >= desde && plazo <= cierre && (logro || salida >= plazo)) {
            c.evaluadas++
            if (logro) {
              c.maduras++
              const ayudas = p.eventos.filter((e) => e.acceso === i && e.dia < a.uso!).length
              if (ayudas > MAX_FACILITACION) c.madurasConAyuda++
            }
          }
        }
      })
      for (const e of p.eventos) {
        if (e.dia < desde || e.dia > hasta) continue
        if (e.tipo === 'infeccion') c.infecciones++
        else c[e.tipo]++
      }

      // Foto al cierre: solo pacientes que siguen en tratamiento.
      if (salida > cierre) {
        const i = accesoEnUso(p, cierre)
        const a = p.accesos[i]
        c[a.tipo] = 1
        if (a.tipo === 'cateter') {
          const dias = cierre - a.uso!
          if (dias > DIAS_CATETER_PROLONGADO) c.prolongado = 1
          cateter = { motivo: motivoDe(p, cierre), tramo: tramoDe(dias) }
        } else if (intervencionesEntre(p, i, cierre - 365, cierre) > MAX_INTERVENCIONES_ANIO) c.excedidos = 1
        if (p.revisiones.some((d) => d <= cierre && cierre - d <= DIAS_PLAN_VIGENTE)) c.planVigente = 1
      }
      aportes.push({ mes, unidad: p.unidad, turno: p.turno, antiguedad: antiguedadDe(cierre - p.inicio), conteo: c, cateter })
    }
  }
  return aportes
}

/** Lee los filtros de la URL y descarta cualquier valor que no esté en los catálogos. */
export function leerFiltros(q: URLSearchParams): Filtros {
  const periodo = PERIODOS.find((p) => p === q.get('periodo')) ?? '12m'
  const validos: Record<Dimension, readonly string[]> = {
    unidad: UNIDADES, turno: TURNOS, antiguedad: ANTIGUEDADES, mes: mesesDe(periodo),
  }
  const filtros = { periodo } as Filtros
  for (const d of DIMENSIONES) filtros[d] = [...new Set(q.getAll(d))].filter((v) => validos[d].includes(v)).sort()
  return filtros
}

export class SinPermiso extends Error {}

/** Limita los filtros a lo que la persona puede ver. Pedir otra unidad es un error, no un resultado vacío. */
export function aplicarPermisos(filtros: Filtros, sesion: Sesion): Filtros {
  if (!sesion.unidad) return filtros
  if (filtros.unidad.some((u) => u !== sesion.unidad)) throw new SinPermiso()
  return { ...filtros, unidad: [sesion.unidad] }
}

/**
 * Calcula todo el reporte en una pasada. Cada desglose ignora el filtro de su propia
 * dimensión: al elegir una unidad, las demás siguen visibles para comparar.
 */
export function resumir(aportes: Aporte[], filtros: Filtros, sesion: Sesion): Resumen {
  const meses = mesesDe(filtros.periodo)
  const enPeriodo = new Set(meses)
  const visibles = sesion.unidad ? [sesion.unidad] : UNIDADES
  const ultimoMes = filtros.mes.at(-1) ?? meses.at(-1)!

  const grupo = (ids: readonly string[]) => new Map(ids.map((id) => [id, vacio()]))
  const desglose: Record<Dimension, Map<string, Conteo>> = {
    unidad: grupo(visibles), turno: grupo(TURNOS), antiguedad: grupo(ANTIGUEDADES), mes: grupo(meses),
  }
  const mesesAnteriores = grupo(meses)
  const mapa = new Map(visibles.map((u) => [u, grupo(meses)]))
  const cateteres = new Map(MOTIVOS.map((m) => [m, Object.fromEntries(TRAMOS.map((t) => [t, 0])) as Record<Tramo, number>]))
  const actual = vacio()
  const anterior = vacio()
  let pacientes = 0

  for (const a of aportes) {
    if (sesion.unidad && a.unidad !== sesion.unidad) continue
    const esActual = enPeriodo.has(a.mes)
    const mes = esActual ? a.mes : mesMas(a.mes, 12)
    if (!enPeriodo.has(mes)) continue

    const valores: Record<Dimension, string> = { unidad: a.unidad, turno: a.turno, antiguedad: a.antiguedad, mes }
    const fallan = DIMENSIONES.filter((d) => filtros[d].length > 0 && !filtros[d].includes(valores[d]))

    if (esActual && fallan.every((d) => d === 'mes' || d === 'unidad')) sumar(mapa.get(a.unidad)!.get(mes)!, a.conteo)
    if (fallan.length > 1) continue
    const [falla] = fallan

    if (!esActual) {
      if (!falla) sumar(anterior, a.conteo)
      if (!falla || falla === 'mes') sumar(mesesAnteriores.get(mes)!, a.conteo)
      continue
    }
    for (const d of DIMENSIONES) if (!falla || falla === d) sumar(desglose[d].get(valores[d])!, a.conteo)
    if (falla) continue
    sumar(actual, a.conteo)
    if (a.mes !== ultimoMes) continue
    pacientes += a.conteo.fistula + a.conteo.injerto + a.conteo.cateter
    if (a.cateter) cateteres.get(a.cateter.motivo)![a.cateter.tramo]++
  }

  const filas = (m: Map<string, Conteo>): Fila[] => [...m].map(([id, c]) => ({ id, ...c }))
  return {
    meses, pacientes, ultimoMes, actual, anterior,
    tendencia: filas(desglose.mes),
    tendenciaAnterior: filas(mesesAnteriores),
    unidades: filas(desglose.unidad),
    turnos: filas(desglose.turno),
    antiguedades: filas(desglose.antiguedad),
    mapa: [...mapa].map(([unidad, m]) => ({ unidad, meses: filas(m) })),
    cateteres: [...cateteres].map(([motivo, tramos]) => ({ motivo, tramos })),
    corte: CORTE,
  }
}

/** Pacientes en tratamiento a la fecha de corte, con sus alertas. El periodo y el mes no aplican. */
export function listarPacientes(pacientes: Paciente[], filtros: Filtros, sesion: Sesion): FichaPaciente[] {
  const pasa = (d: Dimension, v: string) => filtros[d].length === 0 || filtros[d].includes(v)
  return pacientes.filter((p) => p.fin === null && (!sesion.unidad || p.unidad === sesion.unidad)).map((p) => {
    const i = accesoEnUso(p, FIN)
    const acceso = p.accesos[i]
    const diasAcceso = FIN - acceso.uso!
    const ultimoPlan = p.revisiones.at(-1) ?? null
    const alertas: Alerta[] = []
    if (acceso.tipo === 'cateter' && diasAcceso > DIAS_CATETER_PROLONGADO) alertas.push('cateter')
    if (acceso.tipo !== 'cateter' && intervencionesEntre(p, i, FIN - RECURRENTE.dias, FIN) >= RECURRENTE.intervenciones) alertas.push('recurrente')
    if (p.eventos.some((e) => e.tipo === 'infeccion' && FIN - e.dia <= 90)) alertas.push('infeccion')
    if (ultimoPlan === null || FIN - ultimoPlan > DIAS_PLAN_VIGENTE) alertas.push('plan')
    return {
      id: p.id, unidad: p.unidad, turno: p.turno, antiguedad: antiguedadDe(FIN - p.inicio), inicio: p.inicio,
      tipo: acceso.tipo, diasAcceso, intervenciones: acceso.tipo === 'cateter' ? 0 : intervencionesEntre(p, i, FIN - 365, FIN),
      ultimoPlan, alertas, accesos: p.accesos, eventos: p.eventos,
    }
  }).filter((f) => pasa('unidad', f.unidad) && pasa('turno', f.turno) && pasa('antiguedad', f.antiguedad))
}
