import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { readTheme } from './infrastructure/theme'
import './app/foundation.css'
import './app/shell.css'

const root = document.getElementById('root')
if (!root) {
  throw new Error('BirdNet requires a #root element in index.html.')
}

const theme = readTheme()
document.documentElement.dataset.theme = theme

createRoot(root).render(
  <StrictMode>
    <App initialTheme={theme} />
  </StrictMode>,
)
