// Al activarse una versión nueva del service worker, recargar una vez
// para no quedarse con chunks antiguos en caché (evita fotos/JS obsoletos).
if ('serviceWorker' in navigator) {
  let swReloaded = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (swReloaded) return
    swReloaded = true
    window.location.reload()
  })
  navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {})
}
