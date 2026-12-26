import {
  TURNOS, UNIDADES,
  type Acceso, type Evento, type Paciente, type Unidad,
} from './dominio.ts'

// Pacientes inventados. La semilla es fija: siempre sale la misma red de unidades.
const SEMILLA = 71
export const CORTE = '2026-11-30'
export const aDia = (iso: string) => Date.parse(iso) / 86_400_000
export const FIN = aDia(CORTE)
/** Dos años visibles: el periodo más largo y su año anterior. */
export const INICIO = aDia('2024-12-01')
const COHORTE_INICIAL = 330
const INGRESOS_POR_MES = 11
const SALIDA_ANUAL = 0.24

const PESO_UNIDAD: Record<Unidad, number> = { norte: 32, centro: 28, parque: 23, mirador: 17 }
/** Más alto = tarda más en conseguir un acceso definitivo. */
const DEMORA: Record<Unidad, number> = { norte: 0.7, centro: 1, parque: 0.95, mirador: 1.9 }
const INFECCION_DIARIA: Record<Unidad, number> = { norte: 0.0011, centro: 0.0021, parque: 0.0013, mirador: 0.0022 }
/** Centro cambió su protocolo de cuidado del catéter en esta fecha. */
const PROTOCOLO_CENTRO = aDia('2026-03-01')
const ATRASO_PLAN: Record<Unidad, number> = { norte: 0.8, centro: 0.98, parque: 0.88, mirador: 1.2 }

function aleatorio(semilla: number) {
  let s = semilla
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function generarPacientes(): Paciente[] {
  const azar = aleatorio(SEMILLA)
  const entre = (a: number, b: number) => Math.round(a + azar() * (b - a))
  const exponencial = (media: number) => Math.max(1, Math.round(-Math.log(1 - azar()) * media))
  const elegirUnidad = (): Unidad => {
    let resto = azar() * 100
    return UNIDADES.find((u) => (resto -= PESO_UNIDAD[u]) < 0) ?? 'norte'
  }

  const ingresos = Array.from({ length: COHORTE_INICIAL }, () => INICIO - entre(1, 2000))
  for (let dia = INICIO; dia <= FIN; dia += exponencial(30.4 / INGRESOS_POR_MES)) ingresos.push(dia)

  return ingresos.sort((a, b) => a - b).map((inicio, n) => {
    const unidad = elegirUnidad()
    // La cohorte inicial ya sobrevivió hasta el comienzo de los datos.
    const salida = Math.max(inicio, INICIO) + exponencial(365 / SALIDA_ANUAL)
    const p: Paciente = {
      id: `P-${String(1001 + n)}`, unidad, turno: TURNOS[Math.floor(azar() ** 1.3 * 3)],
      inicio, fin: salida <= FIN ? salida : null, accesos: [], eventos: [], revisiones: [], sinOpcion: null,
    }
    const limite = p.fin ?? FIN
    crearAccesos(p, limite)
    for (let d = inicio + entre(5, 120); d <= limite; d += Math.round(entre(250, 430) * ATRASO_PLAN[unidad])) p.revisiones.push(d)
    return p
  })

  function crearAccesos(p: Paciente, limite: number) {
    const avance = (d: number) => Math.min(1, Math.max(0, (d - INICIO) / (FIN - INICIO)))
    const abrir = (a: Acceso) => p.accesos.push(a) - 1
    let dia = p.inicio
    let intentos = 0

    // Una parte llega con la fístula lista; el resto empieza con catéter.
    let enUso = azar() < 0.22 + 0.34 * avance(dia) - (p.unidad === 'mirador' ? 0.14 : 0)
      ? abrir({ tipo: 'fistula', creado: dia - entre(80, 240), uso: dia, fin: null }) : -1

    while (dia <= limite) {
      if (enUso < 0) {
        const cateter = abrir({ tipo: 'cateter', creado: dia, uso: dia, fin: null })
        let listo: number | null = null
        let espera = dia
        while (listo === null) {
          if (intentos >= 3 || azar() < 0.06) { p.sinOpcion = intentos >= 2 ? 'agotado' : 'decision'; break }
          const creado = espera + Math.round(entre(15, 110) * DEMORA[p.unidad] * (1 - 0.6 * avance(espera)))
          if (creado > limite) break
          intentos++
          const injerto = azar() < (intentos === 1 ? 0.1 : 0.42)
          const madura = azar() < (injerto ? 0.94 : 0.62 + 0.18 * avance(creado) - (p.unidad === 'mirador' ? 0.1 : 0))
          const uso = creado + (injerto ? entre(14, 30) : entre(45, 165))
          const nuevo = abrir({
            tipo: injerto ? 'injerto' : 'fistula', creado,
            uso: madura && uso <= limite ? uso : null, fin: madura ? null : creado + entre(150, 200),
          })
          if (!injerto) {
            for (let k = Math.floor(azar() ** 2 * 4); k > 0; k--) {
              const d = creado + entre(28, madura ? uso - creado - 1 : 140)
              if (d <= limite) p.eventos.push({ dia: d, tipo: azar() < 0.8 ? 'angioplastia' : 'revision', acceso: nuevo })
            }
          }
          if (madura) { listo = uso; enUso = nuevo } else espera = p.accesos[nuevo].fin!
        }
        const fin = listo !== null && listo <= limite ? listo + 7 : null
        p.accesos[cateter].fin = fin
        infectar(p, cateter, Math.min(fin ?? limite, limite))
        if (fin === null) break
        dia = listo!
      }

      const acceso = p.accesos[enUso]
      const injerto = acceso.tipo === 'injerto'
      const pierde = dia + exponencial(365 / (injerto ? 0.26 : 0.075))
      const hasta = Math.min(pierde, limite)
      // Pocos accesos concentran la mayoría de las intervenciones.
      const fragil = azar() < (injerto ? 0.2 : 0.07)
      const media = 365 / (fragil ? 4.2 : injerto ? 1.1 : 0.5)
      for (let d = dia + exponencial(media); d < hasta; d += exponencial(media)) {
        const s = azar()
        const tipo: Evento['tipo'] = s < 0.68 ? 'angioplastia' : s < 0.86 ? 'trombectomia' : 'revision'
        p.eventos.push({ dia: d, tipo, acceso: enUso })
      }
      if (pierde > limite) break
      acceso.fin = pierde
      enUso = -1
      dia = pierde
    }
    p.eventos.sort((a, b) => a.dia - b.dia)
  }

  function infectar(p: Paciente, acceso: number, hasta: number) {
    for (let d = p.accesos[acceso].uso! + 1; d <= hasta; d++) {
      const protocolo = p.unidad === 'centro' && d >= PROTOCOLO_CENTRO ? 0.38 : 1
      if (azar() < INFECCION_DIARIA[p.unidad] * protocolo) {
        p.eventos.push({ dia: d, tipo: 'infeccion', acceso })
        d += 30 // una recaída dentro del mes cuenta como la misma infección
      }
    }
  }
}
