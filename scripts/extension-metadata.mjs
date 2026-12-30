import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const semanticVersion = '(?:0|[1-9]\\d*)\\.(?:0|[1-9]\\d*)\\.(?:0|[1-9]\\d*)(?:-(?:0|[1-9]\\d*|\\d*[A-Za-z-][0-9A-Za-z-]*)(?:\\.(?:0|[1-9]\\d*|\\d*[A-Za-z-][0-9A-Za-z-]*))*)?(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?'
const releaseHeading = new RegExp(`^##\\s+(${semanticVersion})\\s+-\\s+(\\d{4}-\\d{2}-\\d{2})\\s*$`, 'gim')
const semanticVersionPattern = new RegExp(`^${semanticVersion}$`)
const zipUrl = 'https://suwenbox.netlify.app/downloads/suwenbox-privacy-shield.zip'

function isValidRelease(release) {
  return semanticVersionPattern.test(release.version)
    && /^\d{4}-\d{2}-\d{2}$/.test(release.releaseDate)
    && !Number.isNaN(Date.parse(`${release.releaseDate}T00:00:00Z`))
    && new Date(`${release.releaseDate}T00:00:00Z`).toISOString().slice(0, 10) === release.releaseDate
    && release.changelog.length > 0
}

export function parseReleaseHistory(changelog) {
  const headings = [...changelog.matchAll(releaseHeading)]
  return headings.map((heading, index) => {
    const start = heading.index + heading[0].length
    const end = headings[index + 1]?.index ?? changelog.length
    const lines = changelog.slice(start, end).split(/\r?\n/)
    const notes = lines
      .map((line) => line.trim())
      .filter((line) => /^-\s+\S/.test(line))
      .map((line) => line.replace(/^-\s+/, '').trim())
    return { version: heading[1], releaseDate: heading[2], changelog: notes }
  })
}

export function createVersionMetadata(manifest, changelog, archive, now = new Date()) {
  if (!manifest || manifest.manifest_version !== 3 || !semanticVersionPattern.test(manifest.version ?? '')) {
    throw new TypeError('The extension manifest must contain a valid Manifest V3 semantic version.')
  }
  const releases = parseReleaseHistory(changelog)
  if (!releases.every(isValidRelease)) throw new Error('Every dated changelog release must have a valid semantic version, date, and notes.')
  const currentRelease = releases.find((release) => release.version === manifest.version)
  if (!currentRelease) throw new Error(`CHANGELOG.md must contain a dated release section for ${manifest.version}.`)
  if (!currentRelease.changelog.length) throw new Error(`The ${manifest.version} changelog section must contain release notes.`)
  if (!Buffer.isBuffer(archive) || archive.length === 0) throw new TypeError('A built extension archive is required to calculate its checksum.')

  return {
    version: manifest.version,
    releaseDate: currentRelease.releaseDate,
    changelog: currentRelease.changelog,
    downloadUrl: zipUrl,
    sha256: createHash('sha256').update(archive).digest('hex'),
    releases,
    generatedAt: now.toISOString(),
  }
}

export function writeVersionMetadata(root) {
  const manifest = JSON.parse(readFileSync(join(root, 'extension', 'manifest.json'), 'utf8'))
  const changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8')
  const archive = readFileSync(join(root, 'public', 'downloads', 'suwenbox-privacy-shield.zip'))
  const metadata = createVersionMetadata(manifest, changelog, archive)
  writeFileSync(join(root, 'public', 'extension-version.json'), `${JSON.stringify(metadata, null, 2)}\n`)
  return metadata
}
