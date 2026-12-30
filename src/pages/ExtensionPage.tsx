import Icon from '../components/Icon'
import { Link } from 'react-router-dom'

const steps = [
  ['Download the ZIP', 'Save the extension package from this page and extract the downloaded archive.'],
  ['Open extension management', 'Visit chrome://extensions/, edge://extensions/, or brave://extensions/ in your browser.'],
  ['Load the unpacked extension', 'Enable Developer mode, choose Load unpacked, then select the extracted folder containing manifest.json.'],
  ['Pin SuwenBox', 'Pin the extension from your browser toolbar. Start a quick scan or choose a live observation duration on a regular website tab.'],
]

export default function ExtensionPage() {
  return (
    <main className="extension-page" id="main">
      <div className="page-heading">
        <div>
          <p className="eyebrow">OPTIONAL BROWSER COMPANION</p>
          <h1>SuwenBox Privacy Shield</h1>
          <p>Review resource hostnames on the active tab with a scan you start yourself, or observe new resource timing entries during a short live session.</p>
        </div>
        <a className="button button--primary" href="/downloads/suwenbox-privacy-shield.zip" download>
          <Icon name="download" size={17} /> Download extension ZIP
        </a>
      </div>
      <p className="update-center-link"><Link to="/updates">View release notes, checksum, and update instructions <Icon name="external" size={15} /></Link></p>

      <section className="guide-section">
        <div className="card-heading"><div><p className="eyebrow">BETA · UNPUBLISHED</p><h2>Install in Chrome, Edge, or Brave</h2></div></div>
        <p className="guide-intro">This locally built Manifest V3 extension is not published in any browser store. Review the source and permissions before loading it. Unpacked copies do not update silently; use the update center for version checks and manual installation instructions.</p>
        <div className="account-steps">
          {steps.map(([title, detail], index) => (
            <article className="account-step" key={title}><span>{index + 1}</span><div><h3>{title}</h3><p>{detail}</p></div></article>
          ))}
        </div>
      </section>

      <section className="guide-section extension-details">
        <div className="card-heading"><div><p className="eyebrow">PERMISSIONS &amp; LIMITATIONS</p><h2>What the extension can access</h2></div></div>
        <div className="browser-guide-grid">
          <article className="browser-guide"><span className="guide-check"><Icon name="scan" size={17} /></span><div><h3>activeTab + scripting</h3><p>Used after you choose a scan. Live mode observes Resource Timing and PerformanceObserver events in the selected tab for 30 seconds, 60 seconds, 2 minutes, or 5 minutes, and stops on cancellation, expiration, tab close, report close, or origin change. Results retain hostnames and types, not complete URLs, request bodies, credentials, cookies, or page text.</p></div></article>
          <article className="browser-guide"><span className="guide-check"><Icon name="lock" size={17} /></span><div><h3>storage</h3><p>A temporary authorization handoff is removed when the live dashboard starts or closes. Live event logs remain in memory and are not saved automatically. Optional scan history can hold up to 50 minimized domain reports with a selected retention period.</p></div></article>
          <article className="browser-guide"><span className="guide-check"><Icon name="shield" size={17} /></span><div><h3>Optional site controls</h3><p>Cache/cookie/site-data cleanup and declarativeNetRequest blocking are separate optional features and require user activation. They are not required for live monitoring. No additional permissions were added for Live Scan.</p></div></article>
          <article className="browser-guide"><span className="guide-check"><Icon name="external" size={17} /></span><div><h3>Optional update checks</h3><p>Checks are off by default. When enabled, the extension requests permission to fetch only public SuwenBox release metadata once per day. Manual checks are also available. The request excludes credentials, scan reports, and browsing details. Unpacked copies require a manual download and reload.</p></div></article>
        </div>
        <p className="guide-caveat">Known tracker results use an incomplete local dataset and are not proof of tracking. Resource Timing and PerformanceObserver do not expose every network request. The website’s Deep Audit can inspect only the SuwenBox page itself; use the extension to observe a selected browser tab.</p>
      </section>
      <p className="limitations-note"><Icon name="shield" size={16} /> Browser extension pages, internal browser pages, and other restricted tabs cannot be scanned. Live monitoring reuses `activeTab`, `scripting`, and `storage`; no browsing-history permission, remote code, network telemetry, or background browsing monitoring is used. The update service worker runs metadata checks only when requested or explicitly enabled.</p>
    </main>
  )
}
