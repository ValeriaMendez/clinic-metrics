// Catálogos, tipos e indicadores que comparten el servidor y el navegador.

export const UNIDADES = ['norte', 'centro', 'parque', 'mirador'] as const
export const TURNOS = ['manana', 'tarde', 'noche'] as const
/** Años en hemodiálisis. */
export const ANTIGUEDADES = ['0-1', '1-3', '3+'] as const
export const PERIODOS = ['3m', '6m', '12m'] as const
export const TIPOS = ['fistula', 'injerto', 'cateter'] as const
export const INTERVENCIONES = ['angioplastia', 'trombectomia', 'revision'] as const
/** Por qué un paciente sigue con catéter. */
export const MOTIVOS = ['cirugia', 'maduracion', 'agotado', 'decision'] as const
export const TRAMOS = ['0-30', '31-90', '91-180', '181+'] as const

export type Unidad = (typeof UNIDADES)[number]
export type Turno = (typeof TURNOS)[number]
export type Antiguedad = (typeof ANTIGUEDADES)[number]
export type Periodo = (typeof PERIODOS)[number]
export type Tipo = (typeof TIPOS)[number]
export type Motivo = (typeof MOTIVOS)[number]
export type Tramo = (typeof TRAMOS)[number]
export type TipoEvento = (typeof INTERVENCIONES)[number] | 'infeccion'

// Reglas clínicas. Las fuentes están en el README.
export const DIAS_CATETER_PROLONGADO = 90
export const DIAS_MADURACION = 180
export const MAX_INTERVENCIONES_ANIO = 3
export const MAX_FACILITACION = 2
export const RECURRENTE = { intervenciones: 3, dias: 180 }
export const DIAS_PLAN_VIGENTE = 365

/** Los días se cuentan desde el 1 de enero de 1970. */
export interface Acceso {
  tipo: Tipo
  creado: number
  /** Primer día en que se dializa con él; null si no llegó a usarse. */
  uso: number | null
  fin: number | null
}
export interface Evento {
  dia: number
  tipo: TipoEvento
  acceso: number // posición en `accesos`
}
/** Paciente inventado. Solo tiene un código: sin nombre, documento ni fecha de nacimiento. */
export interface Paciente {
  id: string
  unidad: Unidad
  turno: Turno
  inicio: number
  fin: number | null
  accesos: Acceso[]
  eventos: Evento[]
  revisiones: number[]
  /** Motivo por el que no se le puede o no quiere crear otro acceso. */
  sinOpcion: 'agotado' | 'decision' | null
}

/** Dimensiones por las que se puede filtrar con un clic. */
export const DIMENSIONES = ['unidad', 'turno', 'antiguedad', 'mes'] as const
export type Dimension = (typeof DIMENSIONES)[number]
export type Filtros = { periodo: Periodo } & Record<Dimension, string[]>

/** Sumas de las que sale cualquier indicador. Las cuatro primeras cuentan pacientes-mes. */
export interface Conteo {
  fistula: number
  injerto: number
  cateter: number
  prolongado: number
  diasCateter: number
  infecciones: number
  excedidos: number
  evaluadas: number
  maduras: number
  madurasConAyuda: number
  planVigente: number
  angioplastia: number
  trombectomia: number
  revision: number
}
export type Fila = Conteo & { id: string }

export interface Resumen {
  meses: string[]
  /** Pacientes en tratamiento al cierre del último mes elegido. */
  pacientes: number
  ultimoMes: string
  actual: Conteo
  anterior: Conteo
  tendencia: Fila[]
  tendenciaAnterior: Fila[]
  unidades: Fila[]
  turnos: Fila[]
  antiguedades: Fila[]
  mapa: { unidad: Unidad; meses: Fila[] }[]
  /** Pacientes con catéter al cierre del último mes: tiempo de uso por motivo. */
  cateteres: { motivo: Motivo; tramos: Record<Tramo, number> }[]
  corte: string
}

export const ALERTAS = ['cateter', 'recurrente', 'infeccion', 'plan'] as const
export type Alerta = (typeof ALERTAS)[number]
export interface FichaPaciente {
  id: string
  unidad: Unidad
  turno: Turno
  antiguedad: Antiguedad
  inicio: number
  tipo: Tipo
  diasAcceso: number
  intervenciones: number // últimos 12 meses
  ultimoPlan: number | null
  alertas: Alerta[]
  accesos: Acceso[]
  eventos: Evento[]
}

export const INDICADORES = ['fistula', 'prolongado', 'infeccion', 'excedidos', 'maduracion', 'plan'] as const
export type Indicador = (typeof INDICADORES)[number]

const dividir = (a: number, b: number) => (b ? a / b : null)
export const pacientesMes = (c: Conteo) => c.fistula + c.injerto + c.cateter

interface Definicion {
  /** null = no hay datos para calcularlo. */
  valor: (c: Conteo) => number | null
  subirEsMejor: boolean
  meta: number
}
export const DEFINICION: Record<Indicador, Definicion> = {
  fistula: { valor: (c) => dividir(c.fistula, pacientesMes(c)), subirEsMejor: true, meta: 0.66 },
  prolongado: { valor: (c) => dividir(c.prolongado, pacientesMes(c)), subirEsMejor: false, meta: 0.1 },
  infeccion: { valor: (c) => dividir(c.infecciones * 1000, c.diasCateter), subirEsMejor: false, meta: 1.5 },
  excedidos: { valor: (c) => dividir(c.excedidos, c.fistula + c.injerto), subirEsMejor: false, meta: 0.05 },
  maduracion: { valor: (c) => dividir(c.maduras, c.evaluadas), subirEsMejor: true, meta: 0.7 },
  plan: { valor: (c) => dividir(c.planVigente, pacientesMes(c)), subirEsMejor: true, meta: 0.9 },
}

export function cumpleMeta(i: Indicador, valor: number | null): boolean | null {
  if (valor === null) return null
  const { meta, subirEsMejor } = DEFINICION[i]
  return subirEsMejor ? valor >= meta : valor <= meta
}

export const ROLES = ['admin', 'analista', 'jefatura', 'visitante'] as const
export type Rol = (typeof ROLES)[number]
export interface Sesion {
  id: string
  nombre: string
  rol: Rol
  /** Si existe, la persona solo puede ver esta unidad. */
  unidad: Unidad | null
}
/** Accesos de demostración, sin clave y de solo lectura. */
export const DEMOS = {
  visitante: { id: 'demo-visitante', nombre: '', rol: 'visitante', unidad: null },
  jefatura: { id: 'demo-jefatura', nombre: '', rol: 'jefatura', unidad: 'parque' },
} as const satisfies Record<string, Sesion>
export type Demo = keyof typeof DEMOS
