export interface ReleaseEntry {
  version: string
  releaseDate: string
  changelog: string[]
}

export interface ExtensionVersionMetadata extends ReleaseEntry {
  downloadUrl: string
  sha256: string
  releases: ReleaseEntry[]
  generatedAt: string
}

export type UpdateStatus = 'available' | 'current' | 'invalid' | 'offline'

const semverPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/
const releaseDatePattern = /^\d{4}-\d{2}-\d{2}$/
const zipUrl = 'https://suwenbox.netlify.app/downloads/suwenbox-privacy-shield.zip'

export function compareVersions(left: string, right: string): number {
  const leftMatch = left.match(semverPattern)
  const rightMatch = right.match(semverPattern)
  if (!leftMatch || !rightMatch) throw new TypeError('Both versions must be valid semantic versions.')

  for (let index = 1; index <= 3; index += 1) {
    const leftNumber = BigInt(leftMatch[index])
    const rightNumber = BigInt(rightMatch[index])
    if (leftNumber !== rightNumber) return leftNumber < rightNumber ? -1 : 1
  }

  const leftPrerelease = leftMatch[4]?.split('.') ?? []
  const rightPrerelease = rightMatch[4]?.split('.') ?? []
  if (!leftPrerelease.length || !rightPrerelease.length) {
    if (leftPrerelease.length !== rightPrerelease.length) return leftPrerelease.length ? -1 : 1
    return 0
  }
  for (let index = 0; index < Math.max(leftPrerelease.length, rightPrerelease.length); index += 1) {
    const leftPart = leftPrerelease[index]
    const rightPart = rightPrerelease[index]
    if (leftPart === undefined || rightPart === undefined) return leftPart === undefined ? -1 : 1
    if (leftPart === rightPart) continue
    const leftNumeric = /^\d+$/.test(leftPart)
    const rightNumeric = /^\d+$/.test(rightPart)
    if (leftNumeric && rightNumeric) {
      const leftNumber = BigInt(leftPart)
      const rightNumber = BigInt(rightPart)
      return leftNumber < rightNumber ? -1 : 1
    }
    if (leftNumeric !== rightNumeric) return leftNumeric ? -1 : 1
    return leftPart < rightPart ? -1 : 1
  }
  return 0
}

function isReleaseEntry(value: unknown): value is ReleaseEntry {
  if (!value || typeof value !== 'object') return false
  const entry = value as Record<string, unknown>
  const validDate = typeof entry.releaseDate === 'string'
    && releaseDatePattern.test(entry.releaseDate)
    && !Number.isNaN(Date.parse(`${entry.releaseDate}T00:00:00Z`))
    && new Date(`${entry.releaseDate}T00:00:00Z`).toISOString().slice(0, 10) === entry.releaseDate
  return typeof entry.version === 'string'
    && semverPattern.test(entry.version)
    && validDate
    && Array.isArray(entry.changelog)
    && entry.changelog.length > 0
    && entry.changelog.every((item) => typeof item === 'string' && item.length > 0)
}

export function parseVersionMetadata(value: unknown): ExtensionVersionMetadata | null {
  if (!value || typeof value !== 'object') return null
  const metadata = value as Record<string, unknown>
  if (!isReleaseEntry(metadata)
    || metadata.downloadUrl !== zipUrl
    || typeof metadata.sha256 !== 'string'
    || !/^[a-f\d]{64}$/i.test(metadata.sha256)
    || typeof metadata.generatedAt !== 'string'
    || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(metadata.generatedAt)
    || Number.isNaN(Date.parse(metadata.generatedAt))
    || new Date(metadata.generatedAt).toISOString() !== metadata.generatedAt
    || !Array.isArray(metadata.releases)) return null
  const releases = metadata.releases.filter(isReleaseEntry)
  if (releases.length !== metadata.releases.length
    || releases.length === 0
    || releases[0].version !== metadata.version
    || new Set(releases.map((release) => release.version)).size !== releases.length
    || releases[0].releaseDate !== metadata.releaseDate
    || releases[0].changelog.join('\n') !== metadata.changelog.join('\n')) return null
  for (let index = 1; index < releases.length; index += 1) {
    if (compareVersions(releases[index - 1].version, releases[index].version) <= 0) return null
  }
  return {
    version: metadata.version,
    releaseDate: metadata.releaseDate,
    changelog: metadata.changelog,
    downloadUrl: metadata.downloadUrl,
    sha256: metadata.sha256,
    releases,
    generatedAt: metadata.generatedAt,
  }
}

export function evaluateUpdate(installedVersion: string, metadata: unknown, online = true): {
  status: UpdateStatus
  metadata: ExtensionVersionMetadata | null
} {
  if (!online) return { status: 'offline', metadata: null }
  const parsed = parseVersionMetadata(metadata)
  if (!parsed) return { status: 'invalid', metadata: null }
  try {
    return {
      status: compareVersions(parsed.version, installedVersion) > 0 ? 'available' : 'current',
      metadata: parsed,
    }
  } catch {
    return { status: 'invalid', metadata: null }
  }
}

export async function fetchUpdateMetadata(
  installedVersion: string,
  request: () => Promise<{ ok: boolean; json: () => Promise<unknown> }>,
): Promise<{ status: UpdateStatus; metadata: ExtensionVersionMetadata | null }> {
  let response: { ok: boolean; json: () => Promise<unknown> }
  try {
    response = await request()
  } catch {
    return { status: 'offline', metadata: null }
  }
  if (!response.ok) return { status: 'offline', metadata: null }
  try {
    return evaluateUpdate(installedVersion, await response.json())
  } catch {
    return { status: 'invalid', metadata: null }
  }
}
