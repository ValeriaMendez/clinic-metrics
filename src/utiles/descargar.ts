export function descargar(archivo: Blob, nombre: string) {
  const enlace = document.createElement('a')
  enlace.href = URL.createObjectURL(archivo)
  enlace.download = nombre
  document.body.append(enlace)
  enlace.click()
  enlace.remove()
  setTimeout(() => URL.revokeObjectURL(enlace.href), 60_000)
}

/** Comillas dobles y, para que Excel no lo lea como fórmula, un apóstrofo si el texto empieza con = + - @. */
const celda = (v: string | number | null) => {
  if (v === null) return ''
  if (typeof v === 'number') return String(v)
  return `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replaceAll('"', '""')}"`
}

export function descargarCsv(filas: (string | number | null)[][], nombre: string) {
  // El BOM hace que Excel muestre bien las tildes.
  descargar(new Blob([`\uFEFF${filas.map((f) => f.map(celda).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' }), nombre)
}
