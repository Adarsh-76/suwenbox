import { lazy, Suspense, useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon'
import Logo from '../components/Logo'
import PrivacyPreview from './PrivacyPreview'
import ExtensionDemo from './ExtensionDemo'
import './cinema.css'

const SignalArt = lazy(() => import('./SignalArt'))
const menuLinks = [
  ['/dashboard', 'Privacy scan'],
  ['/tools', 'Privacy tools'],
  ['/guide', 'Privacy guide'],
  ['/extension', 'Browser extension'],
  ['/updates', 'Extension updates'],
  ['/about', 'About SuwenBox'],
]
const chapters = [
  ['#main', 'Your footprint'],
  ['#how-it-works', 'The connected world'],
  ['#connections', 'The invisible network'],
  ['#protection', 'Take back control'],
  ['#scan', 'See for yourself'],
]
function magnetic(event: PointerEvent<HTMLAnchorElement>) {
  if (event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches)
    return
  const rect = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.translate = `${(event.clientX - rect.left - rect.width / 2) * 0.1}px ${(event.clientY - rect.top - rect.height / 2) * 0.16}px`
}
export default function LandingPage({
  light,
  toggleTheme,
}: {
  light: boolean
  toggleTheme: () => void
}) {
  const menu = useRef<HTMLDialogElement>(null)
  const root = useRef<HTMLElement>(null)
  const skip = useRef(false)
  const [intro, setIntro] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const finishIntro = useCallback(() => setIntro(false), [])
  useEffect(() => {
    let dispose = () => {}
    let cancelled = false
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    async function animate() {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([
        import('gsap'),
        import('gsap/ScrollTrigger'),
      ])
      if (cancelled) return
      gsap.registerPlugin(ScrollTrigger)
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.utils.toArray<HTMLElement>('.sb-reveal', root.current).forEach((element) => {
          gsap.fromTo(
            element,
            { y: 35, opacity: 0.25 },
            {
              y: 0,
              opacity: 1,
              ease: 'none',
              scrollTrigger: { trigger: element, start: 'top 94%', end: 'top 65%', scrub: 0.5 },
            },
          )
        })
      })
      const progress = ScrollTrigger.create({
        trigger: root.current,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (self) => root.current?.style.setProperty('--scroll', String(self.progress)),
      })
      const resize = new ResizeObserver(() => ScrollTrigger.refresh())
      if (root.current) resize.observe(root.current)
      dispose = () => {
        resize.disconnect()
        mm.revert()
        progress.kill()
      }
    }
    void animate().catch(() => {})
    const change = () => {
      if (media.matches) {
        skip.current = true
        setIntro(false)
      }
    }
    media.addEventListener('change', change)
    return () => {
      cancelled = true
      dispose()
      media.removeEventListener('change', change)
    }
  }, [])
  return (
    <main id="main" className="cinema" ref={root}>
      <header className="sb-bar">
        <a
          className={`brand ${intro ? 'sb-logo-intro' : ''}`}
          href="#main"
          aria-label="SuwenBox home"
        >
          <Logo size={30} />
          SuwenBox<span className="sb-beta">BETA</span>
        </a>
        <nav aria-label="Main navigation">
          <a href="#how-it-works">The experience</a>
          <Link to="/tools">Privacy tools</Link>
          <Link to="/extension">Extension</Link>
        </nav>
        <button onClick={toggleTheme} aria-label={light ? 'Use dark theme' : 'Use light theme'}>
          <Icon name={light ? 'moon' : 'sun'} size={18} />
        </button>
        <button
          className="sb-menu"
          aria-haspopup="dialog"
          onClick={() => menu.current?.showModal()}
        >
          Explore <Icon name="menu" size={18} />
        </button>
        <span className="sb-nav-progress" aria-hidden="true" />
      </header>
      <dialog
        ref={menu}
        onKeyDown={(event) => {
          if (event.key === 'Escape') menu.current?.close()
        }}
        aria-label="Explore SuwenBox"
      >
        <p className="sb-tag">YOUR SPACE. YOUR RULES.</p>
        <button aria-label="Close menu" onClick={() => menu.current?.close()}>
          <Icon name="x" />
        </button>
        <nav>
          {menuLinks.map(([url, label]) => (
            <Link key={url} to={url}>
              {label}
              <Icon name="external" />
            </Link>
          ))}
        </nav>
        <p>
          Privacy is not a privilege.
          <br />
          It’s your starting point.
        </p>
      </dialog>
      <nav className="sb-chapters" aria-label="Story chapters">
        {chapters.map(([href, label], i) => (
          <a key={href} href={href} aria-label={label}>
            <span>{label}</span>
            <i>{String(i + 1).padStart(2, '0')}</i>
          </a>
        ))}
      </nav>
      <div className="sb-story">
        <div className="sb-visual">
          <Suspense
            fallback={
              <div className="sb-art-placeholder">
                <Icon name="fingerprint" size={170} />
              </div>
            }
          >
            <SignalArt light={light} skip={skip} onIntroComplete={finishIntro} />
          </Suspense>
          <div className="sb-art-caption">
            <span>SYNTHETIC IDENTITY / PARTICLE STUDY</span>
            <span>Not biometric data</span>
          </div>
        </div>
        <section className="sb-first">
          <div className="sb-copy">
            <div className="sb-tag">
              <span className="sb-small-line" /> PRIVACY, MADE VISIBLE
            </div>
            <h1>
              Your digital life.
              <br />
              <em>Your control.</em>
            </h1>
            <p>
              You leave a little of yourself everywhere you go online. See your footprint.
              Understand the signals. Choose what comes next.
            </p>
            <div className="sb-actions">
              <a
                className="sb-cta"
                href="#scan"
                onPointerMove={magnetic}
                onPointerLeave={(event) => {
                  event.currentTarget.style.translate = ''
                }}
              >
                Discover your footprint <Icon name="fingerprint" size={20} />
              </a>
              <a className="sb-secondary" href="#how-it-works">
                Explore the story <span>↓</span>
              </a>
            </div>
            <div className="sb-trust">
              <Icon name="lock" size={14} /> On your device. Under your control.
            </div>
          </div>
          <div className="sb-bottom">
            <a href="#how-it-works">
              <span className="sb-scroll-mark" /> SCROLL TO REVEAL
            </a>
            <span>NO ACCOUNT. NO TRACKING. JUST CLARITY.</span>
          </div>
          {intro && (
            <button
              className="sb-skip-intro"
              onClick={() => {
                skip.current = true
                setIntro(false)
              }}
            >
              Skip intro
            </button>
          )}
        </section>
        <section id="how-it-works">
          <div className="sb-reveal">
            <div className="sb-tag">THE CONNECTED WORLD</div>
            <h2>
              A world of
              <br />
              <em>small signals.</em>
            </h2>
            <p>
              A screen size. A language. A time zone. Ordinary details can combine into a
              recognizable pattern.
            </p>
            <p>
              Your browser connects you to the world. It also shares a little about you along the
              way.
            </p>
            <Link className="sb-text-link" to="/guide">
              Understand your browser <Icon name="external" size={16} />
            </Link>
          </div>
        </section>
        <section id="connections">
          <div className="sb-reveal">
            <div className="sb-tag">BEYOND THE VISIBLE</div>
            <h2>
              One visit.
              <br />
              <em>Many connections.</em>
            </h2>
            <p>
              A single page can reach beyond the site you opened. Scripts, embeds and other
              resources form a network you rarely see.
            </p>
            <p className="sb-aside">
              This network is an illustration, not a live scan. Inspect actual observations in the
              scan center.
            </p>
            <Link className="sb-text-link" to="/tracker-inspector">
              Explore tracker inspection <Icon name="external" size={16} />
            </Link>
          </div>
        </section>
        <section id="protection">
          <div className="sb-reveal">
            <div className="sb-tag">A MORE INTENTIONAL INTERNET</div>
            <h2>
              Set your
              <br />
              <em>own boundaries.</em>
            </h2>
            <p>
              Understanding comes first. Then choose your privacy settings, clean unnecessary data,
              and enable optional tracker protection.
            </p>
            <Link className="sb-text-link" to="/privacy-shield">
              Meet Privacy Shield <Icon name="shield" size={17} />
            </Link>
          </div>
        </section>
        <section className="sb-story-end">
          <div className="sb-reveal">
            <div className="sb-tag">FROM ABSTRACT TO ACTUAL</div>
            <h2>
              Less mystery.
              <br />
              <em>More agency.</em>
            </h2>
            <p>
              No made-up scores. No alarm bells. Just what this page can observe, explained in plain
              language.
            </p>
            <a className="sb-text-link" href="#scan">
              See your local signals <Icon name="scan" size={17} />
            </a>
          </div>
        </section>
      </div>
      <section id="scan" className="sb-scan-section">
        <div className="sb-section-heading sb-reveal">
          <div>
            <div className="sb-tag">YOUR PRIVATE OBSERVATORY</div>
            <h2>
              See for <em>yourself.</em>
            </h2>
          </div>
          <p>
            A real browser scan. Initiated by you.
            <br />
            Results stay here, in this tab.
          </p>
        </div>
        <PrivacyPreview />
      </section>
      <section className="sb-extension sb-panel">
        <div className="sb-reveal">
          <div className="sb-tag">YOUR BROWSER’S QUIET COMPANION</div>
          <h2>
            A little shield.
            <br />
            <em>A clearer choice.</em>
          </h2>
          <p>
            Choose tracker categories to block. Pause protection for individual sites. Keep the
            decisions in your hands.
          </p>
          <Link
            className="sb-cta"
            to="/extension"
            onPointerMove={magnetic}
            onPointerLeave={(event) => {
              event.currentTarget.style.translate = ''
            }}
          >
            Explore the extension <Icon name="shield" size={18} />
          </Link>
          <p className="sb-aside">
            Optional extension for Chrome, Edge and Brave.
            <br />
            Unpacked beta. Protection is off until enabled.
          </p>
        </div>
        <ExtensionDemo />
      </section>
      <section className="sb-panel sb-tools sb-reveal">
        <div>
          <div className="sb-tag">SMALL ACTIONS. MORE CONTROL.</div>
          <h2>
            Make space
            <br />
            for <em>privacy.</em>
          </h2>
        </div>
        <nav aria-label="Privacy resources">
          {[
            ['/tools', 'Your privacy toolkit', 'Clean links, inspect signals, and more.'],
            ['/cleanup', 'A cleaner slate', 'Review your options before deleting data.'],
            ['/guide', 'Knowledge is protection', 'Practical steps for your everyday browser.'],
          ].map(([url, label, note]) => (
            <Link to={url} key={url}>
              <span>
                {label}
                <small>{note}</small>
              </span>
              <Icon name="external" size={20} />
            </Link>
          ))}
        </nav>
      </section>
      <section className="sb-limit">
        <Icon name="lock" size={24} />
        <div>
          <h3>Honest about what we can’t see.</h3>
          <p>
            This website can’t inspect your ISP records, private browsing history, third-party
            cookies, or activity on other websites. A scan is a snapshot, not a guarantee of
            privacy.
          </p>
        </div>
        <Link to="/privacy">Our privacy promise</Link>
      </section>
      <footer>
        <a href="#main" className="brand">
          <Logo />
          SuwenBox
        </a>
        <span>A smaller footprint starts with you.</span>
        <nav aria-label="Legal and help">
          {[
            ['/faq', 'FAQ'],
            ['/contact', 'Contact'],
            ['/terms', 'Terms'],
            ['/privacy', 'Privacy'],
          ].map(([url, label]) => (
            <Link key={url} to={url}>
              {label}
            </Link>
          ))}
        </nav>
        <a href="#main" aria-label="Back to top">
          ↑
        </a>
      </footer>
    </main>
  )
}
