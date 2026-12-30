import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compareVersions, evaluateUpdate, fetchUpdateMetadata, parseVersionMetadata } from './update.ts'

const validMetadata = {
  version: '1.2.0',
  releaseDate: '2026-12-30',
  changelog: ['Added extension update checks.'],
  downloadUrl: 'https://suwenbox.netlify.app/downloads/suwenbox-privacy-shield.zip',
  sha256: 'a'.repeat(64),
  releases: [{ version: '1.2.0', releaseDate: '2026-12-30', changelog: ['Added extension update checks.'] }],
  generatedAt: '2026-12-30T00:00:00.000Z',
}

test('semantic version comparison handles patch, minor, major, and prerelease precedence', () => {
  assert.equal(compareVersions('1.2.0', '1.1.9'), 1)
  assert.equal(compareVersions('2.0.0', '1.99.99'), 1)
  assert.equal(compareVersions('1.2.0-rc.2', '1.2.0-rc.10'), -1)
  assert.equal(compareVersions('1.2.0', '1.2.0-rc.1'), 1)
  assert.equal(compareVersions('1.2.0+build.1', '1.2.0+build.2'), 0)
  assert.equal(compareVersions('999999999999999999999.0.0', '999999999999999999998.0.0'), 1)
  assert.throws(() => compareVersions('v1.2', '1.2.0'), /semantic versions/)
})

test('metadata validation rejects invalid version, date, checksum, URL, and changelog shapes', () => {
  assert.ok(parseVersionMetadata(validMetadata))
  for (const invalid of [
    { ...validMetadata, version: '1.02.0' },
    { ...validMetadata, releaseDate: '2026-02-31' },
    { ...validMetadata, generatedAt: 'not-a-date' },
    { ...validMetadata, sha256: 'not-a-checksum' },
    { ...validMetadata, downloadUrl: 'https://example.com/extension.zip' },
    { ...validMetadata, changelog: 'not an array' },
    { ...validMetadata, releases: [{ version: '1.0', releaseDate: '2026-01-01', changelog: [] }] },
    { ...validMetadata, releases: [{ version: '1.2.0', releaseDate: '2026-01-01', changelog: [] }] },
    { ...validMetadata, releases: [{ version: '1.1.0', releaseDate: '2026-01-01', changelog: ['Missing latest.'] }] },
  ]) assert.equal(parseVersionMetadata(invalid), null)
})

test('update evaluation distinguishes available, current, invalid metadata, and offline states', () => {
  assert.equal(evaluateUpdate('1.1.0', validMetadata).status, 'available')
  assert.equal(evaluateUpdate('1.2.0', validMetadata).status, 'current')
  assert.equal(evaluateUpdate('1.3.0', validMetadata).status, 'current')
  assert.equal(evaluateUpdate('1.1.0', { ...validMetadata, sha256: 'bad' }).status, 'invalid')
  assert.equal(evaluateUpdate('1.1.0', null, false).status, 'offline')
})

test('update metadata fetch handles network failure, server errors, malformed JSON, and valid responses', async () => {
  assert.equal((await fetchUpdateMetadata('1.1.0', async () => { throw new Error('offline') })).status, 'offline')
  assert.equal((await fetchUpdateMetadata('1.1.0', async () => ({ ok: false, json: async () => validMetadata }))).status, 'offline')
  const malformed = await fetchUpdateMetadata('1.1.0', async () => ({ ok: true, json: async () => { throw new Error('invalid JSON') } }))
  assert.equal(malformed.status, 'invalid')
  assert.equal((await fetchUpdateMetadata('1.1.0', async () => ({ ok: true, json: async () => validMetadata }))).status, 'available')
})
