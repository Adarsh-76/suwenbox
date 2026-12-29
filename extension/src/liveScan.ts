export const liveDurations = [
  { value: 30, label: '30 seconds' },
  { value: 60, label: '60 seconds' },
  { value: 120, label: '2 minutes' },
  { value: 300, label: '5 minutes' },
] as const

export type LivePhase = 'baseline' | 'live'
export type LiveStatus = 'running' | 'paused' | 'completed' | 'cancelled' | 'failed' | 'navigation'
export type LiveResourceType = 'script' | 'img' | 'iframe' | 'css' | 'link' | 'xmlhttprequest' | 'fetch' | 'other'

export interface LiveEvent {
  id: string
  timestamp: string
  host: string
  type: LiveResourceType
  phase: LivePhase
}

export interface LiveSession {
  id: string
  tabId: number
  origin: string
  startedAt: string
  durationMs: number
  status: LiveStatus
  elapsedBeforeResume: number
  resumedAt?: number
}

export function isAuthorizedLiveOrigin(expectedOrigin: string, currentUrl: string): boolean {
  try {
    const expected = new URL(expectedOrigin)
    const current = new URL(currentUrl)
    return expected.origin === expectedOrigin
      && ['http:', 'https:'].includes(expected.protocol)
      && current.origin === expected.origin
      && ['http:', 'https:'].includes(current.protocol)
  } catch {
    return false
  }
}

export function createLiveSession(tabId: number, pageUrl: string, durationSeconds: number, now = Date.now()): LiveSession {
  if (!Number.isSafeInteger(tabId) || tabId < 0) throw new TypeError('A valid selected tab is required.')
  if (!liveDurations.some((item) => item.value === durationSeconds)) throw new RangeError('Choose one of the supported observation durations.')
  const url = new URL(pageUrl)
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new TypeError('Live monitoring supports HTTP and HTTPS pages only.')
  return {
    id: crypto.randomUUID(),
    tabId,
    origin: url.origin,
    startedAt: new Date(now).toISOString(),
    durationMs: durationSeconds * 1000,
    status: 'running',
    elapsedBeforeResume: 0,
    resumedAt: now,
  }
}

export function activeElapsedMs(session: LiveSession, now = Date.now()): number {
  const currentInterval = session.status === 'running' && session.resumedAt !== undefined
    ? Math.max(0, now - session.resumedAt)
    : 0
  return Math.min(session.durationMs, session.elapsedBeforeResume + currentInterval)
}

export function remainingMs(session: LiveSession, now = Date.now()): number {
  return Math.max(0, session.durationMs - activeElapsedMs(session, now))
}

export function transitionLiveSession(session: LiveSession, action: 'pause' | 'resume' | 'stop' | 'cancel', now = Date.now()): LiveSession {
  if (session.status !== 'running' && session.status !== 'paused') return session
  if (action === 'pause' && session.status === 'running') {
    return { ...session, status: 'paused', elapsedBeforeResume: activeElapsedMs(session, now), resumedAt: undefined }
  }
  if (action === 'resume' && session.status === 'paused') {
    return { ...session, status: 'running', resumedAt: now }
  }
  return { ...session, status: action === 'cancel' ? 'cancelled' : 'completed', elapsedBeforeResume: activeElapsedMs(session, now), resumedAt: undefined }
}

const resourceTypes = new Set<LiveResourceType>(['script', 'img', 'iframe', 'css', 'link', 'xmlhttprequest', 'fetch', 'other'])
const hostPattern = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))*\.?$/i

export function sanitizeLiveEvents(value: unknown, phase: LivePhase, existingIds: Set<string>): LiveEvent[] {
  if (!Array.isArray(value)) return []
  const result: LiveEvent[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const observation = item as Record<string, unknown>
    const host = typeof observation.host === 'string' ? observation.host.toLowerCase().replace(/\.$/, '') : ''
    const type = typeof observation.type === 'string' && resourceTypes.has(observation.type as LiveResourceType)
      ? observation.type as LiveResourceType
      : 'other'
    const time = observation.time
    if (!hostPattern.test(host) || !Number.isFinite(time) || typeof time !== 'number' || time < 0) continue
    const id = `${host}|${type}|${time}`
    if (existingIds.has(id)) continue
    existingIds.add(id)
    result.push({ id, timestamp: new Date(time).toISOString(), host, type, phase })
  }
  return result.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))
}

export interface ScanComparison {
  newDomains: string[]
  missingDomains: string[]
  trackerDomainsAdded: string[]
  trackerDomainsRemoved: string[]
  resourceCountDelta: number
}

export interface ComparableScan {
  totalResources: number
  domains: Array<{ domain: string; kind: string }>
}

export function compareScans(before: ComparableScan, after: ComparableScan): ScanComparison {
  const oldDomains = new Set(before.domains.map((item) => item.domain))
  const newDomains = new Set(after.domains.map((item) => item.domain))
  const oldTrackers = new Set(before.domains.filter((item) => item.kind === 'known-tracker').map((item) => item.domain))
  const newTrackers = new Set(after.domains.filter((item) => item.kind === 'known-tracker').map((item) => item.domain))
  return {
    newDomains: [...newDomains].filter((domain) => !oldDomains.has(domain)).sort(),
    missingDomains: [...oldDomains].filter((domain) => !newDomains.has(domain)).sort(),
    trackerDomainsAdded: [...newTrackers].filter((domain) => !oldTrackers.has(domain)).sort(),
    trackerDomainsRemoved: [...oldTrackers].filter((domain) => !newTrackers.has(domain)).sort(),
    resourceCountDelta: after.totalResources - before.totalResources,
  }
}
