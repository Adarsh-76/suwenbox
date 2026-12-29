import assert from 'node:assert/strict'
import { test } from 'node:test'
import { detectEmbeddedMetadata } from './imageTools.ts'
import { analyzePassword, detectBrowser, runPrivacyScan, stripTrackingParams } from './scanner.ts'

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

test('privacy scan reports browser-exposed signals and never prompts for sensitive access', async () => {
  const storage = new Map<string, string>()
  const queriedPermissions: string[] = []
  const globals = {
    navigator: {
      userAgent: 'Mozilla/5.0 Chrome/124.0.0.0 Safari/537.36',
      platform: 'Linux x86_64',
      language: 'en-US',
      languages: ['en-US', 'fr'],
      hardwareConcurrency: 8,
      deviceMemory: 8,
      cookieEnabled: true,
      doNotTrack: '1',
      globalPrivacyControl: true,
      maxTouchPoints: 2,
      permissions: {
        query: async ({ name }: { name: string }) => {
          queriedPermissions.push(name)
          if (name === 'camera') throw new Error('Permission query blocked')
          return { state: 'prompt' }
        },
      },
    },
    window: {
      isSecureContext: true,
      devicePixelRatio: 2,
      localStorage: {
        setItem: (key: string, value: string) => storage.set(`local-${key}`, value),
        removeItem: (key: string) => storage.delete(`local-${key}`),
      },
      sessionStorage: {
        setItem: (key: string, value: string) => storage.set(`session-${key}`, value),
        removeItem: (key: string) => storage.delete(`session-${key}`),
      },
      matchMedia: (query: string) => ({ matches: query.includes('reduced-motion') }),
    },
    screen: { width: 1920, height: 1080, availWidth: 1900, availHeight: 1040, colorDepth: 24 },
    location: { protocol: 'https:' },
    document: { referrer: 'https://referrer.example/private/path?token=not-shown' },
    indexedDB: {},
    caches: {},
  }
  const originals = new Map<string, PropertyDescriptor | undefined>()
  for (const [key, value] of Object.entries(globals)) {
    originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { configurable: true, value })
  }

  try {
    const scan = await runPrivacyScan()
    const checks = new Map(scan.checks.map((item) => [item.id, item]))
    assert.match(scan.scanId, /^[0-9a-f-]{36}$/i)
    assert.ok(Date.parse(scan.startedAt) <= Date.parse(scan.completedAt))
    assert.ok(Number.isFinite(scan.durationMs) && scan.durationMs >= 0)
    assert.equal(scan.checks.length, 30)
    assert.equal(checks.get('user-agent')?.value, globals.navigator.userAgent)
    assert.equal(checks.get('available-screen')?.value, '1900 × 1040')
    assert.equal(checks.get('pixel-ratio')?.value, '2')
    assert.equal(checks.get('languages')?.value, 'en-US, fr')
    assert.equal(checks.get('indexeddb')?.status, 'detected')
    assert.equal(checks.get('cache-storage')?.status, 'detected')
    assert.equal(checks.get('permission-camera')?.status, 'restricted')
    assert.equal(checks.get('referrer')?.value, 'https://referrer.example')
    assert.ok(!JSON.stringify(checks.get('referrer')).includes('private'))
    assert.deepEqual(queriedPermissions, ['geolocation', 'camera', 'microphone', 'notifications'])
    assert.equal(storage.size, 0)
  } finally {
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
  }
})
