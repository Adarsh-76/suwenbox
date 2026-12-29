import assert from 'node:assert/strict'
import { test } from 'node:test'
import { analyzeResources, createNetworkGraph, createPrivacyRecommendations, registrableDomain } from './scanner.ts'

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
  assert.equal(report.domains[0].registrableDomain, 'example.co.uk')
  assert.equal(report.domains[1].typeCounts.script, 1)
  assert.deepEqual(Object.keys(report).includes('secret'), false)
  assert.equal(JSON.stringify(report).includes('secret=value'), false)
})

test('registrable domains respect public suffixes and private suffixes', () => {
  assert.equal(registrableDomain('images.shop.example.co.uk'), 'example.co.uk')
  assert.equal(registrableDomain('one.github.io'), 'one.github.io')
  assert.equal(registrableDomain('two.github.io'), 'two.github.io')
})

test('bundled EasyPrivacy rules match label boundaries without false positive suffixes', () => {
  const report = analyzeResources('https://publisher.example', [
    { url: 'https://sub.00px.net/p.gif', type: 'img', pixel: true },
    { url: 'https://not00px.net/script.js', type: 'script' },
    { url: 'https://00px.net.attacker.example/pixel', type: 'img' },
  ])
  const match = report.domains.find(({ domain }) => domain === 'sub.00px.net')
  assert.equal(match?.kind, 'known-tracker')
  assert.equal(match?.category, 'tracking')
  assert.equal(match?.potentialPixelCount, 1)
  assert.ok(report.domains.filter(({ kind }) => kind === 'other-third-party').length >= 2)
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

test('network graph only connects the scanned site to domains actually present in scan data', () => {
  const report = analyzeResources('https://www.example.co.uk', [
    { url: 'https://cdn.example.co.uk/app.js', type: 'script' },
    { url: 'https://outside.test/image.png', type: 'img' },
  ])
  const graph = createNetworkGraph(report)
  assert.equal(graph.nodes[0].id, 'www.example.co.uk')
  assert.deepEqual(graph.links.map(({ source, target }) => [source, target]), [
    ['www.example.co.uk', 'cdn.example.co.uk'],
    ['www.example.co.uk', 'outside.test'],
  ])
  assert.ok(graph.links.every(({ source, target }) => source === report.domain && graph.nodes.some(({ id }) => id === target)))
  assert.equal(createNetworkGraph(report, 'missing').links.length, 0)
})

test('external font resources are categorized and recommendations reflect observed scan results', () => {
  const report = analyzeResources('https://publisher.example', [
    { url: 'https://fonts.googleapis.com/css?family=Example', type: 'link' },
    { url: 'https://ads.doubleclick.net/pixel', type: 'img', pixel: true },
  ])
  assert.equal(report.domains.find(({ domain }) => domain === 'fonts.googleapis.com')?.category, 'font')
  const recommendations = createPrivacyRecommendations(report)
  assert.ok(recommendations.some((text) => text.includes('1 matched tracker host')))
  assert.ok(recommendations.some((text) => text.includes('potential pixels')))
})
