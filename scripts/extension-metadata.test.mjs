import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { createVersionMetadata, parseReleaseHistory } from './extension-metadata.mjs'

const manifest = { manifest_version: 3, version: '1.2.0' }
const changelog = `# Changelog

## 1.2.0 - 2026-12-30
- Added opt-in update management.
- Generated release metadata.

## 1.1.0 - 2026-12-29
- Added live monitoring.
`

test('release parser returns dated version sections and their notes in order', () => {
  assert.deepEqual(parseReleaseHistory(changelog), [
    { version: '1.2.0', releaseDate: '2026-12-30', changelog: ['Added opt-in update management.', 'Generated release metadata.'] },
    { version: '1.1.0', releaseDate: '2026-12-29', changelog: ['Added live monitoring.'] },
  ])
})

test('version metadata includes semantic version, dated notes, canonical ZIP URL, and SHA-256', () => {
  const archive = Buffer.from('test extension archive')
  const metadata = createVersionMetadata(manifest, changelog, archive, new Date('2026-12-30T00:00:00.000Z'))
  assert.equal(metadata.version, manifest.version)
  assert.equal(metadata.releaseDate, '2026-12-30')
  assert.deepEqual(metadata.changelog, ['Added opt-in update management.', 'Generated release metadata.'])
  assert.equal(metadata.downloadUrl, 'https://suwenbox.netlify.app/downloads/suwenbox-privacy-shield.zip')
  assert.equal(metadata.sha256, createHash('sha256').update(archive).digest('hex'))
  assert.equal(metadata.generatedAt, '2026-12-30T00:00:00.000Z')
})

test('metadata generation fails for invalid manifests, missing notes, or missing archive', () => {
  assert.throws(() => createVersionMetadata({ manifest_version: 2, version: '1.2.0' }, changelog, Buffer.from('zip')))
  assert.throws(() => createVersionMetadata({ manifest_version: 3, version: '1.02.0' }, changelog, Buffer.from('zip')))
  assert.throws(() => createVersionMetadata(manifest, '## 1.1.0 - 2026-12-29\n- Old release', Buffer.from('zip')), /must contain/)
  assert.throws(() => createVersionMetadata(manifest, changelog, Buffer.alloc(0)), /archive is required/)
})
