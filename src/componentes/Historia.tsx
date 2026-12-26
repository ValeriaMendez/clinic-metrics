import type { FichaPaciente, TipoEvento } from '../../shared/dominio.ts'
import { FIN } from '../../shared/generar.ts'
import { useIdioma } from '../i18n.tsx'
import { fechaCorta } from '../utiles/formato.ts'
import { Dialogo } from './Dialogo.tsx'
import { COLOR_TIPO, Leyenda } from './Graficos.tsx'

const FORMA: Record<TipoEvento, string> = {
  infeccion: 'rounded-full', angioplastia: 'rotate-45', trombectomia: '', revision: 'rounded-t-full',
}
const Marca = ({ tipo }: { tipo: TipoEvento }) => (
  <i className={`block size-3 border-2 border-superficie bg-texto ${FORMA[tipo]}`} style={{ outline: '1px solid var(--texto)' }} />
)

/** Todos los accesos del paciente en una sola línea de tiempo. */
export function Historia({ paciente: p, alCerrar }: { paciente: FichaPaciente; alCerrar: () => void }) {
  const { t, idioma } = useIdioma()
  const inicio = Math.min(...p.accesos.map((a) => a.creado))
  const total = Math.max(1, FIN - inicio)
  const x = (dia: number) => ((dia - inicio) / total) * 100
  const primero = new Date(inicio * 86_400_000).getUTCFullYear() + 1
  const ultimo = new Date(FIN * 86_400_000).getUTCFullYear()
  const anios = Array.from({ length: ultimo - primero + 1 }, (_, i) => primero + i)
  const tipos = [...new Set(p.eventos.map((e) => e.tipo))]

  return (
    <Dialogo titulo={`${p.id}: ${t('his.titulo')}`} alCerrar={alCerrar} ancho="max-w-4xl">
      <p className="mb-5 text-texto2">
        {t('his.desde', { f: fechaCorta(p.inicio, idioma) })}. {t(`unidad.${p.unidad}`)}, {t(`turno.${p.turno}`).toLowerCase()}.
      </p>
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[34rem]">
          <ol className="grid gap-2">
            {p.accesos.map((a, i) => {
              const fin = a.fin ?? FIN
              const uso = a.uso ?? fin
              return (
                <li key={i} className="grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-3">
                  <span className="text-[15px] font-semibold">{t(`tipo.${a.tipo}`)}</span>
                  <span className="relative block h-9 rounded-sm bg-plano" role="img"
                    aria-label={`${fechaCorta(a.creado, idioma)} – ${a.fin === null ? t('his.hoy') : fechaCorta(a.fin, idioma)}`}>
                    {uso > a.creado && (
                      <span className="absolute inset-y-2 rounded-l-sm border-2 border-dashed" style={{ left: `${x(a.creado)}%`, width: `${x(uso) - x(a.creado)}%`, borderColor: COLOR_TIPO[a.tipo] }} />
                    )}
                    {fin > uso && (
                      <span className="absolute inset-y-1.5 min-w-1 rounded-sm" style={{ left: `${x(uso)}%`, width: `${x(fin) - x(uso)}%`, background: COLOR_TIPO[a.tipo] }} />
                    )}
                    {p.eventos.filter((e) => e.acceso === i).map((e, k) => (
                      <span key={k} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${x(e.dia)}%` }}><Marca tipo={e.tipo} /></span>
                    ))}
                  </span>
                </li>
              )
            })}
          </ol>
          <div className="relative mt-1 ml-[5.75rem] h-6 text-sm text-texto2" aria-hidden="true">
            {anios.map((a) => <span key={a} className="absolute -translate-x-1/2" style={{ left: `${x(Date.UTC(a, 0, 1) / 86_400_000)}%` }}>{a}</span>)}
          </div>
        </div>
      </div>
      <div className="mt-3">
        <Leyenda>
          <li className="flex items-center gap-2"><i className="h-3 w-6 rounded-sm border-2 border-dashed border-texto2" />{t('his.preparacion')}</li>
          <li className="flex items-center gap-2"><i className="h-3 w-6 rounded-sm bg-texto2" />{t('his.uso')}</li>
          {tipos.map((k) => <li key={k} className="flex items-center gap-2"><Marca tipo={k} />{t(`ev.${k}`)}</li>)}
        </Leyenda>
      </div>
      <h3 className="mt-6 mb-2 text-lg font-bold">{t('his.eventos')}</h3>
      {p.eventos.length === 0 ? <p className="text-texto2">{t('his.sinEventos')}</p> : (
        <ul className="grid gap-x-8 sm:grid-cols-2">
          {[...p.eventos].reverse().map((e, i) => (
            <li key={i} className="flex justify-between gap-3 border-b border-linea py-2">
              <span>{t(`ev.${e.tipo}`)} <span className="text-texto2">({t(`tipo.${p.accesos[e.acceso].tipo}`).toLowerCase()})</span></span>
              <span className="text-texto2 tabular-nums">{fechaCorta(e.dia, idioma)}</span>
            </li>
          ))}
        </ul>
      )}
    </Dialogo>
  )
}
