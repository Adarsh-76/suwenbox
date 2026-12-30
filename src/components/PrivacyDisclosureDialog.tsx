import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'

export default function PrivacyDisclosureDialog() {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!open) return
    const dialog = dialogRef.current
    const trigger = triggerRef.current
    const initial = dialog?.querySelector<HTMLElement>('[data-dialog-close]')
    initial?.focus()
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
      }
      if (event.key !== 'Tab' || !dialog) return
      const items = [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]')]
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      trigger?.focus()
    }
  }, [open])

  return (
    <>
      <button ref={triggerRef} type="button" className="privacy-disclosure-trigger" onClick={() => setOpen(true)}>
        <Icon name="lock" size={15} /> Privacy notice for release information
      </button>
      {open && (
        <div className="privacy-consent-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setOpen(false)
        }}>
          <section ref={dialogRef} className="privacy-consent-dialog" role="dialog" aria-modal="true" aria-labelledby="release-privacy-title" aria-describedby="release-privacy-summary" tabIndex={-1}>
            <span className="privacy-consent-emblem" aria-hidden="true"><Icon name="shield" size={26} /></span>
            <p className="eyebrow">SUWENBOX · TRANSPARENT BY DESIGN</p>
            <h2 id="release-privacy-title">Release metadata only</h2>
            <p id="release-privacy-summary">This page requests the public version file from the SuwenBox website so it can show current release notes and the ZIP checksum.</p>
            <dl>
              <dt>Requested information</dt>
              <dd>Static version, release date, changelog, download URL, and archive checksum.</dd>
              <dt>Not sent</dt>
              <dd>No scan results, browsing history, page addresses, account credentials, or entered personal information.</dd>
              <dt>Connection details</dt>
              <dd>The website host may process standard web request metadata such as IP address and request time.</dd>
            </dl>
            <button data-dialog-close type="button" className="button button--primary privacy-consent-close" onClick={() => setOpen(false)}>Understood</button>
          </section>
        </div>
      )}
    </>
  )
}
