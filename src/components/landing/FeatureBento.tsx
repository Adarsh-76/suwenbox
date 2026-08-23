import Reveal from '../Reveal'
import styles from './FeatureBento.module.css'

const SEASONS = ['S1', 'S2', 'S3', 'S4', 'S5']
const EPISODES = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12']

export default function FeatureBento() {
  return (
    <section id="features" aria-labelledby="features-title" className={styles.section}>
      <div className="container">
        <Reveal>
          <p className="kicker">Why SuwenBox</p>
          <h2 id="features-title" className={styles.heading}>
            A catalogue that respects you
          </h2>
          <p className={styles.sub}>
            No invented episode counts, no fake language buttons, no dark patterns — just
            the facts about what exists, and where.
          </p>
        </Reveal>

        <div className={styles.bento}>
          <Reveal className={styles.spanA}>
            <article className={styles.tile}>
              <h3>Episode lists that tell the truth</h3>
              <p>
                Some shows run 12 episodes. Some run 148 across five seasons. SuwenBox
                builds every list from real provider data — nothing hard-coded, nothing
                missing.
              </p>
              <div className={styles.seasons} aria-hidden="true">
                {SEASONS.map((s, i) => (
                  <span key={s} className={styles.season} data-active={i === 0 || undefined}>
                    {s}
                  </span>
                ))}
              </div>
              <div className={styles.eps} aria-hidden="true">
                {EPISODES.map((n) => (
                  <span key={n} className={styles.ep}>
                    {n}
                  </span>
                ))}
                <span className={styles.ep}>…</span>
                <span className={styles.ep}>148</span>
              </div>
            </article>
          </Reveal>

          <Reveal className={styles.spanB} delay={80}>
            <article className={styles.tile}>
              <h3>Honest language labels</h3>
              <p>
                A [Hindi] button appears only when Hindi audio actually exists. Audio and
                subtitles are tracked separately, so you always know what you’re choosing.
              </p>
              <div className={styles.tagStack} aria-hidden="true">
                <div className={styles.tagRow}>
                  <span className="tag" data-state="active">
                    [Original]
                  </span>
                  <span className="tag" data-state="idle">
                    [English]
                  </span>
                  <span className="tag" data-state="unavailable">
                    [Hindi]
                  </span>
                </div>
                <div className={styles.tagRow}>
                  <span className="tag" data-state="idle">
                    [English Sub]
                  </span>
                  <span className="tag" data-state="idle">
                    [Hindi Sub]
                  </span>
                </div>
              </div>
            </article>
          </Reveal>

          <Reveal className={styles.spanB} delay={140}>
            <article className={styles.tile}>
              <h3>Picks up where you left off</h3>
              <p>
                Progress, last episode and language choice are remembered on your device —
                no account required.
              </p>
              <div className={styles.resume} aria-hidden="true">
                <div className={styles.track}>
                  <div className={styles.fill} />
                </div>
                <p className={styles.resumeMeta}>Aurora Circuit — S1 · E7 · 14:32 / 23:10</p>
              </div>
            </article>
          </Reveal>

          <Reveal className={styles.spanC}>
            <article className={styles.tile}>
              <h3>Sources that fall back gracefully</h3>
              <p>
                Every provider plugs into one interface. If one lacks an episode or a
                language, SuwenBox quietly checks the next.
              </p>
              <div className={styles.nodes} aria-hidden="true">
                <span className={styles.node} />
                <span className={styles.line} />
                <span className={`${styles.node} ${styles.nodeActive}`} />
                <span className={styles.line} />
                <span className={styles.node} />
              </div>
            </article>
          </Reveal>

          <Reveal className={styles.spanC} delay={80}>
            <article className={styles.tile}>
              <h3>Light on modest phones</h3>
              <p>
                No autoplaying video, no ad networks, no gratuitous blur. Built to stay
                quick on mobile data and aging hardware.
              </p>
            </article>
          </Reveal>

          <Reveal className={styles.spanC} delay={160}>
            <article className={styles.tile}>
              <h3>Made for thumbs</h3>
              <p>
                Bottom navigation, generous touch targets, and layouts that adapt to the
                screen — not just shrink.
              </p>
            </article>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
