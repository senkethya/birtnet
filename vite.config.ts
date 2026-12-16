import { offlinePlugin } from './scripts/data/offline.ts'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { directoryPlugin } from './scripts/data/directory.ts'

const headers = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}

export default defineConfig({
  plugins: [react(), directoryPlugin(), offlinePlugin()],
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
