import { getDomain } from 'tldts'
import trackerData from '../data/tracker-domains.json' with { type: 'json' }
import type { ResourceCategory } from './scanner.js'

export type ProtectionCategory = 'advertising' | 'analytics' | 'social' | 'pixels' | 'tracking'

export interface BlockingRule {
  id: number
  priority: number
  action: { type: 'block' }
  condition: {
    requestDomains: string[]
    excludedInitiatorDomains?: string[]
    resourceTypes?: string[]
    urlFilter?: string
  }
}

const ruleCategoryByDomain: Record<string, ResourceCategory> = {
  'doubleclick.net': 'advertising',
  'googlesyndication.com': 'advertising',
  'google-analytics.com': 'analytics',
  'googletagmanager.com': 'analytics',
  'hotjar.com': 'analytics',
  'mixpanel.com': 'analytics',
  'facebook.net': 'social',
  'connect.facebook.net': 'social',
}

const pixelRules: Array<{ domain: string; urlFilter: string }> = [
  { domain: 'facebook.com', urlFilter: '||facebook.com/tr^' },
  { domain: 'google-analytics.com', urlFilter: '||google-analytics.com/collect^' },
]

export const protectionCategories: ProtectionCategory[] = ['advertising', 'analytics', 'social', 'pixels', 'tracking']
export const protectionRuleIdStart = 18000
export const protectionRuleIdEnd = 28000

export function validateAllowlistDomain(input: string): string | undefined {
  const candidate = input.trim().toLowerCase().replace(/\.$/, '')
  if (!candidate || candidate.includes('/') || candidate.includes('@') || candidate.includes(':')) return
  const domain = getDomain(candidate, { allowPrivateDomains: true })
  return domain === candidate ? domain : undefined
}

function categoryForDomain(domain: string): ResourceCategory {
  return ruleCategoryByDomain[domain] ?? 'tracking'
}

export function buildBlockingRules(categories: ProtectionCategory[], allowlist: string[] = []): BlockingRule[] {
  const selected = new Set(categories)
  const initiatorExceptions = [...new Set(allowlist.map(validateAllowlistDomain).filter((value): value is string => Boolean(value)))]
  const rules: BlockingRule[] = []
  let id = protectionRuleIdStart

  const domains = [...new Set([...trackerData.domains, ...Object.keys(ruleCategoryByDomain)])].sort()
  for (const domain of domains) {
    const category = categoryForDomain(domain)
    if (category !== 'tracking' && !selected.has(category as ProtectionCategory)) continue
    if (category === 'tracking' && !selected.has('tracking')) continue
    rules.push({
      id: id++,
      priority: 1,
      action: { type: 'block' },
      condition: {
        requestDomains: [domain],
        ...(initiatorExceptions.length ? { excludedInitiatorDomains: initiatorExceptions } : {}),
      },
    })
  }

  if (selected.has('pixels')) {
    for (const { domain, urlFilter } of pixelRules) {
      rules.push({
        id: id++,
        priority: 1,
        action: { type: 'block' },
        condition: {
          requestDomains: [domain],
          urlFilter,
          resourceTypes: ['image'],
          ...(initiatorExceptions.length ? { excludedInitiatorDomains: initiatorExceptions } : {}),
        },
      })
    }
  }

  if (rules.length > protectionRuleIdEnd - protectionRuleIdStart) {
    throw new RangeError('The selected protection rules exceed the reserved rule ID range.')
  }
  return rules
}

export function rulesForDisabledProtection(ruleIds: number[]): number[] {
  return ruleIds.filter((id) => id >= protectionRuleIdStart && id < protectionRuleIdEnd)
}
