import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon'
import PrivacyDisclosureDialog from '../components/PrivacyDisclosureDialog'
import { parseVersionMetadata, type ExtensionVersionMetadata } from '../../extension/src/update'

type LoadState = 'loading' | 'ready' | 'offline' | 'invalid'

export default function UpdatesPage() {
  const [metadata, setMetadata] = useState<ExtensionVersionMetadata | null>(null)
  const [state, setState] = useState<LoadState>('loading')
  const [copied, setCopied] = useState(false)
  const [copyMessage, setCopyMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    let disposed = false
    const timeout = window.setTimeout(() => controller.abort(), 10_000)
    fetch('/extension-version.json', { cache: 'no-store', credentials: 'omit', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('offline')
        const parsed = parseVersionMetadata(await response.json())
        if (!parsed) {
          setState('invalid')
          return
        }
        setMetadata(parsed)
        setState('ready')
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          if (!disposed) setState('offline')
          return
        }
        setState('offline')
      })
      .finally(() => {
        window.clearTimeout(timeout)
      })
    return () => {
      disposed = true
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [])

  async function copyChecksum() {
    if (!metadata) return
    try {
      await navigator.clipboard.writeText(metadata.sha256)
      setCopied(true)
      setCopyMessage('Checksum copied to clipboard.')
    } catch {
      setCopied(false)
      setCopyMessage('Clipboard access is unavailable; select and copy the checksum text.')
    }
  }

  return (
    <main className="updates-page" id="main">
      <div className="page-heading">
        <div>
          <p className="eyebrow">RELEASES · SUWENBOX PRIVACY SHIELD</p>
          <h1>Extension update center</h1>
          <p>Current version, published archive checksum, release notes, and installation guidance for the locally distributed extension.</p>
        </div>
        <PrivacyDisclosureDialog />
        {metadata && <a className="button button--primary" href={metadata.downloadUrl} download><Icon name="download" size={17} /> Download v{metadata.version}</a>}
      </div>

      {state === 'loading' && <p className="update-state" role="status">Loading release metadata without using a cached copy…</p>}
      {state === 'offline' && <p className="update-state" role="status">Release details could not be loaded. Check your connection and reload this page.</p>}
      {state === 'invalid' && <p className="update-state" role="alert">The release metadata did not pass validation. Do not use a download link until valid metadata is available.</p>}

      {metadata && (
        <>
          <section className="guide-section update-release" aria-labelledby="latest-release-heading">
            <div className="card-heading"><div><p className="eyebrow">LATEST RELEASE</p><h2 id="latest-release-heading">Version {metadata.version}</h2></div><span className="release-date">{metadata.releaseDate}</span></div>
            <p className="update-generated">Metadata generated {new Date(metadata.generatedAt).toLocaleString()} · Published archive SHA-256: compare against the downloaded file before installation.</p>
            <h3>What’s changed</h3>
            <ul>{metadata.changelog.map((line) => <li key={line}>{line}</li>)}</ul>
            <div className="checksum-row">
              <div><strong>SHA-256</strong><code>{metadata.sha256}</code></div>
              <button className="button button--outline button--small" type="button" onClick={copyChecksum}>{copied ? 'Copied' : 'Copy checksum'}</button>
            </div>
            <p className="update-generated" role="status" aria-live="polite">{copyMessage}</p>
            <p className="update-generated">Verify locally with <code>sha256sum suwenbox-privacy-shield.zip</code> (Linux/macOS) or <code>Get-FileHash .\suwenbox-privacy-shield.zip -Algorithm SHA256</code> (PowerShell).</p>
            <p className="update-generated">Download: <a href={metadata.downloadUrl} download>{metadata.downloadUrl}</a></p>
          </section>

          <section className="guide-section" aria-labelledby="history-heading">
            <div className="card-heading"><div><p className="eyebrow">RELEASE HISTORY</p><h2 id="history-heading">Previous versions</h2></div></div>
            <div className="release-history">
              {metadata.releases.map((release) => (
                <article className="release-entry" key={release.version}>
                  <div><h3>v{release.version}</h3><time dateTime={release.releaseDate}>{release.releaseDate}</time></div>
                  <ul>{release.changelog.map((line) => <li key={line}>{line}</li>)}</ul>
                </article>
              ))}
            </div>
          </section>

          <section className="guide-section" id="installation" aria-labelledby="install-heading">
            <div className="card-heading"><div><p className="eyebrow">INSTALLATION</p><h2 id="install-heading">Update the unpacked extension</h2></div></div>
            <ol className="update-install-steps">
              <li>Download the ZIP and extract its contents to a local folder.</li>
              <li>Open <code>chrome://extensions</code>, <code>edge://extensions</code>, or <code>brave://extensions</code>.</li>
              <li>Replace the old extracted files with the new package contents, then select Reload on the SuwenBox extension card. If you use a different folder, remove the old unpacked extension and load the new folder.</li>
              <li>Verify the displayed extension version is {metadata.version}. No website or extension can silently replace an unpacked installation.</li>
            </ol>
            <p className="update-caveat">Chrome Web Store and Microsoft Edge Add-ons distribution are not yet configured. After publication, browser-managed store updates should be used instead of this manual ZIP workflow.</p>
            <div className="browser-compatibility"><strong>Compatibility</strong><span>Chromium Manifest V3 browsers: Google Chrome, Microsoft Edge, and Brave. Install from this ZIP using developer mode; this is not an official store listing.</span></div>
          </section>
        </>
      )}
      <div className="result-actions"><Link className="button button--outline button--small" to="/extension">Extension installation overview</Link></div>
    </main>
  )
}
