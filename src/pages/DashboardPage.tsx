import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon'
import { runPrivacyScan, type PrivacyCheck, type PrivacyScan } from '../privacy/scanner'
import type { PageReport } from '../../extension/src/scanner'

type ModuleState = 'waiting' | 'running' | 'completed' | 'unsupported' | 'failed'
interface AuditFinding {
  category: string
  classification: 'informational' | 'low concern' | 'moderate concern' | 'high concern' | 'unknown'
  evidence: string
  explanation: string
  method: string
  limitations: string
  recommendation: string
  applicableSetting: string
  consequences: string
  actionHref: '/guide' | '/cleanup' | '/extension'
  actionLabel: string
}

const categoryLabels: Record<PrivacyCheck['category'], string> = {
  device: 'Device details',
  preferences: 'Privacy preferences',
  storage: 'Browser storage',
  permissions: 'Permission status',
}

export default function DashboardPage() {
  const [scan, setScan] = useState<PrivacyScan | null>(null)
  const [scanning, setScanning] = useState(false)
  const [error, setError] = useState('')
  const [activeCategory, setActiveCategory] = useState<PrivacyCheck['category'] | 'all'>('all')
  const [activeMode, setActiveMode] = useState<'quick' | 'deep' | null>(null)
  const [deepAudit, setDeepAudit] = useState<{ resources: PageReport; quick: PrivacyScan; recommendations: string[]; startedAt: string; completedAt: string; durationMs: number } | null>(null)
  const [deepModules, setDeepModules] = useState<Array<{ name: string; state: ModuleState; detail: string }>>([])
  const [deepBusy, setDeepBusy] = useState(false)
  const [comparePrevious, setComparePrevious] = useState(false)
  const [comparisonText, setComparisonText] = useState('')
  const [compareWith, setCompareWith] = useState<typeof deepAudit>(null)

  const summary = useMemo(() => {
    if (!scan) return null
    return {
      detected: scan.checks.filter((item) => item.status === 'detected').length,
      limited: scan.checks.filter((item) => item.status !== 'detected').length,
      categories: (['device', 'preferences', 'storage', 'permissions'] as const).map((category) => ({
        category,
        total: scan.checks.filter((item) => item.category === category).length,
        detected: scan.checks.filter((item) => item.category === category && item.status === 'detected').length,
      })),
    }
  }, [scan])
  const visibleChecks = scan?.checks.filter((item) => activeCategory === 'all' || item.category === activeCategory) ?? []

  async function startScan() {
    setScanning(true)
    setError('')
    setActiveMode('quick')
    setDeepAudit(null)
    setComparisonText('')
    try {
      setScan(await runPrivacyScan())
      setActiveCategory('all')
    } catch {
      setError('The browser scan could not be completed. Check your browser settings and try again.')
    } finally {
      setScanning(false)
    }
  }

  async function startDeepAudit() {
    const previous = deepAudit
    setDeepBusy(true)
    setScanning(true)
    setError('')
    setActiveMode('deep')
    setDeepAudit(null)
    setComparisonText('')
    const startedAt = new Date().toISOString()
    const startedClock = performance.now()
    setDeepModules([
      { name: 'Browser exposure and permission checks', state: 'running', detail: 'Reading browser-exposed values with read-only APIs.' },
      { name: 'Current-page resource timing snapshot', state: 'waiting', detail: 'Not started yet.' },
      { name: 'Local tracker classification and recommendations', state: 'waiting', detail: 'Not started yet.' },
    ])
    try {
      const quick = await runPrivacyScan()
      setScan(quick)
      setDeepModules([
        { name: 'Browser exposure and permission checks', state: 'completed', detail: `${quick.checks.length} checks completed; permission checks never request access.` },
        { name: 'Current-page resource timing snapshot', state: 'running', detail: `Inspecting resources exposed to ${location.origin} in this tab.` },
        { name: 'Local tracker classification and recommendations', state: 'waiting', detail: 'Waiting for the observed resource snapshot.' },
      ])
      const { analyzeResources, createPrivacyRecommendations, readPageResources } = await import('../../extension/src/scanner')
      const observed = readPageResources()
      setDeepModules([
        { name: 'Browser exposure and permission checks', state: 'completed', detail: `${quick.checks.length} checks completed.` },
        { name: 'Current-page resource timing snapshot', state: 'completed', detail: `${observed.length} browser-exposed resource entries/references read.` },
        { name: 'Local tracker classification and recommendations', state: 'running', detail: 'Matching hostnames against the local tracker dataset.' },
      ])
      const resources = analyzeResources(location.href, observed)
      const completedAt = new Date().toISOString()
      const recommendations = createPrivacyRecommendations(resources)
      setDeepAudit({ resources, quick, recommendations, startedAt, completedAt, durationMs: performance.now() - startedClock })
      setCompareWith(comparePrevious ? previous : null)
      setDeepModules([
        { name: 'Browser exposure and permission checks', state: 'completed', detail: `${quick.checks.length} checks completed.` },
        { name: 'Current-page resource timing snapshot', state: 'completed', detail: `${observed.length} resource entries/references processed.` },
        { name: 'Local tracker classification and recommendations', state: 'completed', detail: `${resources.totalResources} actual observations classified; no network request made by the scan.` },
      ])
      setActiveCategory('all')
    } catch {
      setError('Deep audit stopped because an analysis module failed. No scan data was uploaded.')
      setDeepModules((modules) => modules.map((module) => module.state === 'running'
        ? { ...module, state: 'failed', detail: 'This module failed; no result was inferred.' }
        : module))
    } finally {
      setScanning(false)
      setDeepBusy(false)
    }
  }

  function compareDeepAudits() {
    if (!deepAudit || !compareWith) {
      setComparisonText('No previous deep-audit resource snapshot is available in this page session. Run and enable comparison before a later audit.')
      return
    }
    const before = new Set(compareWith.resources.domains.map((item) => item.domain))
    const after = new Set(deepAudit.resources.domains.map((item) => item.domain))
    const beforeTrackers = new Set(compareWith.resources.domains.filter((item) => item.kind === 'known-tracker').map((item) => item.domain))
    const afterTrackers = new Set(deepAudit.resources.domains.filter((item) => item.kind === 'known-tracker').map((item) => item.domain))
    const added = [...after].filter((domain) => !before.has(domain)).sort()
    const missing = [...before].filter((domain) => !after.has(domain)).sort()
    const trackersAdded = [...afterTrackers].filter((domain) => !beforeTrackers.has(domain)).sort()
    const trackersMissing = [...beforeTrackers].filter((domain) => !afterTrackers.has(domain)).sort()
    const delta = deepAudit.resources.totalResources - compareWith.resources.totalResources
    const previousChecks = new Map(compareWith.quick.checks.map((item) => [item.id, `${item.status}:${item.value}`]))
    const changedChecks = deepAudit.quick.checks.filter((item) => previousChecks.get(item.id) !== `${item.status}:${item.value}`).map((item) => item.label)
    setComparisonText(`Observed domains added: ${added.join(', ') || 'none'}; absent from this observation: ${missing.join(', ') || 'none'}; tracker matches added: ${trackersAdded.join(', ') || 'none'}; tracker matches absent from this observation: ${trackersMissing.join(', ') || 'none'}; total-resource count change ${delta > 0 ? '+' : ''}${delta}; changed browser signals: ${changedChecks.join(', ') || 'none'}. A missing domain is not evidence that a blocker caused the change; pages may load different resources on different visits.`)
  }

  const auditFindings: AuditFinding[] = deepAudit && scan ? (() => {
    const checks = new Map(scan.checks.map((item) => [item.id, item]))
    const known = deepAudit.resources.domains.filter((item) => item.kind === 'known-tracker')
    const thirdParty = deepAudit.resources.domains.filter((item) => item.kind !== 'first-party')
    const permissionChecks = scan.checks.filter((item) => item.id.startsWith('permission-'))
    const granted = permissionChecks.filter((item) => item.value === 'granted')
    const preferences = [checks.get('dnt'), checks.get('gpc')].filter((item): item is PrivacyCheck => Boolean(item))
    const supportedStorage = ['local-storage', 'indexeddb', 'cache-storage']
      .map((id) => checks.get(id))
      .filter((item): item is PrivacyCheck => item?.status === 'detected')
    return [
      {
        category: 'Tracking exposure',
        classification: known.length ? 'moderate concern' : 'unknown',
        evidence: `${known.length} locally listed tracker host${known.length === 1 ? '' : 's'} matched among ${deepAudit.resources.totalResources} observed resources.`,
        explanation: 'A hostname match indicates a known-list classification, not proof of personal-data collection.',
        method: 'Resource Timing API and page references; local EasyPrivacy domain dataset.',
        limitations: 'The dataset is incomplete; matching may be false positive and resource visibility is browser-limited.',
        recommendation: known.length ? 'Review the matched hosts and remove unnecessary third-party embeds; the extension can optionally block supported categories.' : 'No local tracker match is not evidence of no tracking; use the extension for a user-initiated selected-tab scan.',
        applicableSetting: 'Extension popup category controls; site-owner script and embed settings.',
        consequences: 'Removing or blocking resources can affect analytics, sign-in, embeds, or site features.',
        actionHref: '/extension',
        actionLabel: 'Review extension options',
      },
      {
        category: 'Privacy preferences',
        classification: preferences.some((item) => item.status === 'unsupported') ? 'unknown' : preferences.every((item) => /Enabled/.test(item.value)) ? 'informational' : 'low concern',
        evidence: preferences.map((item) => `${item.label}: ${item.value}`).join('; '),
        explanation: 'Do Not Track and Global Privacy Control are preference signals; sites may not honor them.',
        method: 'Navigator API values for Do Not Track and Global Privacy Control.',
        limitations: 'Support and value exposure vary by browser; these signals cannot confirm downstream behavior.',
        recommendation: 'Review browser privacy settings and enable a supported preference signal if desired.',
        applicableSetting: 'Browser privacy or anti-tracking preference settings.',
        consequences: 'Preference signals can change site behavior but do not guarantee blocking or deletion.',
        actionHref: '/guide',
        actionLabel: 'Review browser guide',
      },
      {
        category: 'Permission exposure',
        classification: granted.length ? 'moderate concern' : permissionChecks.some((item) => item.status === 'unsupported' || item.status === 'restricted') ? 'unknown' : 'informational',
        evidence: granted.length ? `${granted.map((item) => item.label).join(', ')} permission status is granted for this origin.` : 'No queried permission was reported granted for this origin.',
        explanation: 'A granted status can allow a site feature to use that capability; it does not mean the site accessed it during this scan.',
        method: 'Read-only Permissions API queries; SuwenBox did not request device access.',
        limitations: 'The Permissions API omits or restricts some permissions in some browsers.',
        recommendation: 'Review this origin’s site permissions in browser settings and revoke permissions that are not needed.',
        applicableSetting: 'Browser site-specific permission controls for this origin.',
        consequences: 'Revoking access can disable site features such as location-aware content or voice input.',
        actionHref: '/guide',
        actionLabel: 'Review permission guidance',
      },
      {
        category: 'Third-party resource exposure',
        classification: thirdParty.length ? 'low concern' : 'informational',
        evidence: `${thirdParty.length} third-party host${thirdParty.length === 1 ? '' : 's'} and ${thirdParty.reduce((sum, item) => sum + item.count, 0)} observed third-party resource entries.`,
        explanation: 'External resources can disclose a connection to those hosts, but observation alone does not establish what data they receive.',
        method: 'Resource Timing API and script, image, link, and frame references.',
        limitations: 'Timing entries can be missing, restricted, buffered out, or limited to resources the current page exposed.',
        recommendation: thirdParty.length ? 'Review external scripts, frames, and images on this page and remove unnecessary integrations.' : 'No third-party resource was observed in this snapshot; this is not a guarantee that none were used.',
        applicableSetting: 'Browser site settings and the extension’s optional tracker categories.',
        consequences: 'Removing a third-party dependency can break fonts, media embeds, payments, or other site features.',
        actionHref: '/extension',
        actionLabel: 'Inspect selected tab with extension',
      },
      {
        category: 'Storage persistence',
        classification: supportedStorage.length ? 'informational' : 'unknown',
        evidence: supportedStorage.length ? `Storage APIs available to this origin: ${supportedStorage.map((item) => item.label).join(', ')}.` : 'No supported storage availability was confirmed.',
        explanation: 'API availability is a browser capability, not evidence that this site has stored data.',
        method: 'Storage API capability checks; values and other origins are not inspected.',
        limitations: 'Storage availability does not reveal contents, usage by other sites, or retained service data.',
        recommendation: 'Use browser site-data controls or the extension cleanup panel if you choose to remove this origin’s data.',
        applicableSetting: 'Browser site-data settings or explicit extension cleanup selections.',
        consequences: 'Clearing site data may log you out or remove unsaved local state; no deletion occurs in this audit.',
        actionHref: '/cleanup',
        actionLabel: 'Review cleanup safety',
      },
      {
        category: 'Protection configuration',
        classification: 'unknown',
        evidence: 'A public website cannot inspect the optional browser extension’s private protection settings.',
        explanation: 'The website does not claim that extension protection is installed or enabled.',
        method: 'Not exposed to the website; extension status is only available inside its dashboard.',
        limitations: 'No cross-context privileged extension query is attempted.',
        recommendation: 'Review the extension popup’s actual local rule status if you installed SuwenBox Privacy Shield.',
        applicableSetting: 'Extension popup protection controls; not readable by the public website.',
        consequences: 'Blocking is optional and can affect website functionality.',
        actionHref: '/extension',
        actionLabel: 'Install / review extension',
      },
    ]
  })() : []
  function downloadReport() {
    if (!scan) return
    const report = {
      product: 'SuwenBox local privacy scan',
      generatedAt: scan.completedAt,
      note: 'This report contains only browser data collected locally for this scan. Unsupported checks are labeled and no risk score is calculated.',
      checks: scan.checks,
    }
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `suwenbox-privacy-report-${new Date(scan.completedAt).toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <main className="dashboard" id="main">
      <div className="page-heading">
        <div>
          <p className="eyebrow">YOUR PRIVACY WORKSPACE</p>
          <h1>Privacy scan center</h1>
          <p>Choose a real scan mode. Results stay in this tab or in the extension you explicitly start.</p>
        </div>
      </div>

      <section className="scan-modes" aria-label="Choose scan mode">
        <article className="scan-mode-card">
          <p className="eyebrow">MODE 1</p><h2>Quick Scan</h2>
          <p>Read browser and device signals, privacy preferences, storage APIs, and read-only permission statuses in this page.</p>
          <button type="button" className="button button--primary" onClick={startScan} disabled={scanning}>
            <Icon name="scan" size={17} /> {scanning && activeMode === 'quick' ? 'Scanning locally…' : 'Start Quick Scan'}
          </button>
        </article>
        <article className="scan-mode-card">
          <p className="eyebrow">MODE 2 · EXTENSION REQUIRED</p><h2>Live Scan</h2>
          <p>Observe new resource timing entries on a selected browser tab for 30 seconds to 5 minutes. Monitoring requires explicit extension authorization.</p>
          <Link className="button button--outline" to="/extension"><Icon name="download" size={17} /> Install extension to start</Link>
        </article>
        <article className="scan-mode-card">
          <p className="eyebrow">MODE 3 · DEEP AUDIT</p><h2>Browser + this page</h2>
          <p>Run browser exposure checks and a real resource snapshot of this SuwenBox page. Selected-tab analysis, cleanup, and protection status remain extension-only.</p>
          <button type="button" className="button button--outline" onClick={startDeepAudit} disabled={scanning}>
            {deepBusy ? 'Running completed modules…' : 'Start Deep Audit'}
          </button>
        </article>
      </section>

      <div className="privacy-banner">
        <div className="banner-icon"><Icon name="lock" size={18} /></div>
        <div><strong>Private by design</strong><p>Checks run in this tab. Results aren’t sent to a server or saved after you leave.</p></div>
        <span className="banner-pill"><span className="status-dot" /> Local only</span>
      </div>

      {error && <p className="error-message" role="alert">{error}</p>}

      {!scan ? (
        <section className={`scan-empty${scanning ? ' scan-empty--loading' : ''}`} aria-live="polite">
          <div className="empty-art"><Icon name="fingerprint" size={54} /></div>
          <p className="eyebrow">{scanning ? 'CHECKING THIS BROWSER' : 'READY WHEN YOU ARE'}</p>
          <h2>{scanning ? 'Reading available browser signals…' : 'Your browser. Your choice.'}</h2>
          <p>{scanning
            ? 'The scan runs locally and never requests camera, microphone, location, or other sensitive access.'
            : 'Start a scan to review device hints, privacy signals, storage availability, and read-only permission statuses.'}</p>
          {scanning && <p className="scan-running-state">Running available checks now; the interface reports completed browser work only.</p>}
          <div className="scan-note"><Icon name="shield" size={16} /> No permission prompts · No network calls · No fingerprint transmission</div>
        </section>
      ) : summary && (
        <>
          <section className="summary-grid" aria-label="Scan summary">
            <article className="summary-card summary-card--feature">
              <div className="summary-card-top"><span className="eyebrow">SIGNALS OBSERVED</span><Icon name="fingerprint" size={20} /></div>
              <strong>{summary.detected}</strong>
              <p>browser signals currently available to this page</p>
              <small>This is a count, not a privacy or risk score.</small>
            </article>
            <article className="summary-card">
              <div className="summary-card-top"><span className="eyebrow">LIMITED OR UNSUPPORTED</span><Icon name="shield" size={19} /></div>
              <strong>{summary.limited}</strong>
              <p>checks not fully exposed by your browser</p>
              <small>Unsupported results are never guessed.</small>
            </article>
            <article className="summary-card">
              <div className="summary-card-top"><span className="eyebrow">SCAN COMPLETED</span><Icon name="check" size={19} /></div>
              <strong className="summary-time">{new Date(scan.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>
              <p>{new Date(scan.completedAt).toLocaleDateString([], { dateStyle: 'medium' })} · seconds shown</p>
              <small>{scan.durationMs.toFixed(1)} ms actual execution time</small>
            </article>
          </section>
          <section className="verification-panel">
            <h2>Scan verification</h2>
            <dl><dt>Session scan ID</dt><dd>{scan.scanId}</dd><dt>Started</dt><dd>{new Date(scan.startedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'medium' })}</dd><dt>Ended</dt><dd>{new Date(scan.completedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'medium' })}</dd><dt>Actual duration</dt><dd>{scan.durationMs.toFixed(2)} ms</dd><dt>Checks executed</dt><dd>{scan.checks.length}</dd><dt>Unsupported</dt><dd>{scan.checks.filter((item) => item.status === 'unsupported').length}</dd><dt>Unavailable / restricted</dt><dd>{scan.checks.filter((item) => item.status === 'unavailable' || item.status === 'restricted').length}</dd><dt>Detection method</dt><dd>Navigator, Screen, Storage, Permissions, and matchMedia APIs</dd></dl>
          </section>

          <section className="chart-card" aria-labelledby="chart-title">
            <div className="card-heading">
              <div><p className="eyebrow">SIGNAL OVERVIEW</p><h2 id="chart-title">What this page can observe</h2></div>
              <button type="button" className="button button--outline button--small" onClick={downloadReport}><Icon name="download" size={16} /> Download report</button>
            </div>
            <div className="chart-bars" role="group" aria-label="Filter scan results by category">
              {summary.categories.map(({ category, detected, total }) => (
                <button
                  type="button"
                  className={`chart-row${activeCategory === category ? ' chart-row--active' : ''}`}
                  key={category}
                  title={`${categoryLabels[category]}: ${detected} of ${total} checks available. Select to filter findings.`}
                  onClick={() => setActiveCategory(activeCategory === category ? 'all' : category)}
                  aria-pressed={activeCategory === category}
                >
                  <span>{categoryLabels[category]}</span>
                  <span className="bar-track"><span style={{ width: `${total ? (detected / total) * 100 : 0}%` }} /></span>
                  <strong>{detected}<small> / {total}</small></strong>
                </button>
              ))}
            </div>
            <p className="chart-legend"><span /> Detected and available <span className="legend-muted" /> Unsupported, unavailable, or restricted · Select a row to filter findings</p>
          </section>

          <section className="findings-section">
            <div className="card-heading">
              <div><p className="eyebrow">TRANSPARENT BY DEFAULT</p><h2>Individual findings <span className="count-badge">{visibleChecks.length}</span></h2></div>
              {activeCategory !== 'all' && <button className="text-button" type="button" onClick={() => setActiveCategory('all')}>Clear filter</button>}
            </div>
            <div className="finding-list">
              {visibleChecks.map((item) => (
                <article className="finding" key={item.id}>
                  <div className={`finding-state finding-state--${item.status}`} aria-hidden="true">
                    <Icon name={item.status === 'detected' ? 'check' : item.status === 'restricted' ? 'lock' : 'shield'} size={17} />
                  </div>
                  <div className="finding-main">
                    <div className="finding-title"><h3>{item.label}</h3><span className={`state-label state-label--${item.status}`}>{item.status}</span></div>
                    <p className="finding-value">{item.value}</p>
                    <p className="finding-explanation">{item.explanation}</p>
                    <details>
                      <summary>Technical details, limitations &amp; recommendation</summary>
                      <p><strong>Category:</strong> {categoryLabels[item.category]}</p>
                      <p><strong>Technical details:</strong> {item.technicalDetails}</p>
                      <p><strong>Limitations:</strong> {item.limitations}</p>
                      <p><strong>Recommendation:</strong> {item.recommendation}</p>
                      <p><strong>Result:</strong> {item.status === 'unsupported' ? 'Not available; no value was inferred.' : item.status === 'restricted' ? 'The browser blocked this check.' : item.status === 'unavailable' ? 'This browser did not expose a value.' : 'Observed directly through a browser API.'}</p>
                    </details>
                  </div>
                  <span className="finding-category">{categoryLabels[item.category]}</span>
                </article>
              ))}
            </div>
          </section>
        </>
      )}
      {deepModules.length > 0 && <section className="deep-audit-panel" aria-labelledby="deep-audit-title">
        <div className="card-heading"><div><p className="eyebrow">MODE 3 · MODULE STATUS</p><h2 id="deep-audit-title">Deep Audit progress</h2></div></div>
        <ol className="deep-module-list">{deepModules.map((module) => <li key={module.name} className={`module-state module-state--${module.state}`}><strong>{module.name}</strong><span>{module.state}</span><p>{module.detail}</p></li>)}</ol>
        {deepAudit && <><p className="privacy-caption">Started {new Date(deepAudit.startedAt).toLocaleString([], { timeStyle: 'medium' })}; completed {new Date(deepAudit.completedAt).toLocaleString([], { timeStyle: 'medium' })}. Actual execution: {deepAudit.durationMs.toFixed(2)} ms. Resource snapshot is for {deepAudit.resources.domain} only. Dataset: EasyPrivacy snapshot aaee923aca50be1c02b351b7d8e79e0388746bc6.</p>
          <p className="deep-counts"><strong>{deepAudit.resources.totalResources}</strong> resources · <strong>{deepAudit.resources.domains.filter((item) => item.kind !== 'first-party').length}</strong> external hosts · <strong>{deepAudit.resources.domains.filter((item) => item.kind === 'known-tracker').length}</strong> known tracker hosts</p>
          <h3>Rule-based exposure findings</h3>
          <div className="audit-findings">{auditFindings.map((finding) => <article className="audit-finding" key={finding.category}><div className="finding-title"><h4>{finding.category}</h4><span className={`classification classification--${finding.classification.replace(' ', '-')}`}>{finding.classification}</span></div><p><strong>Observed:</strong> {finding.evidence}</p><p>{finding.explanation}</p><details><summary>How detected, limitations &amp; action</summary><p><strong>How detected:</strong> {finding.method}</p><p><strong>Confidence limitations:</strong> {finding.limitations}</p><p><strong>Recommended improvement:</strong> {finding.recommendation}</p><p><strong>Applicable setting:</strong> {finding.applicableSetting}</p><p><strong>Possible consequences:</strong> {finding.consequences}</p></details><div className="result-actions"><Link className="button button--outline button--small" to={finding.actionHref}>{finding.actionLabel}</Link><button className="button button--outline button--small" type="button" onClick={startDeepAudit} disabled={scanning}>Rescan</button></div></article>)}</div>
          <h3>Personalized recommendations</h3><ul>{deepAudit.recommendations.map((item) => <li key={item}>{item}</li>)}</ul>
          <Link className="button button--outline button--small" to="/cleanup">Review available cleanup actions</Link>
          <p className="privacy-caption">The website cannot clear another origin’s browser data. For selected-site cleanup, open the extension popup, review unchecked-by-default selections, and confirm the exact origin.</p>
          <label className="comparison-option"><input type="checkbox" checked={comparePrevious} onChange={(event) => setComparePrevious(event.target.checked)} /> Compare with the previous in-memory deep audit on this page</label>
          {comparePrevious && <button className="button button--outline button--small" type="button" onClick={compareDeepAudits}>Compare observations</button>}
          {comparisonText && <p role="status" className="privacy-caption">{comparisonText}</p>}
        </>}
      </section>}
      <p className="limitations-note"><Icon name="shield" size={16} /> Browser analysis is limited to information available to this web page. It cannot inspect private browsing history, ISP logs, third-party cookies, or activity on other sites.</p>
    </main>
  )
}
