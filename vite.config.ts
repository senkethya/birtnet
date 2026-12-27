import { editorialPlugin } from './scripts/data/editorial.ts'
import { p9Cache } from './scripts/data/p9.ts'
import { researchTree } from './scripts/data/researchTree.ts'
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
  plugins: [react(), editorialPlugin(), directoryPlugin(), offlinePlugin(), {
    name: 'birdnet-local-research',
    apply: 'serve',
    configureServer(server) {
      researchTree(server)
      p9Cache(server)
      promptLab(server)
      server.middlewares.use('/_research', async (request, response) => {
        const file = request.url?.slice(1) ?? ''
        const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.socket.remoteAddress ?? '')
        if (!local || !/^(vectors\.json|r11\.json|v08\.json|v071\.json|v07\.json|v063\.json|kingfishers\.json|stage\.json|comparison\.json|[a-f0-9]{64}\.webp)$/.test(file)) {
          response.writeHead(404).end()
          return
        }
        try {
          const data = await readFile(file === 'r11.json'
            ? 'tools/ai/outputs/r11/private/r11.json'
            : file === 'v08.json'
            ? 'tools/ai/outputs/v08/private/v08.json'
            : file === 'v071.json'
            ? 'tools/ai/outputs/v07/private/v071/extra.json'
            : file === 'v07.json'
            ? 'tools/ai/outputs/v07/private/v07.json'
            : file === 'v063.json'
            ? 'tools/ai/outputs/v06-3/private/run-1/v06.json'
            : file === 'comparison.json'
            ? 'tools/ai/outputs/comparison/private/prompts.json'
            : file === 'stage.json'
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
        '**/.git/**', '**/private/**', '**/species-knowledge/**', '**/*knowledge-review*/**', '**/*.zip'],
    },
  },
  preview: { headers },
})
