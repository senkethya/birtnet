import { promptLab } from './scripts/data/promptLab.ts'
import { readFile } from 'node:fs/promises'
import { offlinePlugin } from './scripts/data/offline.ts'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { directoryPlugin } from './scripts/data/directory.ts'

const headers = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}

export default defineConfig({
  plugins: [react(), directoryPlugin(), offlinePlugin(), {
    name: 'birdnet-local-research',
    apply: 'serve',
    configureServer(server) {
      promptLab(server)
      server.middlewares.use('/_research', async (request, response) => {
        const file = request.url?.slice(1) ?? ''
        const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.socket.remoteAddress ?? '')
        if (!local || !/^(vectors\.json|kingfishers\.json|stage\.json|[a-f0-9]{64}\.webp)$/.test(file)) {
          response.writeHead(404).end()
          return
        }
        try {
          const data = await readFile(file === 'stage.json'
            ? 'tools/ai/outputs/ai-a06-2a/private/stage.json'
            : file === 'kingfishers.json'
            ? 'tools/ai/outputs/ai-a06-1/run-1/private/kingfishers.json'
            : 'tools/ai/outputs/ai-a03-3/private/' + file)
          response.setHeader('Cache-Control', 'no-store')
          response.setHeader('Content-Type', file.endsWith('.json') ? 'application/json' : 'image/webp')
          response.end(data)
        } catch {
          response.writeHead(404).end()
        }
      })
    },
  }],
  optimizeDeps: { include: ['onnxruntime-web/webgpu'] },
  worker: { format: 'es' },
  server: {
    headers,
    fs: {
      // An explicit list replaces Vite's defaults. Retain its secret-file exclusions.
      deny: ['.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml',
        '**/.git/**', '**/private/**'],
    },
  },
  preview: { headers },
})
