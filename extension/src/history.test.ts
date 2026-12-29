import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pruneReports, retainReports } from './history.ts'
import type { PageReport } from './scanner.ts'

const now = Date.parse('2026-12-29T00:00:00.000Z')

function report(day: number): PageReport {
  const scannedAt = new Date(now - day * 24 * 60 * 60 * 1000).toISOString()
  return { domain: 'example.com', registrableDomain: 'example.com', scannedAt, totalResources: day, domains: [] }
}

test('history retention expires old reports, enforces the cap, and excludes malformed records', () => {
  const reports = [report(0), report(8), report(31), { domain: 'bad' }, ...Array.from({ length: 55 }, (_, index) => report(index))]
  assert.deepEqual(pruneReports(reports, 7, now).map((item) => item.totalResources), [0, 0, 1, 2, 3, 4, 5, 6, 7])
  assert.equal(pruneReports(Array.from({ length: 60 }, (_, index) => report(index)), 90, now).length, 50)
})

test('history retention stores only minimized reports and prepends the newest result', () => {
  const newest = report(0)
  const saved = retainReports([report(1), report(60)], newest, 30, now)
  assert.equal(saved[0], newest)
  assert.equal(saved.length, 2)
  assert.ok(saved.every((item) => !('url' in item) && !('pageText' in item)))
})
