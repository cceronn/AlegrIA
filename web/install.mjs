for (const target of document.querySelectorAll('[data-install-options]')) {
  target.append(document.querySelector('#install-options').content.cloneNode(true))
}

const connectionMessage = document.querySelector('#connectionMessage')
function showConnectionStatus() {
  connectionMessage.hidden = navigator.onLine
}
showConnectionStatus()
window.addEventListener('online', showConnectionStatus)
window.addEventListener('offline', showConnectionStatus)

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/service-worker.js').catch(error => {
    console.warn('No se pudo activar la pantalla sin conexión.', error)
  })
}

// A docked virtual keyboard can resize only the visual viewport in Safari and Chromium.
const viewport = window.visualViewport
if (viewport) {
  let layoutWidth = window.innerWidth
  let restingHeight = window.innerHeight
  const updateKeyboard = () => {
    if (window.innerWidth !== layoutWidth) {
      layoutWidth = window.innerWidth
      restingHeight = window.innerHeight
    }
    const isEditing = document.activeElement?.matches('textarea, input')
    if (!isEditing && viewport.scale === 1) restingHeight = window.innerHeight
    const keyboardOpen = isEditing && viewport.scale === 1 && restingHeight - viewport.height > 120
    document.documentElement.classList.toggle('keyboard-open', keyboardOpen)
    document.documentElement.style.setProperty('--visible-height', `${viewport.height}px`)
  }
  viewport.addEventListener('resize', updateKeyboard)
  window.addEventListener('resize', updateKeyboard)
  document.addEventListener('focusin', updateKeyboard)
  document.addEventListener('focusout', () => requestAnimationFrame(updateKeyboard))
  updateKeyboard()
}
