import { tarjeta } from './componentes/tarjetas.tsx'

const rejilla = 'grid gap-4 xl:grid-cols-12 [&>*]:min-w-0'

export const Resumen = () => (
  <div className={rejilla}>
    <div className="grid xl:col-span-4">{tarjeta('indicadores')}</div>
    <div className="grid xl:col-span-8">{tarjeta('principal')}</div>
    <div className="grid xl:col-span-12">{tarjeta('mapa')}</div>
    <div className="grid xl:col-span-4">{tarjeta('unidad')}</div>
    <div className="grid xl:col-span-4">{tarjeta('antiguedad')}</div>
    <div className="grid xl:col-span-4">{tarjeta('turno')}</div>
  </div>
)

export const Accesos = () => (
  <div className={rejilla}>
    <div className="grid xl:col-span-6">{tarjeta('composicion')}</div>
    <div className="grid xl:col-span-6">{tarjeta('cateteres')}</div>
    <div className="grid xl:col-span-6">{tarjeta('maduracion')}</div>
    <div className="grid xl:col-span-6">{tarjeta('intervenciones')}</div>
  </div>
)
