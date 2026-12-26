/** Tres columnas: la última es la que se sale de lo esperado. */
export const Marca = ({ tam = 28 }: { tam?: number }) => (
  <svg width={tam} height={tam} viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
    <rect x="1" y="15" width="7" height="12" rx="1.5" fill="#fff" />
    <rect x="10.5" y="9" width="7" height="18" rx="1.5" fill="#fff" />
    <rect x="20" y="1" width="7" height="26" rx="1.5" fill="#ff8a3d" />
  </svg>
)
