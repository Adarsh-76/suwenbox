import { Link } from 'react-router-dom'
import Reveal from '../Reveal'
import styles from './CTASection.module.css'

export default function CTASection() {
  return (
    <section aria-labelledby="cta-title" className={styles.section}>
      <div className="container">
        <Reveal>
          <div className={styles.panel}>
            <h2 id="cta-title" className={styles.title}>
              Open the box.
            </h2>
            <p className={styles.sub}>
              Anime, films and web series — discover what exists, in the languages that
              actually exist.
            </p>
            <Link to="/discover" className="btn btn--primary">
              Get Started
            </Link>
            <p className={styles.fine}>Free · No account needed to browse</p>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
