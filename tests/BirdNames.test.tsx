import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { BirdNames } from '../src/shared/BirdNames'

const bird = { englishName: 'Common Kingfisher', scientificName: 'Alcedo atthis', khmerName: 'ចចាតក្រឹម' }

test.each(['en', 'km'])('bird name order is independent of %s interface', language => {
  const html = renderToStaticMarkup(<div lang={language}><BirdNames bird={bird} /></div>)
  expect(html).toContain('<strong lang="en">Common Kingfisher</strong><span lang="km">ចចាតក្រឹម</span>')
  expect(html).toContain('<em lang="la">Alcedo atthis</em>')
})

test('unavailable Khmer omits the entire line', () => {
  const html = renderToStaticMarkup(<BirdNames bird={{ ...bird, khmerName: undefined }} />)
  expect(html).not.toContain('<span')
  expect(html).toContain('Common Kingfisher')
  expect(html).toContain('Alcedo atthis')
})
