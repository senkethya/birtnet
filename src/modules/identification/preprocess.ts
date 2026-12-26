import { fullImage, validateCrop, type Crop } from './crop'

const size = 224
const mean = new Float32Array([0.48145466, 0.4578275, 0.40821073])
const std = new Float32Array([0.26862954, 0.26130258, 0.27577711])

// torchvision CenterCrop uses Python's round-to-even on the half pixel offset.
export function cropStart(length: number) {
  const half = (length - size) / 2
  return Math.floor(half) + (half % 2 === 1.5 ? 1 : 0)
}

function cubic(x: number) {
  if (x < 1) return ((1.5 * x - 2.5) * x) * x + 1
  return x < 2 ? ((-0.5 * x + 2.5) * x - 4) * x + 2 : 0
}

// Pillow bicubic widens its kernel when shrinking. Compute only the center crop.
function coefficients(input: number, output: number) {
  const scale = input / output
  const width = Math.max(1, scale)
  const offset = cropStart(output)
  return Array.from({ length: size }, function kernel(_, i) {
    const center = (offset + i + 0.5) * scale
    const start = Math.max(0, Math.floor(center - 2 * width + 0.5))
    const end = Math.min(input, Math.floor(center + 2 * width + 0.5))
    const weights = []
    let sum = 0
    for (let j = start; j < end; j++) {
      const value = cubic(Math.abs(j + 0.5 - center) / width)
      weights.push(value)
      sum += value
    }
    // Pillow uses 22 fractional bits for its 8-bit resampling path.
    return { start, weights: weights.map(w => Math.round(w / sum * 4194304)) }
  })
}

function sample(data: Uint8Array | Uint8ClampedArray, start: number, stride: number, weights: number[]) {
  let sum = 2097152
  for (let i = 0; i < weights.length; i++) sum += data[start + i * stride] * weights[i]
  return Math.max(0, Math.min(255, sum >> 22))
}

export function preprocess({ width, height, data }: ImageData) {
  const shortest = Math.min(width, height)
  const horizontal = coefficients(width, Math.floor(width * size / shortest))
  const vertical = coefficients(height, Math.floor(height * size / shortest))
  const temp = new Uint8Array(size * height * 3)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < size; x++) {
      const { start, weights } = horizontal[x]
      for (let c = 0; c < 3; c++) {
        temp[(y * size + x) * 3 + c] = sample(data, (y * width + start) * 4 + c, 4, weights)
      }
    }
  }
  const pixels = new Float32Array(3 * size * size)
  for (let y = 0; y < size; y++) {
    const { start, weights } = vertical[y]
    for (let x = 0; x < size; x++) {
      for (let c = 0; c < 3; c++) {
        const byte = sample(temp, (start * size + x) * 3 + c, size * 3, weights)
        const value = Math.fround(Math.fround(byte / 255) - mean[c])
        pixels[(c * size + y) * size + x] = value / std[c]
      }
    }
  }
  return pixels
}

// pybioclip uses torchvision tensor Resize((224,224), antialias=True).
// The triangle widens independently on each shrinking axis. Keep float intermediates.
function triangles(length: number) {
  const scale = length / size
  const radius = Math.max(1, scale)
  return Array.from({ length: size }, (_, i) => {
    const center = (i + 0.5) * scale
    const start = Math.max(0, Math.floor(center - radius + 0.5))
    const end = Math.min(length, Math.floor(center + radius + 0.5))
    const weights = []
    let sum = 0
    for (let j = start; j < end; j++) {
      const w = Math.max(0, 1 - Math.abs(j + 0.5 - center) / radius)
      sum += w
      weights.push(w)
    }
    return { start, weights: weights.map(w => w / sum) }
  })
}

export function officialPreprocess({ width, height, data }: ImageData) {
  const horizontal = triangles(width)
  const vertical = triangles(height)
  const plane = new Float32Array(size * height)
  const pixels = new Float32Array(3 * size * size)
  for (let c = 0; c < 3; c++) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < size; x++) {
        const { start, weights } = horizontal[x]
        let value = 0
        for (let j = 0; j < weights.length; j++) value += data[(y * width + start + j) * 4 + c] * weights[j]
        plane[y * size + x] = value / 255
      }
    }
    for (let y = 0; y < size; y++) {
      const { start, weights } = vertical[y]
      for (let x = 0; x < size; x++) {
        let value = 0
        for (let j = 0; j < weights.length; j++) value += plane[(start + j) * size + x] * weights[j]
        pixels[(c * size + y) * size + x] = (value - mean[c]) / std[c]
      }
    }
  }
  return pixels
}

export async function photoTensor(file: Blob, crop?: Crop, transform = preprocess) {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image', colorSpaceConversion: 'none' })
  try {
    if (image.width * image.height > 64000000) throw new Error('Image too large')
    const region = crop ?? fullImage(image)
    validateCrop(region, image)
    const { x, y, width, height } = region
    const context = new OffscreenCanvas(width, height).getContext('2d')
    if (!context) throw new Error('Cannot decode image')
    // Clip by translation only. The existing model transform performs the sole resize.
    context.drawImage(image, -x, -y)
    return transform(context.getImageData(0, 0, width, height))
  } finally {
    image.close()
  }
}
