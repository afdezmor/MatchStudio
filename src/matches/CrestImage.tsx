import { useEffect, useState } from 'react'
import { Shield } from 'lucide-react'
import { readCrestAdjustment, type CrestAdjustment } from './crestStorage'
import './crest.css'

interface Props {
  src?: string
  teamId?: number | string
  alt: string
  size?: number
  className?: string
  ignorePositionAdjustment?: boolean
}

export default function CrestImage({
  src,
  teamId,
  alt,
  size = 64,
  className = '',
  ignorePositionAdjustment = false
}: Props) {
  const [failed, setFailed] = useState(false)
  const [bounds, setBounds] = useState({
    x: 0,
    y: 0,
    width: 1,
    height: 1
  })
  const [natural, setNatural] = useState({
    width: 1,
    height: 1
  })
  const [adjustment, setAdjustment] = useState<CrestAdjustment>(
    () => readCrestAdjustment(teamId)
  )

  useEffect(() => {
    const refresh = () => setAdjustment(readCrestAdjustment(teamId))

    window.addEventListener('matchstudio:crest-adjusted', refresh)

    return () => {
      window.removeEventListener('matchstudio:crest-adjusted', refresh)
    }
  }, [teamId])

  useEffect(() => {
    setFailed(false)
    setBounds({ x: 0, y: 0, width: 1, height: 1 })
    setNatural({ width: 1, height: 1 })
  }, [src])

  function inspect(event: React.SyntheticEvent<HTMLImageElement>) {
    const image = event.currentTarget
    const width = image.naturalWidth
    const height = image.naturalHeight

    if (!width || !height) {
      setFailed(true)
      return
    }

    setNatural({ width, height })

    try {
      const ratio = Math.min(1, 256 / Math.max(width, height))
      const canvas = document.createElement('canvas')

      canvas.width = Math.max(1, Math.round(width * ratio))
      canvas.height = Math.max(1, Math.round(height * ratio))

      const context = canvas.getContext('2d', {
        willReadFrequently: true
      })

      if (!context) {
        throw new Error('No se pudo analizar el escudo')
      }

      context.drawImage(image, 0, 0, canvas.width, canvas.height)

      const pixels = context.getImageData(
        0,
        0,
        canvas.width,
        canvas.height
      ).data

      let minX = canvas.width
      let minY = canvas.height
      let maxX = -1
      let maxY = -1

      for (let y = 0; y < canvas.height; y += 1) {
        for (let x = 0; x < canvas.width; x += 1) {
          const alpha = pixels[(y * canvas.width + x) * 4 + 3]

          if (alpha > 24) {
            minX = Math.min(minX, x)
            minY = Math.min(minY, y)
            maxX = Math.max(maxX, x)
            maxY = Math.max(maxY, y)
          }
        }
      }

      if (maxX >= minX && maxY >= minY) {
        setBounds({
          x: minX / canvas.width,
          y: minY / canvas.height,
          width: (maxX - minX + 1) / canvas.width,
          height: (maxY - minY + 1) / canvas.height
        })
      } else {
        setBounds({ x: 0, y: 0, width: 1, height: 1 })
      }
    } catch {
      setBounds({ x: 0, y: 0, width: 1, height: 1 })
    }
  }

  const usable = Math.max(1, size * 0.82 * adjustment.scale)

  const scale =
    usable /
    Math.max(
      bounds.width * natural.width,
      bounds.height * natural.height
    )

  const imageWidth = natural.width * scale
  const imageHeight = natural.height * scale

  const offsetX = ignorePositionAdjustment
    ? 0
    : adjustment.x * size / 100

  const offsetY = ignorePositionAdjustment
    ? 0
    : adjustment.y * size / 100

  const style = {
    width: imageWidth,
    height: imageHeight,
    left:
      size / 2 -
      (bounds.x + bounds.width / 2) * imageWidth +
      offsetX,
    top:
      size / 2 -
      (bounds.y + bounds.height / 2) * imageHeight +
      offsetY
  } as React.CSSProperties

  const apiImage =
    src?.startsWith('https://ligaafade.es/') ||
    src?.startsWith('http://ligaafade.es/')

  return (
    <span
      className={`crest-frame ${className}`}
      style={{ width: size, height: size }}
      aria-label={alt}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          crossOrigin={apiImage ? 'anonymous' : undefined}
          style={style}
          onLoad={inspect}
          onError={() => setFailed(true)}
        />
      ) : (
        <Shield size={Math.round(size * 0.52)} />
      )}
    </span>
  )
}