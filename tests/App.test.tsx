import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { App } from '../src/app/App'

test('BirdNet shows only the two unavailable Beta features', function renderShell() {
  const html = renderToStaticMarkup(<App />)

  expect(html).toContain('<h1>BirdNet</h1>')
  expect(html).toContain('<nav aria-label="Features">')
  expect(html.match(/<button/g)).toHaveLength(2)
  for (const feature of ['Directory', 'Identify']) {
    expect(html).toContain(`disabled="">${feature}<span>Not available yet</span>`)
  }
})
