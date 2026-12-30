import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildBlockingRules, protectionDomainForSite, protectionRuleIdEnd, protectionRuleIdStart, protectionRulesForPreferences, protectionRulesMatch, rulesForDisabledProtection, shouldProtectionRun, validateAllowlistDomain } from './blocker.ts'
import type { ProtectionCategory } from './blocker.ts'

test('tracker blocking is opt-in and disabled rules use a reserved range', () => {
  assert.deepEqual(buildBlockingRules([]), [])
  const rules = buildBlockingRules(['advertising'])
  assert.ok(rules.length > 0)
  assert.ok(rules.every((rule) => rule.id >= protectionRuleIdStart && rule.id < protectionRuleIdEnd))
  assert.ok(rules.every((rule) => rule.action.type === 'block'))
})

test('category controls add only selected categories and pixel rules target image endpoints', () => {
  const ads = buildBlockingRules(['advertising'])
  assert.ok(ads.every((rule) => rule.condition.requestDomains.some((domain) => ['doubleclick.net', 'googlesyndication.com'].includes(domain))))
  const pixels = buildBlockingRules(['pixels'])
  assert.equal(pixels.length, 2)
  assert.ok(pixels.every((rule) => rule.condition.resourceTypes?.includes('image')))
})

test('website allowlist is validated, normalized to registrable domain, and applied to rules', () => {
  assert.equal(validateAllowlistDomain('shop.example.co.uk'), undefined)
  assert.equal(validateAllowlistDomain('example.co.uk'), 'example.co.uk')
  assert.equal(validateAllowlistDomain('https://example.co.uk/path'), undefined)
  const rules = buildBlockingRules(['advertising'], ['example.co.uk'])
  assert.ok(rules.every((rule) => rule.condition.excludedInitiatorDomains?.includes('example.co.uk')))
})

test('global website exceptions exclude only matching initiating-site requests', () => {
  assert.equal(protectionDomainForSite('https://shop.example.co.uk/path?q=sensitive'), 'example.co.uk')
  assert.equal(protectionDomainForSite('http://site.test:4178/path'), 'site.test')
  assert.equal(protectionDomainForSite('chrome://extensions'), undefined)
  const rules = buildBlockingRules(['advertising'], ['example.co.uk'])
  assert.ok(rules.every((rule) => rule.condition.excludedInitiatorDomains?.includes('example.co.uk')))
  assert.ok(rules.every((rule) => !rule.condition.excludedRequestDomains))
})

test('installed dynamic rules are compared against desired rules independent of object key order', () => {
  const expected = buildBlockingRules(['pixels'], ['example.com'])
  assert.equal(protectionRulesMatch(expected, [...expected].reverse()), true)
  assert.equal(protectionRulesMatch(expected, buildBlockingRules(['advertising'], ['example.com'])), false)
  assert.equal(protectionRulesMatch(expected, []), false)
})

test('global protection applies chosen categories and exceptions, while an explicit off state always produces no rules', () => {
  const categories: ProtectionCategory[] = ['advertising', 'pixels']
  const enabled = protectionRulesForPreferences(true, categories, ['example.com'])
  assert.ok(enabled.length > 0)
  assert.ok(enabled.every((rule) => rule.condition.excludedInitiatorDomains?.includes('example.com')))
  assert.deepEqual(protectionRulesForPreferences(false, categories, ['example.com']), [])
  assert.deepEqual(protectionRulesForPreferences(true, [], []), [])
  assert.notDeepEqual(enabled, protectionRulesForPreferences(true, ['analytics'], ['example.com']))
})

test('protection requires saved opt-in and current permission, and never resumes on permission re-grant alone', () => {
  assert.equal(shouldProtectionRun(false, true), false)
  assert.equal(shouldProtectionRun(true, false), false)
  assert.equal(shouldProtectionRun(true, true), true)
  assert.equal(shouldProtectionRun(true, true, true), false)
})

test('disable operation removes only the extension reserved dynamic rule range', () => {
  const ids = rulesForDisabledProtection([1, protectionRuleIdStart, protectionRuleIdEnd - 1, protectionRuleIdEnd])
  assert.deepEqual(ids, [protectionRuleIdStart, protectionRuleIdEnd - 1])
})
