import { useMemo, useRef, useState } from 'react'
import QRCode from 'qrcode'
import Icon from '../components/Icon'
import { createDataRemovalRequest, generateSecurePassword, generateSecurePassphrase, inspectUrlParameters, redactPersonalText } from '../privacy/advancedTools'
import { runPrivacyScan, type PrivacyScan } from '../privacy/scanner'

export type ToolCategory = 'all' | 'Tracking' | 'Browser' | 'Passwords' | 'Images' | 'Personal Data' | 'Cleanup' | 'Utilities'

interface AdvancedToolsProps {
  query: string
  category: ToolCategory
}

const tools = [
  ['URL Parameter Inspector', 'Tracking', 'Query names and values from an HTTP or HTTPS link, locally.'],
  ['Browser Permission Inspector', 'Browser', 'Read-only browser permission statuses. Never requests device access.'],
  ['Current-Origin Storage Inspector', 'Browser', 'List storage key names and approximate usage for this SuwenBox origin only.'],
  ['Cookie Preference Inspector', 'Browser', 'Check the browser cookie preference without reading cookies.'],
  ['Referrer Information Viewer', 'Browser', 'Show the referrer origin only; never show its path or query.'],
  ['HTTPS Connection Checker', 'Browser', 'Report the current page protocol and secure-context flag.'],
  ['Browser Privacy Settings Assistant', 'Browser', 'Read practical browser privacy settings guidance.'],
  ['Digital Footprint Cleanup Checklist', 'Cleanup', 'Open the reversible, user-controlled cleanup guide.'],
  ['Local Privacy Report Generator', 'Cleanup', 'Run a local browser signal scan and download its JSON report.'],
  ['Local Scan Comparison', 'Cleanup', 'Compare two browser signal scans in this page session.'],
  ['Browser Information Viewer', 'Browser', 'Review browser-exposed device, language, and display information.'],
  ['Secure Random Password Generator', 'Passwords', 'Generate a password using Web Crypto in this tab.'],
  ['Secure Passphrase Generator', 'Passwords', 'Generate a multiword passphrase using Web Crypto.'],
  ['Local QR Code Generator', 'Utilities', 'Create and download a QR code in this browser.'],
  ['Personal Information Redaction Tool', 'Personal Data', 'Redact common email, IPv4, and phone patterns locally.'],
  ['Data Removal Request Generator', 'Personal Data', 'Draft a request locally; it is never submitted automatically.'],
] as const

function matchesTool(name: string, itemCategory: string, description: string, query: string, category: ToolCategory): boolean {
  const normalized = query.trim().toLowerCase()
  return (category === 'all' || category === itemCategory)
    && (!normalized || `${name} ${description}`.toLowerCase().includes(normalized))
}

async function copyText(value: string, setMessage: (message: string) => void) {
  try {
    await navigator.clipboard.writeText(value)
    setMessage('Copied to clipboard.')
  } catch {
    setMessage('Clipboard access is unavailable. Select and copy the text manually.')
  }
}

function downloadJson(filename: string, value: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function AdvancedTools({ query, category }: AdvancedToolsProps) {
  const [url, setUrl] = useState('')
  const [urlResult, setUrlResult] = useState<ReturnType<typeof inspectUrlParameters>>()
  const [scan, setScan] = useState<PrivacyScan>()
  const [baseline, setBaseline] = useState<PrivacyScan>()
  const [scanMessage, setScanMessage] = useState('')
  const [passwordLength, setPasswordLength] = useState(24)
  const [password, setPassword] = useState('')
  const [passphraseWords, setPassphraseWords] = useState(8)
  const [passphrase, setPassphrase] = useState('')
  const [qrInput, setQrInput] = useState('')
  const [qrImage, setQrImage] = useState('')
  const [qrError, setQrError] = useState('')
  const [privateText, setPrivateText] = useState('')
  const [redactedText, setRedactedText] = useState('')
  const [requestService, setRequestService] = useState('')
  const [requestData, setRequestData] = useState('')
  const [requestDraft, setRequestDraft] = useState('')
  const [message, setMessage] = useState('')
  const storageOutput = useRef<HTMLUListElement>(null)
  const filteredTools = useMemo(() => tools.filter(([name, itemCategory, description]) =>
    matchesTool(name, itemCategory, description, query, category)), [query, category])
  const hasExistingToolMatches = ['Tracking', 'Passwords', 'Images'].some((itemCategory) =>
    (category === 'all' || category === itemCategory) &&
    (!query.trim() || `${itemCategory === 'Tracking' ? 'tracking url cleaner' : itemCategory === 'Passwords' ? 'password strength estimator' : 'image metadata viewer remover'}`
      .includes(query.trim().toLowerCase())))

  async function runScan() {
    setScanMessage('Scanning browser signals locally…')
    try {
      const result = await runPrivacyScan()
      setScan(result)
      if (baseline) {
        const previous = new Map(baseline.checks.map((check) => [check.id, check.value]))
        const changed = result.checks.filter((check) => previous.get(check.id) !== check.value)
        setScanMessage(`Compared against the in-memory baseline: ${changed.length} of ${result.checks.length} signal values changed. This is a comparison, not a risk score.`)
      } else {
        setScanMessage('Scan complete. Save this in-memory result as a baseline, then scan again to compare.')
      }
    } catch {
      setScanMessage('The browser scan could not be completed. No device permission was requested.')
    }
  }

  function inspectStorage() {
    const target = storageOutput.current
    if (!target) return
    target.replaceChildren()
    try {
      const local = window.localStorage
      const session = window.sessionStorage
      const labels = [
        `Current SuwenBox origin: ${location.origin}`,
        `Local storage key names (${local.length}): ${Array.from({ length: local.length }, (_, index) => local.key(index)).filter((key): key is string => key !== null).join(', ') || 'none'}`,
        `Session storage key names (${session.length}): ${Array.from({ length: session.length }, (_, index) => session.key(index)).filter((key): key is string => key !== null).join(', ') || 'none'}`,
      ]
      for (const label of labels) {
        const item = document.createElement('li')
        item.textContent = label
        target.append(item)
      }
      void navigator.storage?.estimate().then((estimate) => {
        const item = document.createElement('li')
        item.textContent = `Approximate origin storage usage: ${estimate.usage ?? 'unavailable'} bytes of ${estimate.quota ?? 'unavailable'} bytes.`
        target.append(item)
      }).catch(() => setMessage('Storage quota estimate is unavailable in this browser.'))
    } catch {
      const item = document.createElement('li')
      item.textContent = 'This browser restricted storage inspection for the current origin.'
      target.append(item)
    }
  }

  async function generateQr() {
    setQrError('')
    setQrImage('')
    if (!qrInput.trim()) {
      setQrError('Enter text or a link to encode.')
      return
    }
    if (qrInput.length > 2000) {
      setQrError('QR input must be 2,000 characters or less.')
      return
    }
    try {
      setQrImage(await QRCode.toDataURL(qrInput, { errorCorrectionLevel: 'M', margin: 2, width: 256 }))
    } catch {
      setQrError('This input could not be encoded as a QR code.')
    }
  }

  const show = (name: string) => filteredTools.some(([itemName]) => itemName === name)
  const hasMatches = hasExistingToolMatches || filteredTools.length > 0

  return (
    <>
      <div className="tools-grid tools-grid--advanced">
        {show('URL Parameter Inspector') && <section className="tool-card" aria-labelledby="url-inspector-title">
          <div className="tool-title"><span className="tool-icon"><Icon name="external" size={19} /></span><div><h2 id="url-inspector-title">URL Parameter Inspector</h2><p>Inspect query parameter names and values. Input stays in this tab; avoid sharing sensitive links.</p></div></div>
          <label className="field-label" htmlFor="parameter-url">HTTP(S) URL</label>
          <input id="parameter-url" type="url" autoComplete="off" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.com/?utm_source=mail" />
          <div className="result-actions"><button className="button button--outline button--small" type="button" onClick={() => setUrlResult(inspectUrlParameters(url))}>Inspect parameters</button><button className="text-button" type="button" onClick={() => { setUrl(''); setUrlResult(undefined) }}>Reset</button></div>
          {urlResult?.error && <p className="error-message" role="alert">{urlResult.error}</p>}
          {urlResult?.parameters && <div className="tool-result"><strong>{urlResult.parameters.length} parameters</strong>{urlResult.parameters.length ? <ul>{urlResult.parameters.map(({ name, value }, index) => <li key={`${name}-${index}`}><code>{name}</code>: <code>{value || '(empty)'}</code></li>)}</ul> : <p>No query parameters found.</p>}</div>}
        </section>}

        {show('Browser Permission Inspector') && <section className="tool-card" aria-labelledby="permission-inspector-title">
          <div className="tool-title"><span className="tool-icon"><Icon name="shield" size={19} /></span><div><h2 id="permission-inspector-title">Browser Permission Inspector</h2><p>Read-only status queries; this never requests camera, microphone, or location access.</p></div></div>
          <button className="button button--outline button--small" type="button" onClick={() => void runScan()}>Inspect permission statuses</button>
          {scan?.checks.filter((item) => item.category === 'permissions').map((item) => <p className="tool-result" key={item.id}><strong>{item.label}:</strong> {item.value} · {item.status}</p>)}
          {scanMessage && <p className="privacy-caption" role="status">{scanMessage}</p>}
        </section>}

        {show('Current-Origin Storage Inspector') && <section className="tool-card" aria-labelledby="storage-inspector-title">
          <div className="tool-title"><span className="tool-icon"><Icon name="lock" size={19} /></span><div><h2 id="storage-inspector-title">Current-Origin Storage Inspector</h2><p>Shows key names and estimated usage for this SuwenBox website origin only; values are never read.</p></div></div>
          <button className="button button--outline button--small" type="button" onClick={inspectStorage}>Inspect this origin</button>
          <ul ref={storageOutput} className="tool-list" aria-live="polite" />
        </section>}

        {show('Cookie Preference Inspector') && <section className="tool-card" aria-labelledby="cookie-inspector-title">
          <div className="tool-title"><span className="tool-icon"><Icon name="lock" size={19} /></span><div><h2 id="cookie-inspector-title">Cookie Preference Inspector</h2><p>Read the browser preference only; cookie contents are never accessed.</p></div></div>
          <p className="tool-result"><strong>Cookies:</strong> {navigator.cookieEnabled ? 'Browser reports cookies enabled' : 'Browser reports cookies disabled'}</p>
          <p className="privacy-caption">This does not reveal third-party cookie access or whether an individual site stored cookies.</p>
        </section>}

        {show('Referrer Information Viewer') && <section className="tool-card" aria-labelledby="referrer-tool-title">
          <div className="tool-title"><span className="tool-icon"><Icon name="globe" size={19} /></span><div><h2 id="referrer-tool-title">Referrer Information Viewer</h2><p>Show only the referrer origin, never its path or query string.</p></div></div>
          <p className="tool-result"><strong>Referrer origin:</strong> {document.referrer ? (() => { try { return new URL(document.referrer).origin } catch { return 'Present, origin unavailable' } })() : 'Not exposed'}</p>
        </section>}

        {show('HTTPS Connection Checker') && <section className="tool-card" aria-labelledby="https-checker-title">
          <div className="tool-title"><span className="tool-icon"><Icon name="shield" size={19} /></span><div><h2 id="https-checker-title">HTTPS Connection Checker</h2><p>Checks only this page’s current protocol and secure-context flag.</p></div></div>
          <p className="tool-result"><strong>{location.protocol === 'https:' ? 'HTTPS' : location.protocol}</strong> · {window.isSecureContext ? 'Secure context' : 'Not a secure context'}</p>
          <p className="privacy-caption">This does not assess other connections or guarantee site security.</p>
        </section>}

        {show('Browser Privacy Settings Assistant') && <section className="tool-card" aria-labelledby="settings-assistant-title">
          <div className="tool-title"><span className="tool-icon"><Icon name="shield" size={19} /></span><div><h2 id="settings-assistant-title">Browser Privacy Settings Assistant</h2><p>Use your browser’s settings search to review these reversible options.</p></div></div>
          <ul><li>Search for third-party cookie controls and site data.</li><li>Review site permissions for camera, microphone, location, and notifications.</li><li>Enable built-in tracking protection and Global Privacy Control where available.</li><li>Review extensions and remove ones you no longer trust.</li></ul>
        </section>}

        {show('Digital Footprint Cleanup Checklist') && <section className="tool-card" aria-labelledby="cleanup-checklist-title">
          <div className="tool-title"><span className="tool-icon"><Icon name="check" size={19} /></span><div><h2 id="cleanup-checklist-title">Digital Footprint Cleanup Checklist</h2><p>Review an optional checklist; SuwenBox never changes account settings or submits deletion requests.</p></div></div>
          <a className="button button--outline button--small" href="/guide">Open cleanup guide</a>
        </section>}

        {show('Local Privacy Report Generator') && <section className="tool-card" aria-labelledby="report-generator-title">
          <div className="tool-title"><span className="tool-icon"><Icon name="download" size={19} /></span><div><h2 id="report-generator-title">Local Privacy Report Generator</h2><p>Generate and download a local report of browser-exposed signals.</p></div></div>
          <button className="button button--outline button--small" type="button" onClick={() => void runScan()}>Scan and prepare report</button>
          {scan && <div className="result-actions"><span>{scan.checks.length} checks · {new Date(scan.completedAt).toLocaleString()}</span><button className="button button--outline button--small" type="button" onClick={() => downloadJson(`suwenbox-privacy-report-${scan.completedAt.slice(0, 10)}.json`, { product: 'SuwenBox local privacy scan', generatedAt: scan.completedAt, checks: scan.checks })}>Download JSON</button><button className="text-button" type="button" onClick={() => setScan(undefined)}>Clear report</button></div>}
          <p className="privacy-caption" role="status">{scanMessage}</p>
        </section>}

        {show('Local Scan Comparison') && <section className="tool-card" aria-labelledby="scan-comparison-title">
          <div className="tool-title"><span className="tool-icon"><Icon name="scan" size={19} /></span><div><h2 id="scan-comparison-title">Local Scan Comparison</h2><p>Compare scan results in this page session only. No baseline is saved.</p></div></div>
          <div className="result-actions"><button className="button button--outline button--small" type="button" onClick={() => void runScan()}>Run comparison scan</button><button className="text-button" type="button" disabled={!scan} onClick={() => { setBaseline(scan); setScanMessage('Current scan is the in-memory baseline. Run another scan to compare.') }}>Set current scan as baseline</button><button className="text-button" type="button" onClick={() => { setBaseline(undefined); setScanMessage('Comparison baseline cleared.') }}>Clear baseline</button></div>
          <p className="privacy-caption" role="status">{scanMessage}</p>
        </section>}

        {show('Browser Information Viewer') && <section className="tool-card" aria-labelledby="browser-info-title">
          <div className="tool-title"><span className="tool-icon"><Icon name="globe" size={19} /></span><div><h2 id="browser-info-title">Browser Information Viewer</h2><p>Browser-visible values only; some fields may be generalized.</p></div></div>
          <ul className="tool-list">
            <li>User agent: {navigator.userAgent}</li>
            <li>Platform hint: {'userAgentData' in navigator ? String((navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? 'Not exposed') : navigator.platform || 'Not exposed'}</li>
            <li>Language: {navigator.language || 'Not exposed'}{navigator.languages?.length ? ` (${navigator.languages.join(', ')})` : ''}</li>
            <li>Display: {screen.width} × {screen.height} · ratio {window.devicePixelRatio}</li>
            <li>Time zone: {Intl.DateTimeFormat().resolvedOptions().timeZone || 'Not exposed'}</li>
          </ul>
        </section>}

        {show('Secure Random Password Generator') && <section className="tool-card" aria-labelledby="password-generator-title">
          <div className="tool-title"><span className="tool-icon"><Icon name="lock" size={19} /></span><div><h2 id="password-generator-title">Secure Random Password Generator</h2><p>Uses Web Crypto. Generated credentials remain only in this page’s memory.</p></div></div>
          <label className="field-label" htmlFor="password-length">Length (12–128)</label>
          <input id="password-length" type="number" min="12" max="128" value={passwordLength} onChange={(event) => setPasswordLength(Number(event.target.value))} />
          <button className="button button--outline button--small" type="button" onClick={() => { try { setPassword(generateSecurePassword(passwordLength, ['lowercase', 'uppercase', 'digits', 'symbols'])); setMessage('') } catch (error) { setMessage(error instanceof Error ? error.message : 'Password generation failed.') } }}>Generate password</button>
          {password && <div className="tool-result"><output className="clean-url">{password}</output><div className="result-actions"><button className="button button--outline button--small" type="button" onClick={() => void copyText(password, setMessage)}>Copy password</button><button className="text-button" type="button" onClick={() => setPassword('')}>Clear</button></div></div>}
        </section>}

        {show('Secure Passphrase Generator') && <section className="tool-card" aria-labelledby="passphrase-generator-title">
          <div className="tool-title"><span className="tool-icon"><Icon name="lock" size={19} /></span><div><h2 id="passphrase-generator-title">Secure Passphrase Generator</h2><p>Cryptographically random words from a bundled local word list. Longer phrases are stronger.</p></div></div>
          <label className="field-label" htmlFor="passphrase-word-count">Words (4–12; use 8 or more for stronger phrases)</label>
          <input id="passphrase-word-count" type="number" min="4" max="12" value={passphraseWords} onChange={(event) => setPassphraseWords(Number(event.target.value))} />
          <button className="button button--outline button--small" type="button" onClick={() => { try { setPassphrase(generateSecurePassphrase(passphraseWords)); setMessage('') } catch (error) { setMessage(error instanceof Error ? error.message : 'Passphrase generation failed.') } }}>Generate passphrase</button>
          {passphrase && <div className="tool-result"><output className="clean-url">{passphrase}</output><div className="result-actions"><button className="button button--outline button--small" type="button" onClick={() => void copyText(passphrase, setMessage)}>Copy passphrase</button><button className="text-button" type="button" onClick={() => setPassphrase('')}>Clear</button></div></div>}
        </section>}

        {show('Local QR Code Generator') && <section className="tool-card" aria-labelledby="qr-tool-title">
          <div className="tool-title"><span className="tool-icon"><Icon name="scan" size={19} /></span><div><h2 id="qr-tool-title">Local QR Code Generator</h2><p>Text is encoded locally and never uploaded. Avoid sensitive personal data.</p></div></div>
          <label className="field-label" htmlFor="qr-input">Text or URL (up to 2,000 characters)</label>
          <textarea id="qr-input" maxLength={2000} value={qrInput} onChange={(event) => setQrInput(event.target.value)} />
          <button className="button button--outline button--small" type="button" onClick={() => void generateQr()}>Generate QR code</button>
          {qrError && <p className="error-message" role="alert">{qrError}</p>}
          {qrImage && <div className="tool-result"><img className="qr-output" src={qrImage} alt="Locally generated QR code" /><div className="result-actions"><a className="button button--outline button--small" href={qrImage} download="suwenbox-qr.png">Download PNG</a><button className="text-button" type="button" onClick={() => { setQrImage(''); setQrInput('') }}>Reset</button></div></div>}
        </section>}

        {show('Personal Information Redaction Tool') && <section className="tool-card" aria-labelledby="redaction-tool-title">
          <div className="tool-title"><span className="tool-icon"><Icon name="lock" size={19} /></span><div><h2 id="redaction-tool-title">Personal Information Redaction Tool</h2><p>Redacts common email, IPv4, and phone patterns locally; always review the output.</p></div></div>
          <label className="field-label" htmlFor="redaction-input">Text to redact</label>
          <textarea id="redaction-input" value={privateText} onChange={(event) => setPrivateText(event.target.value)} />
          <div className="result-actions"><button className="button button--outline button--small" type="button" onClick={() => setRedactedText(redactPersonalText(privateText).redacted)}>Redact locally</button><button className="text-button" type="button" onClick={() => { setPrivateText(''); setRedactedText('') }}>Reset</button></div>
          {redactedText && <div className="tool-result"><output className="clean-url">{redactedText}</output><button className="button button--outline button--small" type="button" onClick={() => void copyText(redactedText, setMessage)}>Copy redacted text</button></div>}
        </section>}

        {show('Data Removal Request Generator') && <section className="tool-card" aria-labelledby="removal-request-title">
          <div className="tool-title"><span className="tool-icon"><Icon name="external" size={19} /></span><div><h2 id="removal-request-title">Data Removal Request Generator</h2><p>Creates an unsent text draft. Do not enter account credentials or sensitive identifiers.</p></div></div>
          <label className="field-label" htmlFor="request-service">Service name</label>
          <input id="request-service" maxLength={120} value={requestService} onChange={(event) => setRequestService(event.target.value)} />
          <label className="field-label" htmlFor="request-data">Data request (up to 500 characters)</label>
          <textarea id="request-data" maxLength={500} value={requestData} onChange={(event) => setRequestData(event.target.value)} />
          <div className="result-actions"><button className="button button--outline button--small" type="button" onClick={() => { try { setRequestDraft(createDataRemovalRequest(requestService, requestData)); setMessage('') } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not create request.') } }}>Generate unsent draft</button><button className="text-button" type="button" onClick={() => { setRequestService(''); setRequestData(''); setRequestDraft('') }}>Reset</button></div>
          {requestDraft && <div className="tool-result"><pre className="clean-url">{requestDraft}</pre><button className="button button--outline button--small" type="button" onClick={() => void copyText(requestDraft, setMessage)}>Copy draft</button></div>}
        </section>}
      </div>
      {message && <p className="privacy-caption" role="status">{message}</p>}
      {!hasMatches && <p className="scan-empty">No tools match this search and category.</p>}
      {filteredTools.length > 0 && <p className="tool-count" aria-live="polite">{filteredTools.length} searchable tools shown. Browser cleanup and tracker inspection require the optional extension.</p>}
    </>
  )
}
