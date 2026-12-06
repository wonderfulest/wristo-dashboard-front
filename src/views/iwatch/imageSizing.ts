export const IMAGE_WIDTH = 1200
export const IMAGE_HEIGHT = 1500
export function cropRect(width: number, height: number, zoom = 1, x = 50, y = 50) {
  if (width <= 0 || height <= 0 || zoom < 1) throw new Error('无效图片尺寸')
  const w = Math.min(width, height * 4 / 5) / zoom
  const h = w * 5 / 4
  return { x: (width - w) * Math.max(0, Math.min(100, x)) / 100, y: (height - h) * Math.max(0, Math.min(100, y)) / 100, width: w, height: h }
}
export async function loadImage(blob: Blob): Promise<HTMLImageElement> {
  if (!['image/png', 'image/jpeg'].includes(blob.type)) throw new Error('仅支持 PNG、JPG 图片')
  if (blob.size > 20 * 1024 * 1024) throw new Error('图片不能超过 20 MB')
  const url = URL.createObjectURL(blob)
  try {
    const image = new Image(); image.src = url; await image.decode()
    if (image.naturalWidth > 8192 || image.naturalHeight > 8192 || image.naturalWidth * image.naturalHeight > 32000000) throw new Error('图片尺寸过大，请先缩小图片')
    return image
  } finally { URL.revokeObjectURL(url) }
}
