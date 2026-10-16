import { toPng } from 'html-to-image'
import type { AspectRatio } from './model'

export function safeFilename(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80) || 'matchstudio_diseno'
}

export async function downloadPoster(
  node: HTMLElement,
  name: string,
  aspectRatio: AspectRatio = 'stories'
): Promise<{ width: number; height: number }> {
  try {
    if (document.fonts?.ready) {
      await document.fonts.ready
    }
  } catch {
    // Continuar si fonts.ready no estuviese soportado
  }

  const images = [...node.querySelectorAll('img')]
  await Promise.all(images.map(async (image) => {
    try {
      if (!image.complete) {
        await new Promise<void>((resolve) => {
          image.onload = () => resolve()
          image.onerror = () => resolve() // No bloquear exportación si un avatar secundario falla
        })
      }
      if (image.decode) {
        await image.decode().catch(() => {})
      }
    } catch {
      // Ignorar fallos de decodificación individual
    }
  }))

  const isSquare = aspectRatio === 'square' || node.classList.contains('poster-ratio-square')
  const width = 360
  const height = isSquare ? 360 : 640
  const pixelRatio = 3 // Genera 1080 × 1080 o 1080 × 1920

  const dataUrl = await toPng(node, {
    width,
    height,
    pixelRatio,
    cacheBust: true,
    filter: (domNode) => {
      // Ignorar elementos de edición o arrastre temporal durante la exportación
      if (domNode instanceof HTMLElement && domNode.classList.contains('ignore-export')) {
        return false
      }
      return true
    }
  })

  const link = document.createElement('a')
  link.download = `${safeFilename(name)}.png`
  link.href = dataUrl
  link.click()

  return {
    width: width * pixelRatio,
    height: height * pixelRatio
  }
}

