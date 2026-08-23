import { useState } from 'react'
import styles from './LanguageDemo.module.css'

type AudioId = 'original' | 'english' | 'hindi'
type SubId = 'off' | 'en' | 'hi'

interface AudioOption {
  id: AudioId
  tag: string
  name: string
  available: boolean
}

interface SubOption {
  id: SubId
  tag: string
  name: string
}

const AUDIO_OPTIONS: AudioOption[] = [
  { id: 'original', tag: '[Original]', name: 'Japanese audio', available: true },
  { id: 'english', tag: '[English]', name: 'English dub', available: true },
  { id: 'hindi', tag: '[Hindi]', name: 'Hindi dub', available: false },
]

const SUBTITLE_OPTIONS: SubOption[] = [
  { id: 'off', tag: '[Off]', name: 'No subtitles' },
  { id: 'en', tag: '[English Sub]', name: 'English subtitles' },
  { id: 'hi', tag: '[Hindi Sub]', name: 'Hindi subtitles' },
]

export default function LanguageDemo() {
  const [audio, setAudio] = useState<AudioId>('original')
  const [subtitle, setSubtitle] = useState<SubId>('en')
  const [playing, setPlaying] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const activeAudio = AUDIO_OPTIONS.find((o) => o.id === audio) ?? AUDIO_OPTIONS[0]
  const activeSub = SUBTITLE_OPTIONS.find((o) => o.id === subtitle) ?? SUBTITLE_OPTIONS[0]

  const chooseAudio = (option: AudioOption) => {
    if (!option.available) {
      setNotice(
        'Hindi audio doesn’t exist for this title — so there’s no [Hindi] button here. SuwenBox never invents availability.',
      )
      return
    }
    setNotice(null)
    setAudio(option.id)
  }

  return (
    <div className={styles.card}>
      <div className={styles.heading}>
        <div>
          <p className={styles.show}>Aurora Circuit</p>
          <p className={styles.episode}>S1 · E7 — “The Quiet Orbit”</p>
        </div>
        <span className="tag">Anime</span>
      </div>

      <div className={styles.row}>
        <p className={styles.rowLabel} id="demo-audio-label">
          Audio
        </p>
        <div className={styles.options} role="group" aria-labelledby="demo-audio-label">
          {AUDIO_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className="tag"
              data-state={
                option.available ? (option.id === audio ? 'active' : 'idle') : 'unavailable'
              }
              aria-pressed={option.id === audio}
              onClick={() => chooseAudio(option)}
            >
              {option.tag}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.row}>
        <p className={styles.rowLabel} id="demo-sub-label">
          Subtitles
        </p>
        <div className={styles.options} role="group" aria-labelledby="demo-sub-label">
          {SUBTITLE_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className="tag"
              data-state={option.id === subtitle ? 'active' : 'idle'}
              aria-pressed={option.id === subtitle}
              onClick={() => {
                setSubtitle(option.id)
                setNotice(null)
              }}
            >
              {option.tag}
            </button>
          ))}
        </div>
      </div>

      <p className={styles.notice} role="status">
        {notice ?? ''}
      </p>

      <div className={styles.progressWrap}>
        <div className={styles.track} aria-hidden="true">
          <div className={styles.fill} style={{ width: '62%' }} />
        </div>
        <div className={styles.progressMeta}>
          <button
            type="button"
            className={styles.play}
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Pause' : 'Play'}
          >
            {playing ? (
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <rect x="1" y="1" width="3.4" height="10" rx="1" fill="currentColor" />
                <rect x="7.6" y="1" width="3.4" height="10" rx="1" fill="currentColor" />
              </svg>
            ) : (
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M2.5 1.4 L10.5 6 L2.5 10.6 Z" fill="currentColor" />
              </svg>
            )}
          </button>
          <span className={styles.statusText}>
            {playing
              ? `Playing — ${activeAudio.name} · ${activeSub.name.toLowerCase()}`
              : 'Paused — resumes at 14:32'}
          </span>
          <span className={styles.time}>14:32 / 23:10</span>
        </div>
      </div>
    </div>
  )
}
