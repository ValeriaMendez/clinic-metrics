import { StrictMode, useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, MemoryRouter, Navigate, Route, Routes } from 'react-router-dom'
import type { Sesion } from '../shared/dominio.ts'
import { api, ESTATICO } from './api.ts'
import { ProveedorExportar } from './componentes/Exportar.tsx'
import { Marco, puedeVerUsuarios } from './componentes/Marco.tsx'
import { Entrada } from './Entrada.tsx'
import './estilos.css'
import { ProveedorIdioma } from './i18n.tsx'
import { ProveedorReporte } from './reporte.tsx'
import { Pacientes } from './Pacientes.tsx'
import { Usuarios } from './Usuarios.tsx'
import { Accesos, Resumen } from './vistas.tsx'

function App() {
  const [sesion, setSesion] = useState<Sesion | null | undefined>(undefined)
  useEffect(() => { api.sesion().then(setSesion, () => setSesion(null)) }, [])
  const vencer = useCallback(() => setSesion(null), [])
  const salir = () => { api.salir().catch(() => {}).finally(vencer) }

  if (sesion === undefined) return null
  if (!sesion) return <Entrada alEntrar={setSesion} />
  return (
    <ProveedorReporte key={sesion.id} sesion={sesion} alVencer={vencer}>
      <ProveedorExportar>
        <Routes>
          <Route element={<Marco alSalir={salir} />}>
            <Route index element={<Resumen />} />
            <Route path="accesos" element={<Accesos />} />
            <Route path="pacientes" element={<Pacientes />} />
            {puedeVerUsuarios(sesion) && <Route path="usuarios" element={<Usuarios />} />}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </ProveedorExportar>
    </ProveedorReporte>
  )
}

const Rutas = ESTATICO ? MemoryRouter : BrowserRouter

createRoot(document.getElementById('raiz')!).render(
  <StrictMode><ProveedorIdioma><Rutas><App /></Rutas></ProveedorIdioma></StrictMode>,
)
