import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { App } from '../src/app/App'

test('Identify starts unloaded with local file selection and the directory unavailable', () => {
  const html = renderToStaticMarkup(<App />)
  expect(html).toContain('BirdNet')
  expect(html).toContain('aria-disabled="true">Directory')
  expect(html).toContain('Model not loaded')
  expect(html).toContain('Load model')
  expect(html).toContain('type="file"')
  expect(html).toContain('disabled="">Identify')
  expect(html).not.toContain('.onnx')
})
