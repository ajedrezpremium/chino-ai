// Al activarse una versión nueva del service worker, recargar una vez
// para no quedarse con chunks antiguos en caché (evita fotos/JS/headers obsoletos).
if ('serviceWorker' in navigator) {
  let swReloaded = false
  const forceReload = () => {
    if (swReloaded) return
    swReloaded = true
    window.location.reload()
  }
  navigator.serviceWorker.addEventListener('controllerchange', forceReload)

  const checkUpdate = async () => {
    try {
      const r = await navigator.serviceWorker.getRegistration()
      if (!r) return
      await r.update()
      // Si hay un SW esperando, forzar activación (autoUpdate debería hacerlo,
      // pero esto cubre móviles con PWA instalada y caché persistente).
      if (r.waiting) {
        r.waiting.postMessage({ type: 'SKIP_WAITING' })
      }
    } catch {}
  }

  checkUpdate()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkUpdate()
  })
  window.addEventListener('focus', checkUpdate)
  setInterval(checkUpdate, 60 * 1000)
}
