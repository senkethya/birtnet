import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig(
  globalIgnores(['dist/**', 'coverage/**', 'tools/ai/.venv/**', 'tools/ai/.cache/**']),
  js.configs.recommended,
  tseslint.configs.recommended,
)
