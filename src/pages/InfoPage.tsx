import { Link, useLocation } from 'react-router-dom'
import Icon from '../components/Icon'

interface PageCopy {
  eyebrow: string
  title: string
  description: string
  sections: Array<{ title: string; body: string }>
}

const pages: Record<string, PageCopy> = {
  '/privacy-shield': {
    eyebrow: 'OPTIONAL BROWSER EXTENSION',
    title: 'SuwenBox Privacy Shield',
    description: 'A user-triggered browser companion for local resource inspection, time-limited live observation, optional cleanup, and opt-in tracker blocking.',
    sections: [
      { title: 'Resource report', body: 'Scan an HTTP(S) tab only after you press the scan button. The extension reduces resource URLs to hostnames in the page before returning them to the extension report.' },
      { title: 'Live Scan', body: 'Select 30 seconds, 60 seconds, 2 minutes, or 5 minutes in the extension popup. The live observer uses Resource Timing and PerformanceObserver for that authorized tab only, separates loaded baseline resources from new events, and stops on user action, timeout, tab close, report close, or origin change. Logs remain in memory unless you export them.' },
      { title: 'Optional controls', body: 'Website cleanup requires an additional permission and per-action confirmation. Tracker blocking is off by default, uses local rules, may break websites, and can be disabled in the extension popup.' },
      { title: 'Limitations', body: 'A domain match is not proof that information was collected. The tracker list is incomplete, and local cleanup cannot erase data held by external companies.' },
    ],
  },
  '/tracker-inspector': {
    eyebrow: 'EXTENSION-ONLY FEATURE',
    title: 'Current-tab tracker inspector',
    description: 'The public website cannot inspect other tabs. Install the optional extension to start a local scan on a selected page.',
    sections: [
      { title: 'What the extension sees', body: 'Resource Timing entries and page resource references are reduced to hostnames. A Live Scan additionally observes new PerformanceObserver entries on one user-authorized tab for a selected duration. Reports summarize counts, resource types, tracker categories, and potential small image resources.' },
      { title: 'What it does not see', body: 'Credentials, form content, page text, cookie values, request bodies, authentication headers, or complete sensitive resource URLs are not included in extension reports. Resource Timing is not a complete network request capture.' },
    ],
  },
  '/cleanup': {
    eyebrow: 'USER-CONTROLLED ACTIONS',
    title: 'Privacy cleanup center',
    description: 'Review browser settings and choose carefully before removing site data. SuwenBox never clears data automatically.',
    sections: [
      { title: 'Extension cleanup', body: 'The extension can request optional browsing-data and exact-site access permissions when you activate cleanup. Every data type starts unchecked. You must confirm the exact origin and selected categories before removal.' },
      { title: 'Consequences', body: 'Removing cookies can log you out and affect related subdomains. Clearing site data may remove unsaved local state. Saved passwords, bookmarks, and browsing history are not included.' },
      { title: 'External retention', body: 'Clearing local browser data cannot delete information already retained by websites, advertising companies, or other organizations.' },
    ],
  },
  '/faq': {
    eyebrow: 'COMMON QUESTIONS',
    title: 'Frequently asked questions',
    description: 'SuwenBox explains a limited set of browser-visible signals and local controls.',
    sections: [
      { title: 'Does a scan identify me?', body: 'No. It reports browser-exposed characteristics. It does not create a persistent fingerprint identifier, calculate a risk score, or send results to a server.' },
      { title: 'Does blocking guarantee privacy?', body: 'No. Optional locally bundled rules cover only a subset of tracker domains and can cause website compatibility issues. No blocked-request count is reported.' },
      { title: 'Can SuwenBox delete my internet footprint?', body: 'No. Local cleanup can affect selected browser data only. It cannot access ISP records or private company databases, and cannot erase information held by external companies.' },
    ],
  },
  '/about': {
    eyebrow: 'ABOUT THE PROJECT',
    title: 'Privacy tools, without another tracker',
    description: 'SuwenBox is a free, local-first browser privacy education project.',
    sections: [
      { title: 'Design principles', body: 'No account system, analytics, telemetry, paid API, or hidden browsing monitor. Browser signals and entered tool data stay on your device.' },
      { title: 'Honest limitations', body: 'Browser APIs vary, classifications can be incomplete, and local observations cannot prove what third parties retained.' },
    ],
  },
  '/privacy': {
    eyebrow: 'DATA HANDLING',
    title: 'Privacy policy',
    description: 'The website is static and does not send application scan results, password inputs, or uploaded images to SuwenBox.',
    sections: [
      { title: 'Website', body: 'Scan results and checklist state remain in page memory unless you explicitly download or save an available local report. Images and text tools are processed in this browser.' },
      { title: 'Extension', body: 'Extension scans are user-initiated. Optional report history is disabled by default. When enabled, minimized domain summaries stay in local extension storage for a configurable retention period.' },
      { title: 'Cleanup', body: 'Optional site cleanup requires explicit permissions and confirmation. It affects browser-local data only and cannot erase external company records.' },
    ],
  },
  '/terms': {
    eyebrow: 'USE AND LIMITATIONS',
    title: 'Terms of use',
    description: 'SuwenBox provides local privacy education and browser tools without guarantees of anonymity, security, or complete tracker detection.',
    sections: [
      { title: 'Informational output', body: 'Browser scans, password estimates, tracker classifications, and cleanup instructions are informational. Verify important findings and review the effect of a cleanup before confirming.' },
      { title: 'Your actions', body: 'You control when scans, downloads, cleanup, and optional blocking run. You are responsible for reviewing local outputs and for deciding whether to change your browser or account settings.' },
      { title: 'Third-party services', body: 'SuwenBox cannot control external service policies or guarantee that external data is removed after you submit a request.' },
    ],
  },
  '/contact': {
    eyebrow: 'PROJECT SUPPORT',
    title: 'Contact SuwenBox',
    description: 'Report a website issue or request a privacy/security improvement through the project repository.',
    sections: [
      { title: 'Before reporting', body: 'Do not include passwords, authentication tokens, private browsing data, or complete sensitive URLs in public reports.' },
      { title: 'Security issues', body: 'Use GitHub’s private vulnerability reporting feature for suspected security issues rather than filing public reproduction details.' },
    ],
  },
}

export default function InfoPage() {
  const { pathname } = useLocation()
  const page = pages[pathname] ?? pages['/faq']
  return (
    <main className="guide-page" id="main">
      <div className="page-heading">
        <div><p className="eyebrow">{page.eyebrow}</p><h1>{page.title}</h1><p>{page.description}</p></div>
      </div>
      <section className="guide-section">
        {page.sections.map((section) => <article className="info-section" key={section.title}><h2>{section.title}</h2><p>{section.body}</p></article>)}
        {pathname === '/contact' && <a className="button button--outline" href="https://github.com/Adarsh-76/suwenbox/issues" target="_blank" rel="noreferrer">Open SuwenBox GitHub issues <Icon name="external" size={16} /></a>}
        <div className="result-actions"><Link className="button button--outline button--small" to="/extension">Browser extension</Link><Link className="button button--outline button--small" to="/tools">Privacy tools</Link></div>
      </section>
    </main>
  )
}
