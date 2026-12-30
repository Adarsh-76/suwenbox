import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon'
import Logo from '../components/Logo'
import SignalArt from './SignalArt'
import './cinema.css'

const menuLinks = [
  ['/dashboard', 'Privacy scan'],
  ['/tools', 'Privacy tools'],
  ['/guide', 'Privacy guide'],
  ['/extension', 'Browser extension'],
  ['/updates', 'Extension updates'],
  ['/about', 'About SuwenBox'],
]
const footerLinks = [
  ['/faq', 'FAQ'],
  ['/contact', 'Contact'],
  ['/terms', 'Terms'],
  ['/privacy', 'Privacy policy'],
]

export default function LandingPage({
  light,
  toggleTheme,
}: {
  light: boolean
  toggleTheme: () => void
}) {
  const menu = useRef<HTMLDialogElement>(null)
  const root = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          entry.target.classList.add('arrived')
          observer.unobserve(entry.target)
        }
    })
    root.current?.querySelectorAll('.sb-reveal').forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])
  return (
    <main id="main" className="cinema" ref={root}>
      <header className="sb-bar">
        <a className="brand" href="#main">
          <Logo size={34} /> SuwenBox
        </a>
        <nav>
          <a href="#how-it-works">How it works</a>
          <Link to="/tools">Privacy tools</Link>
          <Link to="/extension">Extension</Link>
        </nav>
        <button onClick={toggleTheme} aria-label={light ? 'Use dark theme' : 'Use light theme'}>
          <Icon name={light ? 'moon' : 'sun'} size={20} />
        </button>
        <button
          className="sb-menu"
          aria-haspopup="dialog"
          onClick={() => menu.current?.showModal()}
        >
          Menu <Icon name="menu" size={19} />
        </button>
      </header>
      <dialog ref={menu} aria-label="Explore SuwenBox">
        <button aria-label="Close menu" onClick={() => menu.current?.close()}>
          <Icon name="x" />
        </button>
        <nav>
          {menuLinks.map(([url, label]) => (
            <Link key={url} to={url}>
              {label}
              <Icon name="arrow" />
            </Link>
          ))}
        </nav>
      </dialog>
      <div className="sb-story">
        <div className="sb-visual">
          <SignalArt light={light} />
        </div>
        <section className="sb-first">
          <div className="sb-copy">
            <div className="sb-tag">
              <span className="status-dot" /> Browser privacy check
            </div>
            <h1>
              Your digital life.
              <br />
              <em>Your control.</em>
            </h1>
            <p>
              See what your browser reveals about you and learn how to leave a smaller digital
              footprint.
            </p>
            <div className="sb-actions">
              <Link className="sb-cta" to="/dashboard">
                Start privacy scan <Icon name="arrow" size={20} />
              </Link>
              <a href="#how-it-works">
                How it works <Icon name="arrow" size={17} />
              </a>
            </div>
          </div>
          <div className="sb-bottom">
            <a href="#how-it-works">
              <Icon name="arrow" size={18} /> Scroll to explore
            </a>
            <span>
              <Icon name="lock" size={16} /> Scan runs on this device
            </span>
          </div>
        </section>
        <section id="how-it-works">
          <div className="sb-reveal">
            <div className="sb-tag">01 / How it works</div>
            <h2>
              Small details.
              <br />
              <em>A distinct pattern.</em>
            </h2>
            <p>
              Your screen size, language and time zone are ordinary details. Together, they can make
              your browser easier to recognize.
            </p>
            <p>
              Start a scan to see which signals this page can read. Then use the privacy guide to
              decide what to change.
            </p>
            <Link className="sb-link" to="/guide">
              Read the privacy guide <Icon name="arrow" size={18} />
            </Link>
          </div>
        </section>
      </div>
      <section className="sb-panel sb-reveal">
        <div>
          <div className="sb-tag">02 / Privacy tools</div>
          <h2>
            Choose your
            <br />
            <em>next step.</em>
          </h2>
        </div>
        <nav>
          {[
            ['/tools', 'Explore privacy tools'],
            ['/tracker-inspector', 'Inspect trackers'],
            ['/cleanup', 'Review cleanup options'],
          ].map(([url, label]) => (
            <Link key={url} to={url}>
              {label}
              <Icon name="arrow" />
            </Link>
          ))}
        </nav>
      </section>
      <section className="sb-panel sb-shield sb-reveal">
        <div className="sb-orbit" aria-hidden="true">
          <Icon name="shield" size={142} />
        </div>
        <div>
          <div className="sb-tag">03 / Browser extension</div>
          <h2>
            SuwenBox
            <br />
            <em>Privacy Shield.</em>
          </h2>
          <p>
            Turn on tracker blocking across supported websites. Choose which categories to block and
            pause protection for individual sites.
          </p>
          <Link className="sb-cta" to="/extension">
            Explore the extension <Icon name="arrow" size={19} />
          </Link>
        </div>
      </section>
      <section className="sb-panel sb-limit sb-reveal">
        <h2>
          What stays
          <br />
          <em>out of view?</em>
        </h2>
        <p>
          The website scan only checks what your browser shares with this page. It can’t see your
          ISP records, private browsing history, third-party cookies or activity on other websites.
        </p>
      </section>
      <footer>
        <a href="#main" className="brand">
          <Logo /> SuwenBox
        </a>
        {footerLinks.map(([url, label]) => (
          <Link key={url} to={url}>
            {label}
          </Link>
        ))}
      </footer>
    </main>
  )
}
