/** Fondo decorativo: luces difusas que se desplazan despacio y sin parar. El contenedor necesita `isolate`. */
export function Fondo({ fijo = false }: { fijo?: boolean }) {
  return (
    <div aria-hidden="true" className={`fondo pointer-events-none inset-0 -z-10 overflow-hidden ${fijo ? 'fixed' : 'absolute'}`}>
      <i /><i /><i />
    </div>
  )
}
