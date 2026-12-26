// Corre antes del primer dibujo para que no haya un parpadeo de color.
(() => {
  const raiz = document.documentElement
  let guardado = null
  try { guardado = localStorage.getItem('tema') } catch { /* sin almacenamiento */ }
  raiz.dataset.theme = guardado || raiz.dataset.theme
    || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
})()
