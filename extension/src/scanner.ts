export type ResourceCategory = 'analytics' | 'advertising' | 'social' | 'font' | 'cdn' | 'script' | 'frame' | 'image' | 'other'
export type DomainKind = 'first-party' | 'known-tracker' | 'other-third-party'

export interface PageResource {
  url: string
  type: string
  pixel?: boolean
}

export interface DomainFinding {
  domain: string
  kind: DomainKind
  category: ResourceCategory
  count: number
  types: string[]
}

export interface PageReport {
  domain: string
  scannedAt: string
  totalResources: number
  domains: DomainFinding[]
}

const trackerPatterns: Array<{ domain: string; category: ResourceCategory }> = [
  { domain: 'google-analytics.com', category: 'analytics' },
  { domain: 'googletagmanager.com', category: 'analytics' },
  { domain: 'doubleclick.net', category: 'advertising' },
  { domain: 'googlesyndication.com', category: 'advertising' },
  { domain: 'connect.facebook.net', category: 'social' },
  { domain: 'facebook.net', category: 'social' },
  { domain: 'hotjar.com', category: 'analytics' },
  { domain: 'mixpanel.com', category: 'analytics' },
]

function trackerCategory(host: string): ResourceCategory | undefined {
  return trackerPatterns.find(({ domain }) => host === domain || host.endsWith(`.${domain}`))?.category
}

function resourceCategory(type: string, host: string): ResourceCategory {
  const tracker = trackerCategory(host)
  if (tracker) return tracker
  if (type === 'font' || type === 'css' && /font|typekit/i.test(host)) return 'font'
  if (type === 'iframe') return 'frame'
  if (type === 'img') return 'image'
  if (type === 'script') return 'script'
  if (/cloudfront\.net|cloudflare\.com|fastly\.net|akamai/i.test(host)) return 'cdn'
  return 'other'
}

export function analyzeResources(pageUrl: string, resources: PageResource[], scannedAt = new Date().toISOString()): PageReport {
  const page = new URL(pageUrl)
  const findings = new Map<string, DomainFinding>()
  let totalResources = 0

  for (const resource of resources) {
    let url: URL
    try {
      url = new URL(resource.url, page)
    } catch {
      continue
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') continue

    const host = url.hostname.toLowerCase().replace(/\.$/, '')
    if (!host) continue
    totalResources += 1
    const isFirstParty = host === page.hostname.toLowerCase().replace(/\.$/, '')
    const knownCategory = trackerCategory(host)
    const kind: DomainKind = isFirstParty ? 'first-party' : knownCategory ? 'known-tracker' : 'other-third-party'
    const category = knownCategory ?? (resource.pixel ? 'image' : resourceCategory(resource.type, host))
    const finding = findings.get(host) ?? { domain: host, kind, category, count: 0, types: [] }
    finding.count += 1
    if (!finding.types.includes(resource.type || 'other')) finding.types.push(resource.type || 'other')
    findings.set(host, finding)
  }

  return {
    domain: page.hostname,
    scannedAt,
    totalResources,
    domains: [...findings.values()].sort((a, b) =>
      a.kind.localeCompare(b.kind) || b.count - a.count || a.domain.localeCompare(b.domain)),
  }
}

export function readPageResources(): PageResource[] {
  const resources: PageResource[] = performance.getEntriesByType('resource')
    .map((entry) => {
      const resource = entry as PerformanceResourceTiming
      return { url: resource.name, type: resource.initiatorType }
    })

  for (const element of document.querySelectorAll('script[src], img[src], iframe[src], link[href], source[src]')) {
    const url = element.getAttribute('src') ?? element.getAttribute('href')
    if (!url) continue
    const image = element instanceof HTMLImageElement
    const box = image ? element.getBoundingClientRect() : null
    resources.push({
      url,
      type: element.tagName.toLowerCase() === 'link' ? 'link' : element.tagName.toLowerCase(),
      pixel: Boolean(image && (element.width <= 3 || element.height <= 3 || (box && (box.width <= 3 || box.height <= 3)))),
    })
  }
  return resources
}
