import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig(
  globalIgnores(['dist/**', 'coverage/**', 'tools/ai/.venv/**', 'tools/ai/.cache/**']),
  js.configs.recommended,
  {
    files: ['tools/ai/replay_r15_*.mjs', 'tools/ai/outputs/r14/private/*.mjs', 'tools/ai/outputs/r17.5/*.mjs'],
    languageOptions: { globals: { console: 'readonly', Buffer: 'readonly' } },
  },
  {
    files: ['tools/ai/outputs/r17.5/score.mjs'],
    languageOptions: { globals: {
      window: 'readonly', fetch: 'readonly', TextDecoder: 'readonly',
      Blob: 'readonly', atob: 'readonly', btoa: 'readonly',
    } },
  },
  tseslint.configs.recommended,
)
