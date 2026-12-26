import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import { App } from '../src/app/App'

test.each(['/about', '/about/'])('direct access to %s shows the public About page', pathname => {
  vi.stubGlobal('window', { location: { pathname, hash: '', href: pathname } })
  try {
    const html = renderToStaticMarkup(<App />)
    expect(html).toContain('href="/about" aria-current="page">About Us')
    expect(html).toContain('href="/#directory"')
    expect(html).toContain('About BirdNet</h1>')
    expect(html).toContain('Loading catalogue counts.')
    expect(html).toContain('Kethya')
    expect(html).toContain('Founder photo unavailable.')
  } finally {
    vi.unstubAllGlobals()
  }
})

test('Identify starts unloaded with local file selection and directory navigation', () => {
  const html = renderToStaticMarkup(<App />)
  expect(html).toContain('BirdNet')
  expect(html).toContain('href="#directory">Directory')
  expect(html).toContain('href="/about">About Us')
  expect(html).toMatch(/<footer[^>]*>.*href="\/about">About Us.*<\/footer>/)
  expect(html).toContain('Checking installation')
  expect(html).not.toContain('Load model')
  expect(html).toContain('type="file"')
  expect(html).toContain('disabled="">Identify')
  expect(html).not.toContain('.onnx')
})
