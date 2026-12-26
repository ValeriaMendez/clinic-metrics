import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// El modo "estatico" genera una demo sin servidor: los cálculos corren en el navegador.
export default defineConfig(({ mode }) => ({
  base: mode === 'estatico' ? './' : '/',
  plugins: [react(), tailwindcss()],
  server: { proxy: { '/api': 'http://localhost:4000' } },
  test: { include: ['tests/**/*.test.ts'] },
}))
