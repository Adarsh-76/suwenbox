import assert from 'node:assert/strict'
import { test } from 'node:test'
import { analyzeResources } from './scanner.ts'

test('groups actual resources by host and does not call every external host a tracker', () => {
  const report = analyzeResources('https://shop.example.co.uk/product', [
    { url: 'https://shop.example.co.uk/app.js', type: 'script' },
    { url: 'https://metrics.google-analytics.com/collect?secret=value', type: 'script' },
    { url: 'https://static.cdn.test/image.png', type: 'img' },
    { url: 'data:image/png;base64,hidden', type: 'img' },
    { url: 'javascript:alert(1)', type: 'script' },
  ], '2026-01-01T00:00:00.000Z')

  assert.equal(report.domain, 'shop.example.co.uk')
  assert.equal(report.totalResources, 3)
  assert.deepEqual(report.domains.map(({ domain, kind }) => [domain, kind]), [
    ['shop.example.co.uk', 'first-party'],
    ['metrics.google-analytics.com', 'known-tracker'],
    ['static.cdn.test', 'other-third-party'],
  ])
  assert.equal(report.domains[1].category, 'analytics')
})

test('tracker matching respects hostname boundaries and ignores URL paths', () => {
  const report = analyzeResources('https://example.com', [
    { url: 'https://notgoogle-analytics.com/script.js', type: 'script' },
    { url: 'https://doubleclick.net.evil.test/pixel', type: 'img' },
    { url: 'https://ads.doubleclick.net/pixel', type: 'img' },
  ])

  assert.deepEqual(report.domains.map(({ kind }) => kind), ['known-tracker', 'other-third-party', 'other-third-party'])
  assert.equal(report.domains[0].domain, 'ads.doubleclick.net')
})

test('empty and restricted-page observations produce a safe empty report', () => {
  const report = analyzeResources('https://example.test', [])
  assert.equal(report.totalResources, 0)
  assert.deepEqual(report.domains, [])
})
