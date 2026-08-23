import { Link } from 'react-router-dom'
import Reveal from '../Reveal'
import LanguageDemo from './LanguageDemo'
import styles from './Hero.module.css'

export default function Hero() {
  return (
    <section className={styles.hero}>
      <div className="container">
        <div className={styles.grid}>
          <Reveal>
            <p className={styles.eyebrow}>Anime · Films · Series</p>
            <h1 className={styles.title}>
              <span>Every story,</span>
              <span>in your language.</span>
            </h1>
            <p className={styles.lede}>
              SuwenBox is a calm, fast home for discovering what to watch — honest language
              labels, real episode counts, and playback that picks up where you left off.
              No account needed to browse.
            </p>
            <div className={styles.actions}>
              <Link to="/discover" className="btn btn--primary">
                Get Started
              </Link>
              <a href="#features" className="btn btn--ghost">
                See how it works
              </a>
            </div>
          </Reveal>

          <Reveal delay={140}>
            <p className={styles.demoHint}>A live taste of the language system — tap the tags</p>
            <LanguageDemo />
          </Reveal>
        </div>
      </div>
    </section>
  )
}
