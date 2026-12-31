import { useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon'
import { runPrivacyScan, type PrivacyCheck, type PrivacyScan } from '../privacy/scanner'

const categories = {
  device: 'Device signals',
  preferences: 'Privacy preferences',
  storage: 'Storage capabilities',
  permissions: 'Site permissions',
}

export default function PrivacyPreview() {
  const [scan, setScan] = useState<PrivacyScan | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [category, setCategory] = useState<PrivacyCheck['category']>('device')
  async function start() {
    setBusy(true)
    setError('')
    try {
      setScan(await runPrivacyScan())
    } catch {
      setError('This scan could not finish. Try again or open the full scan center.')
    } finally {
      setBusy(false)
    }
  }
  const detected = scan?.checks.filter((check) => check.status === 'detected').length ?? 0
  const total = scan?.checks.length ?? 0
  return (
    <div className="sb-scanner">
      <div className="sb-scanner-bar">
        <span>
          <Icon name="scan" size={18} /> Local signal analysis
        </span>
        <span className="sb-mono">{scan ? 'COMPLETE' : 'READY WHEN YOU ARE'}</span>
      </div>
      <div className="sb-scan-summary">
        <div className="sb-gauge">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="52" />
            <circle
              className="sb-gauge-value"
              cx="60"
              cy="60"
              r="52"
              pathLength="100"
              strokeDasharray={`${total ? (detected / total) * 100 : 0} 100`}
            />
          </svg>
          <span>
            <strong>{scan ? detected : '—'}</strong>
            <small>{scan ? `of ${total} readable` : 'Not scanned'}</small>
          </span>
        </div>
        <div>
          <h3>{scan ? 'Your browser, observed.' : 'Clarity starts here.'}</h3>
          <p>
            {scan
              ? 'Readable signals are not a risk score. Review each observation and its limitations below.'
              : 'See the signals this page can read. Nothing is scanned until you choose to begin.'}
          </p>
          <button className="sb-cta" onClick={start} disabled={busy}>
            {busy ? 'Reading local signals…' : scan ? 'Run scan again' : 'Scan this browser'}
            <Icon name="scan" size={17} />
          </button>
        </div>
      </div>
      <p className="sb-scan-status" role="status">
        {error ||
          (scan
            ? `${total} actual checks · ${scan.durationMs.toFixed(1)} ms execution · Results held only in this tab`
            : 'No account. No upload. No inferred security score.')}
      </p>
      {scan && (
        <div className="sb-results">
          <div className="sb-categories" role="group" aria-label="Filter observed signals">
            {(Object.keys(categories) as PrivacyCheck['category'][]).map((key) => {
              const checks = scan.checks.filter((item) => item.category === key)
              const readable = checks.filter((item) => item.status === 'detected').length
              return (
                <button key={key} aria-pressed={category === key} onClick={() => setCategory(key)}>
                  <span>{categories[key]}</span>
                  <strong>
                    {readable}/{checks.length}
                  </strong>
                  <i style={{ width: `${(readable / checks.length) * 100}%` }} />
                </button>
              )
            })}
          </div>
          {scan.checks
            .filter((check) => check.category === category)
            .map((check) => (
              <details key={check.id} className="sb-result">
                <summary>
                  <span>
                    {check.label}
                    <small>{check.value}</small>
                  </span>
                  <span className="sb-mono">{check.status}</span>
                </summary>
                <p>{check.explanation}</p>
                <p>
                  <b>Recommendation:</b> {check.recommendation}
                </p>
                <p>
                  <b>Limitations:</b> {check.limitations}
                </p>
              </details>
            ))}
        </div>
      )}
      <Link className="sb-text-link" to="/dashboard">
        Open full scan center <Icon name="external" size={16} />
      </Link>
    </div>
  )
}
