import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  activeElapsedMs,
  compareScans,
  createLiveSession,
  isAuthorizedLiveOrigin,
  remainingMs,
  sanitizeLiveEvents,
  transitionLiveSession,
} from './liveScan.ts'

test('live sessions require a supported duration and an HTTP(S) selected tab', () => {
  assert.throws(() => createLiveSession(1, 'chrome://settings', 30), /HTTP and HTTPS/)
  assert.throws(() => createLiveSession(1, 'https://example.com', 45), /supported/)
  assert.equal(createLiveSession(9, 'https://example.com/private?token=secret', 30, 1000).origin, 'https://example.com')
  assert.equal(createLiveSession(0, 'http://localhost:4178/path', 60, 1000).origin, 'http://localhost:4178')
  assert.equal(isAuthorizedLiveOrigin('https://example.com', 'https://example.com/next'), true)
  assert.equal(isAuthorizedLiveOrigin('https://example.com', 'https://other.example/path'), false)
  assert.equal(isAuthorizedLiveOrigin('https://example.com', 'chrome://settings'), false)
})

test('active-time accounting pauses, resumes, and expires on the selected observation duration', () => {
  const start = createLiveSession(1, 'https://example.com', 30, 1000)
  assert.equal(activeElapsedMs(start, 6000), 5000)
  const paused = transitionLiveSession(start, 'pause', 6000)
  assert.equal(activeElapsedMs(paused, 20000), 5000)
  assert.equal(remainingMs(paused, 20000), 25000)
  const resumed = transitionLiveSession(paused, 'resume', 20000)
  assert.equal(activeElapsedMs(resumed, 25000), 10000)
  assert.equal(transitionLiveSession(resumed, 'stop', 31000).status, 'completed')
  assert.equal(transitionLiveSession(start, 'cancel', 3000).status, 'cancelled')
})

test('live event sanitization accepts hostname-only events, deduplicates timing IDs, and rejects sensitive or invalid data', () => {
  const ids = new Set<string>()
  const events = sanitizeLiveEvents([
    { host: 'PIXEL.EXAMPLE.NET', type: 'img', time: 1000, url: 'https://pixel.example.net/p.gif?email=private@example.com' },
    { host: 'pixel.example.net', type: 'img', time: 1000 },
    { host: 'attacker.example/path', type: 'img', time: 2000 },
    { host: 'example.net', type: 'script', time: -1 },
    { host: 'cdn.example.net', type: 'script', time: 3000 },
  ], 'live', ids)
  assert.equal(events.length, 2)
  assert.deepEqual(events.map(({ host }) => host), ['pixel.example.net', 'cdn.example.net'])
  assert.ok(events.every((event) => !('url' in event) && !JSON.stringify(event).includes('private@example.com')))
})

test('scan comparison reports observed host changes without claiming a cause', () => {
  const result = compareScans(
    { totalResources: 5, domains: [{ domain: 'ads.example', kind: 'known-tracker' }, { domain: 'cdn.example', kind: 'other-third-party' }] },
    { totalResources: 4, domains: [{ domain: 'cdn.example', kind: 'other-third-party' }, { domain: 'metrics.example', kind: 'known-tracker' }] },
  )
  assert.deepEqual(result, {
    newDomains: ['metrics.example'],
    missingDomains: ['ads.example'],
    trackerDomainsAdded: ['metrics.example'],
    trackerDomainsRemoved: ['ads.example'],
    resourceCountDelta: -1,
  })
})
