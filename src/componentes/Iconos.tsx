const trazos = {
  info: 'M12 11v6M12 7.5v.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z',
  bajar: 'M12 4v11m0 0 4-4m-4 4-4-4M5 20h14',
  cerrar: 'M6 6l12 12M18 6 6 18',
  abajo: 'M6 9l6 6 6-6',
  presentar: 'M4 5h16v11H4zM12 16v4M8 20h8',
  izquierda: 'M15 5l-7 7 7 7',
  derecha: 'M9 5l7 7-7 7',
  sube: 'M12 19V5m0 0-6 6m6-6 6 6',
  baja: 'M12 5v14m0 0-6-6m6 6 6-6',
  si: 'M5 12.5l4.5 4.5L19 7.5',
}
export function Icono({ nombre, tam = 18 }: { nombre: keyof typeof trazos; tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d={trazos[nombre]} />
    </svg>
  )
}
