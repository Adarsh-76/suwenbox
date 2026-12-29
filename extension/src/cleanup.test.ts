import assert from 'node:assert/strict'
import { test } from 'node:test'
import { selectedCleanupTypes, validateCleanupOrigin, type CleanupSelection } from './cleanup.ts'

test('cleanup only accepts the exact active HTTP origin with no credential-bearing URL', () => {
  assert.equal(validateCleanupOrigin('https://example.com', 'https://example.com/account?x=1'), 'https://example.com')
  assert.equal(validateCleanupOrigin('https://example.com', 'https://sub.example.com/'), undefined)
  assert.equal(validateCleanupOrigin('https://example.com', 'https://other.example/'), undefined)
  assert.equal(validateCleanupOrigin('https://example.com', 'chrome://settings/'), undefined)
  assert.equal(validateCleanupOrigin('https://example.com', 'https://user:secret@example.com/'), undefined)
  assert.equal(validateCleanupOrigin('https://example.com/path', 'https://example.com/'), undefined)
})

test('cleanup sends only explicitly selected origin data types and never browser-wide data types', () => {
  const none: CleanupSelection = {
    cache: false,
    cookies: false,
    localStorage: false,
    indexedDB: false,
    cacheStorage: false,
    serviceWorkers: false,
  }
  assert.deepEqual(selectedCleanupTypes(none), {})
  assert.deepEqual(selectedCleanupTypes({ ...none, cookies: true, localStorage: true }), {
    cookies: true,
    localStorage: true,
  })
  assert.ok(!('history' in selectedCleanupTypes({ ...none, cache: true })))
  assert.ok(!('passwords' in selectedCleanupTypes({ ...none, cache: true })))
})
