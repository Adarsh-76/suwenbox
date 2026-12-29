import Icon from '../components/Icon'

const steps = [
  ['Download the ZIP', 'Save the extension package from this page and extract the downloaded archive.'],
  ['Open extension management', 'Visit chrome://extensions/, edge://extensions/, or brave://extensions/ in your browser.'],
  ['Load the unpacked extension', 'Enable Developer mode, choose Load unpacked, then select the extracted folder containing manifest.json.'],
  ['Pin SuwenBox', 'Pin the extension from your browser toolbar. Open it on a website and start a scan when you choose.'],
]

export default function ExtensionPage() {
  return (
    <main className="extension-page" id="main">
      <div className="page-heading">
        <div>
          <p className="eyebrow">OPTIONAL BROWSER COMPANION</p>
          <h1>SuwenBox Privacy Shield</h1>
          <p>Review resource hostnames on the active tab with a scan you start yourself.</p>
        </div>
        <a className="button button--primary" href="/downloads/suwenbox-privacy-shield.zip" download>
          <Icon name="download" size={17} /> Download extension ZIP
        </a>
      </div>

      <section className="guide-section">
        <div className="card-heading"><div><p className="eyebrow">BETA · UNPUBLISHED</p><h2>Install in Chrome, Edge, or Brave</h2></div></div>
        <p className="guide-intro">This locally built Manifest V3 extension is not published in any browser store. Review the source and permissions before loading it.</p>
        <div className="account-steps">
          {steps.map(([title, detail], index) => (
            <article className="account-step" key={title}><span>{index + 1}</span><div><h3>{title}</h3><p>{detail}</p></div></article>
          ))}
        </div>
      </section>

      <section className="guide-section extension-details">
        <div className="card-heading"><div><p className="eyebrow">PERMISSIONS &amp; LIMITATIONS</p><h2>What the extension can access</h2></div></div>
        <div className="browser-guide-grid">
          <article className="browser-guide"><span className="guide-check"><Icon name="scan" size={17} /></span><div><h3>activeTab + scripting</h3><p>Used only after you press Scan. The extension reads resource timing entries and resource element references in the active HTTP(S) tab. It does not capture request bodies, credentials, cookies, page text, or full URLs in its report.</p></div></article>
          <article className="browser-guide"><span className="guide-check"><Icon name="lock" size={17} /></span><div><h3>storage</h3><p>A temporary report is held in extension session storage to open the detailed report. Persistent report storage is opt-in and keeps one minimized domain-level report locally. Clear it from the popup at any time.</p></div></article>
        </div>
        <p className="guide-caveat">Host matching compares exact hostnames; subdomains may appear separately. Known tracker results use a small bundled list of domain patterns, so matches can be incomplete and are not proof of tracking. Resource observations cannot establish what data was collected or retained. The extension does not block requests or clean website data.</p>
      </section>
      <p className="limitations-note"><Icon name="shield" size={16} /> Browser extension pages, internal browser pages, and other restricted tabs cannot be scanned. No browsing history, host permissions, remote code, network telemetry, or background monitoring is used.</p>
    </main>
  )
}
