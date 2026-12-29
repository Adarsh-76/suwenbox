import { useMemo, useState } from 'react'
import Icon from '../components/Icon'
import { runPrivacyScan, type PrivacyCheck, type PrivacyScan } from '../privacy/scanner'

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
    try {
      setScan(await runPrivacyScan())
      setActiveCategory('all')
    } catch {
      setError('The browser scan could not be completed. Check your browser settings and try again.')
    } finally {
      setScanning(false)
    }
  }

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
          <h1>Browser privacy scan</h1>
          <p>See what this browser reveals to a web page — with no uploads and no score.</p>
        </div>
        <button type="button" className="button button--primary" onClick={startScan} disabled={scanning}>
          <Icon name="scan" size={17} /> {scanning ? 'Scanning locally…' : scan ? 'Rescan browser' : 'Start privacy scan'}
        </button>
      </div>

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
          {scanning && <div className="loading-track"><span /></div>}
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
              <p>{new Date(scan.completedAt).toLocaleDateString([], { dateStyle: 'medium' })}</p>
              <small>Generated in this browser session.</small>
            </article>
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
      <p className="limitations-note"><Icon name="shield" size={16} /> Browser analysis is limited to information available to this web page. It cannot inspect private browsing history, ISP logs, third-party cookies, or activity on other sites.</p>
    </main>
  )
}
