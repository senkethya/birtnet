import { copyFile, mkdir } from 'node:fs/promises'

const outputs = 'tools/ai/outputs'
const embeddings = outputs + '/bioclip2-0.2.2'
const files = {
  'birds.json': 'data/master/birds.json',
  'dataset.json': 'data/master/manifest.json',
  'embeddings.json': embeddings + '/manifest.json',
  'text.f32': embeddings + '/text.f32',
  'official.json': outputs + '/r15.5/baseline.json',
  'official.f32': outputs + '/r15.5/baseline.f32',
  'encoder.onnx': outputs + '/beta-01e-int8/bioclip2-image-int8.onnx',
}

// Only these local files may enter the web build. The worker verifies them before use.
await mkdir('public/local-ai', { recursive: true })
for (const [name, source] of Object.entries(files)) {
  await copyFile(source, 'public/local-ai/' + name)
}
