import type { ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DEFINICION, pacientesMes, TIPOS, type Indicador, type Tipo } from '../../shared/dominio.ts'
import { useIdioma } from '../i18n.tsx'
import { useReporte } from '../reporte.tsx'
import { deEje, formatear, nombreMes } from '../utiles/formato.ts'

const EJE = { fill: 'var(--texto-2)', fontSize: 14 }

export const COLOR_TIPO: Record<Tipo, string> = { fistula: 'var(--azul)', injerto: 'var(--verde)', cateter: 'var(--naranja)' }

function Globo({ titulo, filas }: { titulo: string; filas: { color?: string; valor: string; nombre: string }[] }) {
  return (
    <div className="rounded-md border border-linea bg-superficie px-3 py-2 text-sm shadow-lg">
      <p className="mb-1 text-texto2 first-letter:uppercase">{titulo}</p>
      {filas.map((f) => (
        <p key={f.nombre} className="flex items-center gap-2">
          <i className="h-0.5 w-4" style={{ background: f.color }} /><b>{f.valor}</b><span className="text-texto2">{f.nombre}</span>
        </p>
      ))}
    </div>
  )
}

export function Leyenda({ children }: { children: ReactNode }) {
  return <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-texto2">{children}</ul>
}

/** Indicador por mes contra el mismo mes del año anterior. */
export function Tendencia({ indicador, alto = 300 }: { indicador: Indicador; alto?: number }) {
  const { t, idioma } = useIdioma()
  const { datos, filtros, alternar, fijo } = useReporte()
  const { valor, meta } = DEFINICION[indicador]
  const r = datos!
  const puntos = r.tendencia.map((f, i) => ({ mes: f.id, actual: valor(f), anterior: valor(r.tendenciaAnterior[i]) }))

  return (
    <>
      <Leyenda>
        <li className="flex items-center gap-2"><i className="h-0.5 w-5 bg-azul" />{t('actual')}</li>
        <li className="flex items-center gap-2"><i className="h-0.5 w-5 bg-gris" />{t('anterior')}</li>
        <li className="flex items-center gap-2"><i className="w-5 border-t-2 border-dashed border-texto2" />{t('meta')}: {deEje(indicador, meta)}</li>
      </Leyenda>
      <div className="mt-3 min-w-0" style={{ height: alto }}>
        <ResponsiveContainer>
          <LineChart data={puntos} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
            onClick={(e) => { if (!fijo && e.activeLabel) alternar('mes', String(e.activeLabel)) }}>
            <CartesianGrid vertical={false} stroke="var(--linea)" />
            <XAxis dataKey="mes" tick={EJE} tickFormatter={(m: string) => nombreMes(m, idioma)} axisLine={{ stroke: 'var(--linea)' }} tickLine={false} />
            <YAxis tick={EJE} width={54} domain={['auto', 'auto']} tickFormatter={(v: number) => deEje(indicador, v)} axisLine={false} tickLine={false} />
            {!fijo && (
              <Tooltip isAnimationActive={false} cursor={{ stroke: 'var(--texto-2)' }} content={({ active, payload, label }) => active && payload?.length ? (
                <Globo titulo={nombreMes(String(label), idioma, true)} filas={[
                  { color: 'var(--azul)', valor: formatear(indicador, payload[0].payload.actual), nombre: t('actual') },
                  { color: 'var(--gris-serie)', valor: formatear(indicador, payload[0].payload.anterior), nombre: t('anterior') },
                ]} />
              ) : null} />
            )}
            <ReferenceLine y={meta} ifOverflow="extendDomain" stroke="var(--texto-2)" strokeWidth={1.5} strokeDasharray="6 4" />
            <Line dataKey="anterior" stroke="var(--gris-serie)" strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line dataKey="actual" stroke="var(--azul)" strokeWidth={3} isAnimationActive={false}
              activeDot={{ r: 6, stroke: 'var(--superficie)', strokeWidth: 2 }}
              dot={({ cx, cy, payload }) => filtros.mes.includes(payload.mes)
                ? <circle key={payload.mes} cx={cx} cy={cy} r={6} fill="var(--azul)" stroke="var(--superficie)" strokeWidth={2} />
                : <g key={payload.mes} />} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </>
  )
}

/** Reparto de los pacientes por acceso, mes a mes. */
export function Composicion() {
  const { t, idioma } = useIdioma()
  const { datos, filtros, alternar, fijo } = useReporte()
  const puntos = datos!.tendencia.map((f) => {
    const total = pacientesMes(f) || 1
    return { id: f.id, n: f, ...Object.fromEntries(TIPOS.map((k) => [k, (f[k] / total) * 100])) }
  })
  return (
    <>
      <Leyenda>
        {TIPOS.map((k) => <li key={k} className="flex items-center gap-2"><i className="h-3 w-3 rounded-sm" style={{ background: COLOR_TIPO[k] }} />{t(`tipo.${k}`)}</li>)}
      </Leyenda>
      <div className="mt-3 min-w-0" style={{ height: 270 }}>
        <ResponsiveContainer>
          <BarChart data={puntos} barCategoryGap="18%" margin={{ top: 4, right: 4, left: 0, bottom: 0 }}
            onClick={(e) => { if (!fijo && e.activeLabel) alternar('mes', String(e.activeLabel)) }}>
            <XAxis dataKey="id" tick={EJE} tickFormatter={(m: string) => nombreMes(m, idioma)} axisLine={{ stroke: 'var(--linea)' }} tickLine={false} />
            <YAxis tick={EJE} width={48} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(v: number) => `${v}%`} axisLine={false} tickLine={false} />
            {!fijo && (
              <Tooltip isAnimationActive={false} cursor={{ fill: 'var(--plano)' }} content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null
                const p = payload[0].payload as Record<string, number> & { n: Record<string, number> }
                return <Globo titulo={nombreMes(String(label), idioma, true)}
                  filas={TIPOS.map((k) => ({ color: COLOR_TIPO[k], valor: `${p[k].toFixed(1)}%`, nombre: `${t(`tipo.${k}`)} (${p.n[k]})` }))} />
              }} />
            )}
            {TIPOS.map((k) => (
              <Bar key={k} dataKey={k} stackId="a" fill={COLOR_TIPO[k]} stroke="var(--superficie)" strokeWidth={2} isAnimationActive={false}>
                {puntos.map((p) => <Cell key={p.id} fillOpacity={filtros.mes.length && !filtros.mes.includes(p.id) ? 0.4 : 1} />)}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  )
}
