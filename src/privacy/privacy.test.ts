import assert from 'node:assert/strict'
import { test } from 'node:test'
import { detectEmbeddedMetadata } from './imageTools.ts'
import { analyzePassword, detectBrowser, stripTrackingParams } from './scanner.ts'

test('browser detection prioritizes Edge over Chromium tokens', () => {
  const userAgent = 'Mozilla/5.0 Chrome/124.0.0.0 Safari/537.36 Edg/124.0.2478.67'
  assert.equal(detectBrowser(userAgent), 'Microsoft Edge 124.0.2478.67')
})

test('unknown user-agent remains explicitly unknown', () => {
  assert.match(detectBrowser('PrivateBrowser/1'), /not identifiable/)
})

test('tracking URL cleaner removes recognized keys and preserves other query data', () => {
  const result = stripTrackingParams('https://example.test/page?utm_source=news&keep=yes&fbclid=abc#section')
  assert.equal(result.url, 'https://example.test/page?keep=yes#section')
  assert.deepEqual(result.removed, ['utm_source', 'fbclid'])
})

test('tracking URL cleaner rejects unsupported schemes and malformed URLs', () => {
  assert.equal(stripTrackingParams('javascript:alert(1)').error, 'Only http:// and https:// links are supported.')
  assert.match(stripTrackingParams('not a url').error ?? '', /complete URL/)
  assert.match(stripTrackingParams('https://person:secret@example.test/').error ?? '', /embedded username or password/)
})

test('password analysis distinguishes empty, weak, and longer varied input', () => {
  assert.equal(analyzePassword('').score, 0)
  assert.equal(analyzePassword('1234').label, 'Very weak')
  assert.ok(analyzePassword('a-l0ng-R@ndom-phrase!').score > analyzePassword('1234').score)
})

test('image metadata detector identifies common JPEG and PNG markers', () => {
  const jpeg = new TextEncoder().encode('jpeg Exif\u0000\u0000 data')
  const png = new TextEncoder().encode('png eXIf data iTXt text')
  assert.deepEqual(detectEmbeddedMetadata('image/jpeg', jpeg.buffer), ['EXIF'])
  assert.deepEqual(detectEmbeddedMetadata('image/png', png.buffer), ['EXIF', 'PNG text'])
})
