import { Link } from 'react-router-dom'
import Icon from '../components/Icon'

const signals = ['Browser & version', 'Device capabilities', 'Privacy preferences']

export default function LandingPage() {
  return (
    <main id="main">
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="status-dot" /> PRIVATE BY DESIGN. OPEN BY CHOICE.</div>
          <h1>Discover what your browser <span>reveals about you.</span></h1>
          <p className="hero-lede">
            Your browser shares small clues with every site you visit. Understand what’s visible,
            what isn’t, and how to take back control — without sending your data anywhere.
          </p>
          <div className="hero-actions">
            <Link to="/dashboard" className="button button--primary">
              Start privacy scan <Icon name="arrow" size={18} />
            </Link>
            <a href="#how-it-works" className="button button--quiet">See how it works</a>
          </div>
          <div className="hero-promise"><Icon name="lock" size={16} /> No accounts · No uploads · No tracking</div>
        </div>
        <div className="fingerprint-panel" aria-label="Decorative fingerprint illustration">
          <div className="fingerprint-glow" />
          <svg className="fingerprint-art" viewBox="0 0 360 360" role="img" aria-label="Abstract emerald fingerprint">
            <defs>
              <linearGradient id="fingerprint-stroke" x1="30" y1="30" x2="330" y2="330" gradientUnits="userSpaceOnUse">
                <stop stopColor="#9AF3C8" /><stop offset="1" stopColor="#1B9B68" />
              </linearGradient>
              <radialGradient id="fingerprint-shade"><stop stopColor="#174B37" stopOpacity=".4" /><stop offset="1" stopColor="#07110D" stopOpacity="0" /></radialGradient>
            </defs>
            <circle cx="180" cy="180" r="152" fill="url(#fingerprint-shade)" />
            <g fill="none" stroke="url(#fingerprint-stroke)" strokeWidth="2.2" strokeLinecap="round" opacity=".88">
              <path d="M180 45c-75 0-136 61-136 136 0 29 9 56 24 78" />
              <path d="M180 63c-65 0-118 53-118 118 0 39 13 71 33 97" />
              <path d="M180 81c-55 0-100 45-100 100 0 51 18 84 45 114" />
              <path d="M180 99c-45 0-82 37-82 82 0 63 26 96 53 124" />
              <path d="M180 117c-35 0-64 29-64 64 0 72 35 103 64 129" />
              <path d="M180 135c-25 0-46 21-46 46 0 78 39 111 70 132" />
              <path d="M180 153c-15 0-28 13-28 28 0 80 38 116 73 135" />
              <path d="M180 171c-5 0-10 5-10 10 0 82 37 120 78 138" />
              <path d="M180 45c75 0 136 61 136 136 0 29-9 56-24 78" />
              <path d="M180 63c65 0 118 53 118 118 0 39-13 71-33 97" />
              <path d="M180 81c55 0 100 45 100 100 0 51-18 84-45 114" />
              <path d="M180 99c45 0 82 37 82 82 0 63-26 96-53 124" />
              <path d="M180 117c35 0 64 29 64 64 0 72-35 103-64 129" />
              <path d="M180 135c25 0 46 21 46 46 0 78-39 111-70 132" />
              <path d="M180 153c15 0 28 13 28 28 0 80-38 116-73 135" />
              <path d="M180 171c5 0 10 5 10 10 0 82-37 120-78 138" />
              <path d="M45 181h26m218 0h26" opacity=".45" />
            </g>
            <circle cx="180" cy="181" r="4" fill="#A2F0C6" />
          </svg>
          <div className="fingerprint-caption"><span className="status-dot" /> Your signals, on your device</div>
          <span className="scan-corner scan-corner--tl" /><span className="scan-corner scan-corner--br" />
        </div>
      </section>

      <section className="trust-strip" aria-label="Privacy commitments">
        <span><Icon name="shield" size={17} /> Local analysis only</span>
        <span><Icon name="lock" size={17} /> Nothing is uploaded</span>
        <span><Icon name="globe" size={17} /> Free, open access</span>
      </section>

      <section className="intro-section" id="how-it-works">
        <div className="section-heading">
          <p className="eyebrow">THE INVISIBLE TRAIL</p>
          <h2>Small signals. A clearer picture.</h2>
          <p>A passive digital footprint is the information your browser shares automatically — often without a form, account, or click.</p>
        </div>
        <div className="signal-grid">
          {signals.map((signal, index) => (
            <article className="signal-card" key={signal}>
              <span className="signal-index">0{index + 1}</span>
              <h3>{signal}</h3>
              <p>{[
                'Browser family, screen size, preferred language and other everyday details.',
                'Device hints like touch input and CPU concurrency, when your browser exposes them.',
                'Signals such as Do Not Track, Global Privacy Control and cookie preferences.',
              ][index]}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="honesty-band">
        <div><p className="eyebrow">WHAT THIS ISN’T</p><h2>Useful insight, honest limits.</h2></div>
        <p>SuwenBox can only inspect what this browser makes available to this page. It cannot see your ISP records, private browsing history, third-party cookies, or activity on other sites.</p>
        <Link to="/guide" className="text-link">Understand the limits <Icon name="arrow" size={16} /></Link>
      </section>

      <section className="landing-cta">
        <div className="cta-mark"><Icon name="fingerprint" size={28} /></div>
        <p className="eyebrow">TAKE A CLOSER LOOK</p>
        <h2>Knowledge, not another tracker.</h2>
        <p>Your scan runs in this tab, on this device. Nothing is saved or sent.</p>
        <Link to="/dashboard" className="button button--primary">Start privacy scan <Icon name="arrow" size={18} /></Link>
      </section>
      <footer className="site-footer">
        <Link to="/" className="brand"><span className="brand-symbol"><Icon name="shield" size={19} /></span> SuwenBox</Link>
        <span>Discover what your browser reveals about you.</span>
        <Link to="/tools">Explore privacy tools <Icon name="chevron" size={14} /></Link>
      </footer>
    </main>
  )
}
