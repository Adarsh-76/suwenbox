import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateRawSync } from 'node:zlib'
import { test } from 'node:test'
import { parseVersionMetadata } from '../extension/src/update.ts'
import { buildExtension } from './build-extension.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const archivePath = join(root, 'public', 'downloads', 'suwenbox-privacy-shield.zip')

function extractEntries(archive) {
  let endOffset = -1
  for (let offset = archive.length - 22; offset >= Math.max(0, archive.length - 65557); offset -= 1) {
    if (archive.readUInt32LE(offset) === 0x06054b50) {
      endOffset = offset
      break
    }
  }
  assert.notEqual(endOffset, -1, 'ZIP end-of-directory record should exist')
  const entryCount = archive.readUInt16LE(endOffset + 10)
  let offset = archive.readUInt32LE(endOffset + 16)
  const entries = new Map()

  for (let index = 0; index < entryCount; index += 1) {
    assert.equal(archive.readUInt32LE(offset), 0x02014b50, 'central directory entry should be valid')
    const method = archive.readUInt16LE(offset + 10)
    const expectedCrc = archive.readUInt32LE(offset + 16)
    const compressedSize = archive.readUInt32LE(offset + 20)
    const uncompressedSize = archive.readUInt32LE(offset + 24)
    const fileNameLength = archive.readUInt16LE(offset + 28)
    const extraLength = archive.readUInt16LE(offset + 30)
    const commentLength = archive.readUInt16LE(offset + 32)
    const localOffset = archive.readUInt32LE(offset + 42)
    const name = archive.toString('utf8', offset + 46, offset + 46 + fileNameLength)
    const localNameLength = archive.readUInt16LE(localOffset + 26)
    const localExtraLength = archive.readUInt16LE(localOffset + 28)
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength
    const compressed = archive.subarray(dataOffset, dataOffset + compressedSize)
    const content = method === 8 ? inflateRawSync(compressed) : compressed
    assert.equal(content.length, uncompressedSize, `${name} should have its declared size`)
    assert.equal(crc32(content), expectedCrc, `${name} should pass its CRC check`)
    entries.set(name, content)
    offset += 46 + fileNameLength + extraLength + commentLength
  }
  return entries
}

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}

test('extension build produces a valid ZIP with root manifest and referenced assets', () => {
  return buildExtension().then(() => {
  const entries = extractEntries(readFileSync(archivePath))
  const manifest = JSON.parse(entries.get('manifest.json').toString())
  const popupSource = readFileSync(join(root, 'extension', 'src', 'popup.ts'), 'utf8')
  const backgroundSource = readFileSync(join(root, 'extension', 'src', 'updateBackground.ts'), 'utf8')
  assert.ok(entries.has('manifest.json'))
  assert.ok(entries.has('popup.html'))
  assert.ok(entries.has('dashboard.html'))
  assert.ok(entries.has('live.html'))
  assert.ok(entries.has('live.css'))
  assert.ok(entries.has('src/live.js'))
  assert.ok(entries.has('src/updateBackground.js'))
  assert.ok(entries.has('src/popup.js'))
  assert.ok(entries.has('src/dashboard.js'))
  assert.deepEqual(manifest.manifest_version, 3)
  assert.equal(manifest.version, '1.2.3')
  assert.ok(manifest.permissions.includes('declarativeNetRequest'))
  assert.ok(manifest.optional_permissions.includes('browsingData'))
  assert.ok(!manifest.optional_permissions.includes('declarativeNetRequest'))
  assert.equal(manifest.background.service_worker, 'src/updateBackground.js')
  assert.ok(manifest.permissions.includes('alarms'))
  assert.match(entries.get('popup.html').toString(), /src\/popup\.js/)
  assert.match(entries.get('dashboard.html').toString(), /src\/dashboard\.js/)
  assert.match(entries.get('popup.html').toString(), /permission-dialog-backdrop/)
  assert.match(entries.get('popup.html').toString(), /Global Tracker Protection/)
  assert.match(entries.get('popup.html').toString(), /pause-current-site/)
  assert.match(entries.get('popup.html').toString(), /Select all/)
  assert.match(entries.get('dashboard.html').toString(), /permission-dialog-backdrop/)
  assert.match(entries.get('popup.css').toString(), /prefers-reduced-motion/)
  assert.match(entries.get('popup.css').toString(), /protection-shield-pulse/)
  assert.doesNotMatch(entries.get('src/popup.js').toString(), /window\.confirm/)
  assert.doesNotMatch(entries.get('src/dashboard.js').toString(), /window\.confirm/)
  assert.match(entries.get('src/updateBackground.js').toString(), /REFRESH_PROTECTION/)
  assert.match(entries.get('src/updateBackground.js').toString(), /onStartup/)
  assert.match(entries.get('src/updateBackground.js').toString(), /protectionPermissionRevoked/)
  assert.match(popupSource, /type: 'ENABLE_GLOBAL_PROTECTION'/)
  assert.doesNotMatch(popupSource, /requestOptionalAccess\(\['declarativeNetRequest'\]/)
  assert.doesNotMatch(popupSource, /requestBrowserPermission\(\[\s*['"]declarativeNetRequest/)
  assert.match(backgroundSource, /getDynamicRules\(\(installed\)/)
  assert.match(backgroundSource, /protectionRulesMatch\(owned, desired\)/)
  assert.ok(entries.has('data/tracker-domains.json'))
  assert.ok(entries.has('data/licenses/GPL-3.0.txt'))
  assert.ok(entries.has('data/licenses/MPL-2.0.txt'))
  assert.ok(entries.has('data/licenses/TLDTS-MIT.txt'))
  assert.ok(entries.has('THIRD_PARTY_NOTICES.txt'))
  const metadata = JSON.parse(readFileSync(join(root, 'public', 'extension-version.json'), 'utf8'))
  assert.ok(parseVersionMetadata(metadata))
  assert.equal(metadata.version, manifest.version)
  assert.equal(metadata.sha256, createHash('sha256').update(readFileSync(archivePath)).digest('hex'))
  assert.equal(metadata.downloadUrl, 'https://suwenbox.netlify.app/downloads/suwenbox-privacy-shield.zip')
  const headers = readFileSync(join(root, 'public', '_headers'), 'utf8')
  assert.match(headers, /\/extension-version\.json\s+Cache-Control: no-cache, no-store, must-revalidate/)
  assert.doesNotMatch(entries.get('src/popup.js').toString(), /from ["']tldts["']/)
  })
})
