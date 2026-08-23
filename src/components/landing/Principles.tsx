import Reveal from '../Reveal'
import styles from './Principles.module.css'

export default function Principles() {
  return (
    <section id="principles" aria-labelledby="principles-title" className={styles.section}>
      <div className="container">
        <Reveal>
          <p className="kicker">The one rule</p>
          <h2 id="principles-title" className={styles.line}>
            If a language isn’t available, <em>we don’t show the button.</em>
          </h2>
          <p className={styles.body}>
            That single rule shapes everything: real episode counts, real availability,
            real sources. SuwenBox would rather give you an honest “not available” than a
            beautiful lie.
          </p>
          <ul className={styles.list}>
            <li>No fabricated availability</li>
            <li>No hard-coded episode counts</li>
            <li>No account required to browse</li>
          </ul>
        </Reveal>
      </div>
    </section>
  )
}
