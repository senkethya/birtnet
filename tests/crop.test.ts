import { expect, test, vi } from 'vitest'
import { adjustCrop, fullImage, pixelDelta, validateCrop } from '../src/modules/identification/crop'
import { photoTensor, preprocess } from '../src/modules/identification/preprocess'

const image = { width: 4000, height: 3000 }
const rect = { x: 600, y: 800, width: 900, height: 700 }

test('maps CSS displacement independently on each oriented axis with one rounding step', () => {
  expect(pixelDelta(83.125, 332.5, 4000)).toBe(1000)
  expect(pixelDelta(-36.5, 292, 3000)).toBe(-375)
  expect(pixelDelta(1, 319.7, 4000)).toBe(13)
  expect(pixelDelta(73, 292, 3000)).toBe(pixelDelta(125, 500, 3000))
  expect(() => pixelDelta(1, 0, 4000)).toThrow()
})

test('moves without resizing and clamps to each edge', () => {
  expect(adjustCrop(rect, image, 'move', -700, 4000)).toEqual({ ...rect, x: 0, y: 2300 })
  expect(adjustCrop(rect, image, 'move', 4000, -900)).toEqual({ ...rect, x: 3100, y: 0 })
})

test('resizes every corner independently while keeping the opposite one fixed', () => {
  expect(adjustCrop(rect, image, 'nw', 200, -50)).toEqual({ x: 800, y: 750, width: 700, height: 750 })
  expect(adjustCrop(rect, image, 'ne', 200, -50)).toEqual({ x: 600, y: 750, width: 1100, height: 750 })
  expect(adjustCrop(rect, image, 'sw', 200, -50)).toEqual({ x: 800, y: 800, width: 700, height: 650 })
  expect(adjustCrop(rect, image, 'se', 200, -50)).toEqual({ ...rect, width: 1100, height: 650 })
  expect(adjustCrop(rect, image, 'nw', 5000, 900)).toEqual({ x: 1499, y: 1499, width: 1, height: 1 })
  expect(adjustCrop(fullImage(image), image, 'se', 5000, 900)).toEqual(fullImage(image))
})

test('rejects empty, fractional, nonfinite and out-of-bounds worker selections', () => {
  validateCrop(fullImage(image), image)
  validateCrop({ x: 3999, y: 2999, width: 1, height: 1 }, image)
  for (const bad of [{ width: 0 }, { height: -1 }, { x: -1 }, { y: 1.2 }, { x: NaN },
    { height: Infinity }, { width: 3401 }, { y: 2301 }]) {
    expect(() => validateCrop({ ...rect, ...bad }, image)).toThrow()
  }
})

test('worker reads the oriented region at native size before standard preprocessing', async () => {
  const bitmap = { ...image, close: vi.fn() }
  const decode = vi.fn().mockResolvedValue(bitmap)
  const region = { x: 79, y: 120, width: 315, height: 270 }
  const pixels = { ...region, data: new Uint8ClampedArray(315 * 270 * 4).fill(92) } as unknown as ImageData
  const drawImage = vi.fn()
  const getImageData = vi.fn(() => pixels)
  const canvas = vi.fn()
  vi.stubGlobal('createImageBitmap', decode)
  vi.stubGlobal('OffscreenCanvas', class {
    constructor(width: number, height: number) { canvas(width, height) }
    getContext() { return { drawImage, getImageData } }
  })
  try {
    const file = new Blob()
    const tensor = await photoTensor(file, region)
    expect(decode).toHaveBeenCalledWith(file, { imageOrientation: 'from-image', colorSpaceConversion: 'none' })
    expect(canvas).toHaveBeenCalledWith(315, 270)
    expect(drawImage).toHaveBeenCalledWith(bitmap, -79, -120)
    expect(getImageData).toHaveBeenCalledWith(0, 0, 315, 270)
    const expected = preprocess(pixels)
    expect(tensor.every((v, i) => v === expected[i])).toBe(true)
    await expect(photoTensor(file, { ...region, x: -1 })).rejects.toThrow()
    expect(bitmap.close).toHaveBeenCalledTimes(2)
    expect(canvas).toHaveBeenCalledOnce()
  } finally {
    vi.unstubAllGlobals()
  }
})
