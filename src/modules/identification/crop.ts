export interface Size { width: number, height: number }
export interface Crop extends Size { x: number, y: number }
export type Handle = 'move' | 'nw' | 'ne' | 'sw' | 'se'

export function fullImage({ width, height }: Size): Crop {
  return { x: 0, y: 0, width, height }
}

export function validateCrop(rect: Crop, image: Size) {
  const { x, y, width, height } = rect
  if (![x, y, width, height].every(Number.isSafeInteger) ||
      x < 0 || y < 0 || width < 1 || height < 1 ||
      x + width > image.width || y + height > image.height) {
    throw new Error('Crop outside image')
  }
}

// Measure from the drag origin, not the previous event, to avoid accumulating rounding error.
export function pixelDelta(distance: number, displayed: number, original: number) {
  if (!Number.isFinite(distance) || !Number.isFinite(displayed) || displayed <= 0) {
    throw new Error('Invalid display coordinates')
  }
  return Math.round(distance * original / displayed)
}

function clamp(value: number, low: number, high: number) {
  return Math.max(low, Math.min(value, high))
}

export function adjustCrop(rect: Crop, image: Size, handle: Handle, dx: number, dy: number): Crop {
  const { x, y, width, height } = rect
  if (handle === 'move') {
    return { ...rect, x: clamp(x + dx, 0, image.width - width), y: clamp(y + dy, 0, image.height - height) }
  }
  const right = x + width
  const bottom = y + height
  const left = handle.endsWith('w') ? clamp(x + dx, 0, right - 1) : x
  const top = handle.startsWith('n') ? clamp(y + dy, 0, bottom - 1) : y
  const endX = handle.endsWith('e') ? clamp(right + dx, x + 1, image.width) : right
  const endY = handle.startsWith('s') ? clamp(bottom + dy, y + 1, image.height) : bottom
  return { x: left, y: top, width: endX - left, height: endY - top }
}
