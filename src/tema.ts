import { useState } from 'react'

export function useTema() {
  const [oscuro, setOscuro] = useState(document.documentElement.dataset.theme === 'dark')
  const cambiar = () => {
    const nuevo = oscuro ? 'light' : 'dark'
    document.documentElement.dataset.theme = nuevo
    try { localStorage.setItem('tema', nuevo) } catch { /* sin almacenamiento */ }
    setOscuro(!oscuro)
  }
  return { oscuro, cambiar }
}
