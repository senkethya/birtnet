import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './app/shell.css'

const root = document.getElementById('root')
if (!root) {
  throw new Error('BirdNet requires a #root element in index.html.')
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
