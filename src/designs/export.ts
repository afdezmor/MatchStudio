import { toPng } from 'html-to-image'

export function safeFilename(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80) || 'matchstudio_diseno'
}

export async function downloadPoster(node: HTMLElement, name: string): Promise<void> {
  await document.fonts.ready
  const images = [...node.querySelectorAll('img')]
  await Promise.all(images.map(async (image) => {
    if (!image.complete) await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('No se pudo cargar una imagen del diseño.'))
    })
    if (image.decode) await image.decode()
  }))

  const dataUrl = await toPng(node, { width: 360, height: 640, pixelRatio: 3, cacheBust: true })
  const image = new Image()
  image.src = dataUrl
  await image.decode()
  if (image.naturalWidth !== 1080 || image.naturalHeight !== 1920) {
    throw new Error(`La imagen exportada tiene un tamaño inesperado (${image.naturalWidth} × ${image.naturalHeight}).`)
  }
  const link = document.createElement('a')
  link.download = `${safeFilename(name)}.png`
  link.href = dataUrl
  link.click()
}

