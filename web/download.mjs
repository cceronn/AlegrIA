let androidPort
globalThis.window?.addEventListener('message', event => {
  if (event.data !== 'alegria-file-download' || !event.ports.length) return
  androidPort?.close()
  androidPort = event.ports[0]
})

export function download(name, blob) {
  if (androidPort) {
    const reader = new FileReader()
    reader.addEventListener('load', () => {
      const base64 = reader.result.split(',')[1]
      androidPort.postMessage(JSON.stringify({name, type: blob.type.split(';')[0], base64}))
    })
    reader.readAsDataURL(blob)
    return
  }
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
