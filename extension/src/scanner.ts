import { getDomain } from 'tldts'
import trackerData from '../data/tracker-domains.json' with { type: 'json' }

export type ResourceCategory = 'analytics' | 'advertising' | 'social' | 'tracking' | 'font' | 'cdn' | 'script' | 'frame' | 'image' | 'other'
export type DomainKind = 'first-party' | 'known-tracker' | 'other-third-party'

export interface PageResource {
  url?: string
  host?: string
  type: string
  pixel?: boolean
}

export interface DomainFinding {
  domain: string
  registrableDomain: string
  kind: DomainKind
  category: ResourceCategory
  count: number
  typeCounts: Record<string, number>
  potentialPixelCount: number
}

export interface PageReport {
  domain: string
  registrableDomain: string
  scannedAt: string
  totalResources: number
  domains: DomainFinding[]
}

export interface NetworkGraph {
  nodes: Array<Pick<DomainFinding, 'domain' | 'kind' | 'category' | 'count'> & { id: string }>
  links: Array<{ source: string; target: string; count: number }>
}

const trackerDomains: Set<string> = new Set(trackerData.domains)

const categoryByDomain: Record<string, ResourceCategory> = {
  'google-analytics.com': 'analytics',
  'googletagmanager.com': 'analytics',
  'doubleclick.net': 'advertising',
  'googlesyndication.com': 'advertising',
  'connect.facebook.net': 'social',
  'facebook.net': 'social',
  'hotjar.com': 'analytics',
  'mixpanel.com': 'analytics',
}

export const categoryExplanations: Record<ResourceCategory, string> = {
  analytics: 'A resource matched a locally bundled analytics service domain pattern.',
  advertising: 'A resource matched a locally bundled advertising service domain pattern.',
  social: 'A resource matched a locally bundled social media service domain pattern.',
  tracking: 'A resource hostname matched the bundled EasyPrivacy tracking-server rules.',
  font: 'An external font resource was observed; this is not by itself evidence of tracking.',
  cdn: 'A content delivery network hostname was observed; this is not by itself evidence of tracking.',
  script: 'A third-party script resource was observed; this is not by itself evidence of tracking.',
  frame: 'An embedded third-party frame resource was observed.',
  image: 'An external image resource was observed; small dimensions may indicate a tracking pixel.',
  other: 'A third-party resource was observed but not classified by the bundled rules.',
}

function normalizeHost(host: string): string {
  return host.toLowerCase().replace(/\.$/, '')
}

export function registrableDomain(host: string): string | undefined {
  return getDomain(normalizeHost(host), { allowPrivateDomains: true }) ?? undefined
}

function matchedTrackerDomain(host: string): string | undefined {
  const normalized = normalizeHost(host)
  const labels = normalized.split('.')
  for (let index = 0; index < labels.length; index += 1) {
    const candidate = labels.slice(index).join('.')
    if (trackerDomains.has(candidate) || Object.hasOwn(categoryByDomain, candidate)) return candidate
  }
  return undefined
}

function categoryFor(host: string, type: string, pixel: boolean): ResourceCategory {
  const tracker = matchedTrackerDomain(host)
  if (tracker) return categoryByDomain[tracker] ?? 'tracking'
  if (type === 'iframe') return 'frame'
  if (pixel) return 'image'
  if (type === 'font' || /(^|\.)fonts?\./i.test(host) || /typekit/i.test(host)) return 'font'
  if (/cloudfront\.net|cloudflare\.com|fastly\.net|akamai/i.test(host)) return 'cdn'
  if (type === 'script') return 'script'
  if (type === 'img') return 'image'
  return 'other'
}

export function createPrivacyRecommendations(report: PageReport): string[] {
  const knownTrackerHosts = report.domains.filter((finding) => finding.kind === 'known-tracker')
  const thirdPartyHosts = report.domains.filter((finding) => finding.kind !== 'first-party')
  const potentialPixels = report.domains.reduce((sum, finding) => sum + finding.potentialPixelCount, 0)
  const recommendations: string[] = []

  if (knownTrackerHosts.length) {
    const resources = knownTrackerHosts.reduce((sum, finding) => sum + finding.count, 0)
    recommendations.push(`Review ${knownTrackerHosts.length} matched tracker host${knownTrackerHosts.length === 1 ? '' : 's'} (${resources} resources); matches can be false positives and do not prove collection.`)
  } else {
    recommendations.push('No locally listed tracker host matched this scan; tracker-list coverage is incomplete.')
  }

  if (thirdPartyHosts.length) {
    const resources = thirdPartyHosts.reduce((sum, finding) => sum + finding.count, 0)
    recommendations.push(`Review ${thirdPartyHosts.length} third-party host${thirdPartyHosts.length === 1 ? '' : 's'} (${resources} resources) and remove embeds or scripts you do not need.`)
  } else {
    recommendations.push('No third-party resources were observed among available timing entries and page references; this does not prove that no tracking occurred.')
  }

  if (potentialPixels) {
    recommendations.push(`Review ${potentialPixels} small image${potentialPixels === 1 ? '' : 's'} flagged as potential pixels; dimensions alone cannot confirm tracking.`)
  }
  return recommendations
}

export function analyzeResources(pageUrl: string, resources: PageResource[], scannedAt = new Date().toISOString()): PageReport {
  const page = new URL(pageUrl)
  if (page.protocol !== 'https:' && page.protocol !== 'http:') {
    throw new TypeError('Only HTTP and HTTPS pages can be analyzed.')
  }
  const host = normalizeHost(page.hostname)
  const pageDomain = registrableDomain(host) ?? host
  const findings = new Map<string, DomainFinding>()
  let totalResources = 0

  for (const resource of resources) {
    let resourceHost: string
    try {
      if (resource.host) {
        const parsed = new URL(`https://${resource.host}/`)
        resourceHost = normalizeHost(parsed.hostname)
        if (resourceHost !== normalizeHost(resource.host)) continue
      } else if (resource.url) {
        const parsed = new URL(resource.url, page)
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') continue
        resourceHost = normalizeHost(parsed.hostname)
      } else {
        continue
      }
    } catch {
      continue
    }
    if (!resourceHost) continue
    totalResources += 1
    const resourceDomain = registrableDomain(resourceHost) ?? resourceHost
    const isFirstParty = resourceDomain === pageDomain
    const kind: DomainKind = isFirstParty ? 'first-party' : matchedTrackerDomain(resourceHost) ? 'known-tracker' : 'other-third-party'
    const type = (resource.type || 'other').toLowerCase()
    const category = isFirstParty ? (type === 'iframe' ? 'frame' : type === 'img' ? 'image' : type === 'script' ? 'script' : 'other') : categoryFor(resourceHost, type, resource.pixel === true)
    const finding = findings.get(resourceHost) ?? { domain: resourceHost, registrableDomain: resourceDomain, kind, category, count: 0, typeCounts: {}, potentialPixelCount: 0 }
    finding.count += 1
    finding.typeCounts[type] = (finding.typeCounts[type] ?? 0) + 1
    if (resource.pixel) finding.potentialPixelCount += 1
    findings.set(resourceHost, finding)
  }

  return {
    domain: host,
    registrableDomain: pageDomain,
    scannedAt,
    totalResources,
    domains: [...findings.values()].sort((a, b) =>
      a.kind.localeCompare(b.kind) || b.count - a.count || a.domain.localeCompare(b.domain)),
  }
}

export function createNetworkGraph(report: PageReport, search = '', category: ResourceCategory | 'all' = 'all'): NetworkGraph {
  const query = search.trim().toLowerCase()
  const domains = report.domains.filter((finding) =>
    finding.domain !== report.domain &&
    (!query || finding.domain.includes(query)) && (category === 'all' || finding.category === category))
  const nodes: NetworkGraph['nodes'] = [
    {
      id: report.domain,
      domain: report.domain,
      kind: 'first-party',
      category: 'other',
      count: report.domains.filter((finding) => finding.kind === 'first-party').reduce((sum, finding) => sum + finding.count, 0),
    },
    ...domains.map(({ domain, kind, category: itemCategory, count }) => ({
      id: domain,
      domain,
      kind,
      category: itemCategory,
      count,
    })),
  ]
  return {
    nodes,
    links: domains.map(({ domain, count }) => ({ source: report.domain, target: domain, count })),
  }
}

export function readPageResources(): PageResource[] {
  const resources: PageResource[] = []
  for (const entry of performance.getEntriesByType('resource')) {
    const resource = entry as PerformanceResourceTiming
    if (resource.name.startsWith('http:') || resource.name.startsWith('https:')) {
      try {
        resources.push({ url: resource.name, type: resource.initiatorType })
      } catch {
        continue
      }
    }
  }

  for (const element of document.querySelectorAll('script[src], img[src], iframe[src], link[href], source[src]')) {
    const url = element.getAttribute('src') ?? element.getAttribute('href')
    if (!url) continue
    const image = element instanceof HTMLImageElement
    const box = image ? element.getBoundingClientRect() : null
    const pixel = Boolean(image && (element.width <= 3 || element.height <= 3 || (box && (box.width <= 3 || box.height <= 3))))
    let absoluteUrl: string
    try {
      const parsed = new URL(url, location.href)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue
      absoluteUrl = parsed.href
    } catch {
      continue
    }
    const type = element.tagName.toLowerCase() === 'link' ? 'link' : element.tagName.toLowerCase()
    const existing = resources.find((resource) => resource.type === type && resource.url === absoluteUrl)
    if (existing) existing.pixel ||= pixel
    else resources.push({ url: absoluteUrl, type, pixel })
  }

  return resources.flatMap((resource) => {
    try {
      const url = new URL(resource.url!, location.href)
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return []
      return [{ host: url.hostname, type: resource.type, pixel: resource.pixel }]
    } catch {
      return []
    }
  })
}
