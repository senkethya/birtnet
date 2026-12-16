import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { App } from '../src/app/App'

test('Identify starts unloaded with local file selection and directory navigation', () => {
  const html = renderToStaticMarkup(<App />)
  expect(html).toContain('BirdNet')
  expect(html).toContain('href="#directory">Directory')
  expect(html).toContain('Checking installation')
  expect(html).not.toContain('Load model')
  expect(html).toContain('type="file"')
  expect(html).toContain('disabled="">Identify')
  expect(html).not.toContain('.onnx')
})
