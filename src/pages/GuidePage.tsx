import { useState } from 'react'
import Icon from '../components/Icon'

const cleanupItems = [
  'Review browser extensions and remove ones you no longer trust.',
  'Clear cookies and site data for sites you no longer use.',
  'Review saved passwords and remove old or duplicate credentials.',
  'Check app and browser permissions for camera, microphone, location, and notifications.',
  'Review public social profiles, old posts, and audience visibility.',
  'Search your email for old account welcome messages and unused subscriptions.',
  'Enable a unique password and multi-factor authentication on important accounts.',
]

const accountSteps = [
  ['Find the official controls', 'Open the service’s official privacy or account settings. Avoid third-party deletion offers that ask for your password.'],
  ['Save what you need', 'Download records, photos, contacts, invoices, or other information you want to keep before requesting deletion.'],
  ['Review connected access', 'Revoke connected apps, active sessions, and sign-in integrations you no longer use.'],
  ['Read the service policy', 'Check what will be deleted, what may be retained by law, cancellation terms, and the expected processing period.'],
  ['Submit and keep proof', 'Use the service’s own deletion flow, keep the confirmation, and follow up through official support if needed.'],
]

export default function GuidePage() {
  const [checked, setChecked] = useState<boolean[]>(cleanupItems.map(() => false))

  function toggle(index: number) {
    setChecked((items) => items.map((item, itemIndex) => itemIndex === index ? !item : item))
  }

  return (
    <main className="guide-page" id="main">
      <div className="page-heading">
        <div><p className="eyebrow">YOUR PRIVACY, YOUR PACE</p><h1>A practical privacy guide</h1><p>Small, reversible steps to reduce unnecessary exposure. Nothing here changes your settings for you.</p></div>
      </div>
      <section className="guide-section">
        <div className="card-heading"><div><p className="eyebrow">BROWSER SETTINGS</p><h2>Start with the browser you use</h2></div></div>
        <p className="guide-intro">Menu names change across versions. Use your browser’s Settings search and look for these sections; SuwenBox cannot open private settings pages or change them for you.</p>
        <div className="browser-guide-grid">
          {[
            ['Chrome / Chromium', 'Privacy and security → Third-party cookies, Site settings, and Clear browsing data. Review ad privacy controls where available.'],
            ['Firefox', 'Privacy & Security → Enhanced Tracking Protection, Cookies and Site Data, Permissions, and Do Not Track settings.'],
            ['Safari', 'Privacy → Prevent cross-site tracking and Manage Website Data. Review per-site camera, microphone, and location access.'],
            ['Microsoft Edge', 'Privacy, search, and services → Tracking prevention, Clear browsing data, and Site permissions.'],
          ].map(([browser, details]) => <article className="browser-guide" key={browser}><span className="guide-check"><Icon name="globe" size={17} /></span><div><h3>{browser}</h3><p>{details}</p></div></article>)}
        </div>
        <p className="guide-caveat"><Icon name="shield" size={16} /> Private browsing mainly limits what is retained on your device after the session. It does not make you invisible to websites, networks, or your internet provider.</p>
      </section>

      <section className="guide-section checklist-section">
        <div className="card-heading"><div><p className="eyebrow">NO AUTOMATIC CLEANUP</p><h2>Your digital footprint checklist</h2><p>Progress is stored only in this page’s memory and resets when you leave.</p></div><span className="count-badge">{checked.filter(Boolean).length}/{cleanupItems.length}</span></div>
        <div className="checklist">
          {cleanupItems.map((item, index) => (
            <label className={`checklist-row${checked[index] ? ' checklist-row--done' : ''}`} key={item}>
              <input type="checkbox" checked={checked[index]} onChange={() => toggle(index)} />
              <span className="custom-check" aria-hidden="true"><Icon name="check" size={14} /></span>
              <span>{item}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="guide-section account-section">
        <div className="card-heading"><div><p className="eyebrow">ACCOUNT DELETION</p><h2>Close accounts thoughtfully</h2><p>Use the provider’s official process. This guide never submits a request or deletes anything.</p></div></div>
        <div className="account-steps">{accountSteps.map(([title, detail], index) => <article className="account-step" key={title}><span>{index + 1}</span><div><h3>{title}</h3><p>{detail}</p></div></article>)}</div>
        <p className="guide-caveat"><Icon name="lock" size={16} /> Deletion rights and retention rules depend on the service and your location. Contact the service’s official privacy team or a qualified adviser for your specific situation.</p>
      </section>
    </main>
  )
}
