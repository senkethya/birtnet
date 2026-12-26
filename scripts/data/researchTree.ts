import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import type { ViteDevServer } from 'vite'

// Only explicitly pinned tree and baseline assets. Never expose the private snapshot directory.
const root = 'tools/ai/outputs/r12/private/hub/datasets--imageomics--TreeOfLife-200M/snapshots/' +
  '5f2dc493b3dc0e544438a04038ab15faa646b749/embeddings/txt_emb_species.'
const pins = {
  'official.f32': 'e13c3e2cc55a0a2624d0293c05083c104a5a64e94c24959558da8d719e406ca7',
  'official.json': 'e152fa32768a1128f41120b6358215667b9b97c8c4aad08814dfd92b8c9d39b1',

  'native.json': '734935e6db9829defc93bcd5d650ffbf2a00080fb4f284e9886348954d966a52',
  'baseline.json': 'b112d57ed8799a553b92bc2760e4ab158bdc7df9cef77a3e372475c6920cf303',
  'baseline.f32': 'df4e169ce6b2a8cd5dbda7768e53ea7a3014a3b64baa91c5cdd6120412443d89',
  json: '4648928b006f85d83d28e5a27074ca9363465d82e778d708b369c5eaf54b8ef5',
  npy: 'c72442de7b0cb7fcb55ab7ca08099d0f42fbd6769efe16ca64c1daa7a8b87db2',
}

export function researchTree(server: ViteDevServer) {
  const verified = new Map<string, number>()
  server.middlewares.use('/_research/tree', async (req, res) => {
    const ext = req.url?.slice(1)
    if (req.method !== 'GET' || (ext !== 'official.json' && ext !== 'official.f32' && ext !== 'native.json' && ext !== 'json' && ext !== 'npy' && ext !== 'baseline.json' && ext !== 'baseline.f32') ||
        !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')) {
      res.writeHead(404).end()
      return
    }
    try {
      const file = ext === 'native.json' ? 'tools/ai/outputs/r16.4/native.json' :
        ext.startsWith('official.') ? 'tools/ai/outputs/r12/' + ext :
        ext.startsWith('baseline.') ? 'tools/ai/outputs/r15.5/' + ext : root + ext
      const info = await stat(file)
      if (verified.get(ext) !== info.ctimeMs) {
        const hash = createHash('sha256')
        for await (const chunk of createReadStream(file)) hash.update(chunk)
        if (hash.digest('hex') !== pins[ext]) throw Error('Invalid R12 asset')
        verified.set(ext, info.ctimeMs)
      }
      // Strip the verified NPY 1.0 header. Matrix is little-endian [768,867455].
      const start = ext === 'npy' ? 128 : 0
      res.writeHead(200, { 'Content-Length': info.size - start, 'Cache-Control': 'no-store',
        'Content-Type': ext.endsWith('json') ? 'application/json' : 'application/octet-stream' })
      const stream = createReadStream(file, { start })
      res.on('close', () => stream.destroy())
      stream.on('error', () => res.destroy()).pipe(res)
    } catch { res.writeHead(503).end() }
  })
}
