import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

const inputs = ['birds.json', 'dataset.json', 'embeddings.json', 'text.f32', 'official.json', 'official.f32', 'encoder.onnx']

function digest(bytes: Buffer | string) {
  return createHash('sha256').update(bytes).digest('hex')
}

function describe(root: string, runtime: string[]) {
  const files = [...inputs.map(name => 'local-ai/' + name), ...runtime].map(path => {
    const data = readFileSync(join(root, path))
    return { path, bytes: data.length, sha256: digest(data) }
  })
  const manifest = JSON.parse(readFileSync(join(root, 'local-ai/embeddings.json'), 'utf8'))
  return JSON.stringify({
    protocol: 3, model: manifest.revision, embeddings: manifest.sha256,
    dataset: manifest.datasetVersion, master: manifest.masterSha256, files,
  })
}

export function offlinePlugin(): Plugin {
  return {
    name: 'birdnet-offline',
    configureServer(server) {
      let metadata: string | undefined
      server.middlewares.use('/ai-release.json', (_request, response) => {
        try {
          metadata ??= describe('public', [])
          response.setHeader('Content-Type', 'application/json')
          response.end(metadata)
        } catch {
          response.writeHead(404).end()
        }
      })
    },
    writeBundle(options) {
      const dir = options.dir!
      const assets = readdirSync(join(dir, 'assets')).sort().map(name => 'assets/' + name)
      const runtime = assets.filter(path => /^assets\/(identify\.worker-|ort-wasm-)/.test(path))
      const shell = ['index.html', 'directory/birds.json', ...assets.filter(path => !runtime.includes(path))]
      const version = digest(shell.map(file => digest(readFileSync(join(dir, file)))).join(''))
      const sw = readFileSync('scripts/data/offline-worker.js', 'utf8')
        .replace('__VERSION__', version).replace('/*FILES*/[]', JSON.stringify(shell))
      writeFileSync(join(dir, 'sw.js'), sw)
      if (inputs.every(name => existsSync(join(dir, 'local-ai', name)))) {
        if (runtime.length !== 3) throw new Error('Unexpected offline runtime bundle')
        writeFileSync(join(dir, 'ai-release.json'), describe(dir, runtime))
      }
    },
  }
}
