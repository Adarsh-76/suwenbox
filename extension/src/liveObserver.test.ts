import assert from 'node:assert/strict'
import { test } from 'node:test'
import { drainPageObserver, pausePageObserver, resumePageObserver, startPageObserver, stopPageObserver } from './liveObserver.ts'

interface FixtureEntry {
  name: string
  initiatorType: string
  startTime: number
}

test('page observer separates existing baseline entries from live hostname-only events', () => {
  const originals = new Map<string, PropertyDescriptor | undefined>()
  const observers: MockObserver[] = []
  const baseline: FixtureEntry[] = [{
    name: 'https://cdn.example.test/app.js?private=secret',
    initiatorType: 'script',
    startTime: 5,
  }]
  const fakePerformance = {
    timeOrigin: 100_000,
    getEntriesByType: () => baseline,
  }
  class MockObserver {
    disconnected = false
    records: FixtureEntry[] = []
    callback: (list: { getEntries(): FixtureEntry[] }) => void

    constructor(callback: (list: { getEntries(): FixtureEntry[] }) => void) {
      this.callback = callback
      observers.push(this)
    }

    observe() {}
    disconnect() { this.disconnected = true }
    takeRecords() {
      const result = this.records
      this.records = []
      return result
    }
    emit(entry: FixtureEntry) { this.callback({ getEntries: () => [entry] }) }
  }
  const globals: Record<string, unknown> = {
    performance: fakePerformance,
    location: { href: 'https://publisher.example.test/page' },
    PerformanceObserver: MockObserver,
  }
  for (const [key, value] of Object.entries(globals)) {
    originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { configurable: true, value })
  }

  try {
    const initialized = startPageObserver()
    assert.equal(initialized.supported, true)
    assert.equal(initialized.baseline.length, 1)
    assert.equal('url' in initialized.baseline[0], false)
    assert.equal(JSON.stringify(initialized).includes('private=secret'), false)

    const live: FixtureEntry = {
      name: 'https://metrics.example.test/collect?email=private@example.test',
      initiatorType: 'xmlhttprequest',
      startTime: 25,
    }
    observers[0].emit(live)
    const batch = drainPageObserver()
    assert.deepEqual(batch.map(({ host, type }) => ({ host, type })), [
      { host: 'metrics.example.test', type: 'xmlhttprequest' },
    ])
    assert.equal(JSON.stringify(batch).includes('private@example.test'), false)

    const paused = pausePageObserver()
    assert.equal(paused.pending.length, 0)
    assert.equal(observers[0].disconnected, true)
    assert.ok(resumePageObserver())
    assert.equal(observers.length, 2)
    stopPageObserver()
    assert.equal(observers[1].disconnected, true)
    assert.deepEqual(drainPageObserver(), [])
  } finally {
    stopPageObserver()
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
  }
})

test('pause flushes genuine pending timing records before disconnecting observation', () => {
  const originals = new Map<string, PropertyDescriptor | undefined>()
  let observerCallback: ((list: { getEntries(): FixtureEntry[] }) => void) | undefined
  let queued: FixtureEntry[] = []
  class MockObserver {
    constructor(callback: (list: { getEntries(): FixtureEntry[] }) => void) { observerCallback = callback }
    observe() {}
    disconnect() {}
    takeRecords() { const pending = queued; queued = []; return pending }
  }
  const globals: Record<string, unknown> = {
    performance: { timeOrigin: 200_000, getEntriesByType: () => [] },
    location: { href: 'https://publisher.example.test/' },
    PerformanceObserver: MockObserver,
  }
  for (const [key, value] of Object.entries(globals)) {
    originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { configurable: true, value })
  }
  try {
    startPageObserver()
    queued = [{ name: 'https://cdn.example.test/later.js?private=x', initiatorType: 'script', startTime: 8 }]
    const paused = pausePageObserver()
    assert.equal(paused.pending[0].host, 'cdn.example.test')
    assert.equal(JSON.stringify(paused).includes('?private=x'), false)
    assert.equal(typeof observerCallback, 'function')
  } finally {
    stopPageObserver()
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
  }
})
