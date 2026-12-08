// Foto's verkleinen voordat ze in IndexedDB (en in de backup) komen.
// Een iPhone-foto van 3-5 MB wordt zo een JPEG van ongeveer 30-60 kB.

export const PHOTO_MAX = 600

/** Afmetingen binnen `max`, met behoud van verhouding */
export function fitWithin(w: number, h: number, max = PHOTO_MAX) {
  if (w <= max && h <= max) return { w, h }
  const s = max / Math.max(w, h)
  return { w: Math.round(w * s), h: Math.round(h * s) }
}

async function decode(file: Blob): Promise<{ source: CanvasImageSource; w: number; h: number; close?: () => void }> {
  if ('createImageBitmap' in window) {
    try {
      // 'from-image' draait de foto volgens de EXIF-oriëntatie van de camera
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { source: bmp, w: bmp.width, h: bmp.height, close: () => bmp.close() }
    } catch {
      /* val terug op <img> */
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return { source: img, w: img.naturalWidth, h: img.naturalHeight }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Verkleint een gekozen foto tot een JPEG-data-URL */
export async function photoToDataUrl(file: Blob, max = PHOTO_MAX, quality = 0.8): Promise<string> {
  const img = await decode(file)
  const { w, h } = fitWithin(img.w, img.h, max)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Foto verwerken lukt niet op dit toestel.')
  // Witte achtergrond voor transparante PNG's
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(img.source, 0, 0, w, h)
  img.close?.()
  return canvas.toDataURL('image/jpeg', quality)
}
