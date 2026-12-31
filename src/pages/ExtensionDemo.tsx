import { useState, type PointerEvent } from 'react'
import Icon from '../components/Icon'

export default function ExtensionDemo() {
  const [enabled, setEnabled] = useState(true)
  function tilt(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches)
      return
    const rect = event.currentTarget.getBoundingClientRect()
    event.currentTarget.style.setProperty(
      '--rx',
      `${-(event.clientY - rect.top - rect.height / 2) / 55}deg`,
    )
    event.currentTarget.style.setProperty(
      '--ry',
      `${(event.clientX - rect.left - rect.width / 2) / 55}deg`,
    )
  }
  return (
    <div
      className="sb-demo-stage"
      onPointerMove={tilt}
      onPointerLeave={(event) => {
        event.currentTarget.style.setProperty('--rx', '0deg')
        event.currentTarget.style.setProperty('--ry', '0deg')
      }}
    >
      <div className={`sb-browser ${enabled ? 'sb-browser--protected' : ''}`}>
        <div className="sb-browser-bar">
          <span className="sb-window-dots" aria-hidden="true">
            ● ● ●
          </span>
          <span>
            <Icon name="lock" size={12} /> example.test
          </span>
          <Icon name="shield" size={18} />
        </div>
        <div className="sb-demo-page">
          <div className="sb-mono">AN ORDINARY DAY ONLINE</div>
          <div className="sb-skeleton">
            <i />
            <i />
            <i />
          </div>
          <div className="sb-demo-flow" aria-hidden="true">
            <span>Website</span>
            <i />
            <Icon name="shield" size={40} />
            <i />
            <span>Tracker</span>
          </div>
          <div className="sb-demo-control">
            <div>
              <Icon name="shield" size={24} />
              <span>
                <strong>Privacy Shield</strong>
                <small>{enabled ? 'Demo protection on' : 'Demo protection off'}</small>
              </span>
            </div>
            <button
              className="sb-toggle"
              role="switch"
              aria-checked={enabled}
              aria-label="Simulated tracker protection"
              onClick={() => setEnabled((value) => !value)}
            >
              <span />
            </button>
          </div>
          <p role="status">
            {enabled
              ? 'Illustration: a matched tracker request is stopped.'
              : 'Illustration: a tracker request can continue.'}
          </p>
        </div>
      </div>
      <p className="sb-demo-caption">
        Interactive simulation · Does not change browser protection or show real blocked requests.
      </p>
    </div>
  )
}
