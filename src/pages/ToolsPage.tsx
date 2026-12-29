import { useEffect, useRef, useState } from 'react'
import Icon from '../components/Icon'
import { analyzePassword, stripTrackingParams, type PasswordEstimate } from '../privacy/scanner'
import { detectEmbeddedMetadata } from '../privacy/imageTools'
import AdvancedTools, { type ToolCategory } from './AdvancedTools'

const MAX_IMAGE_BYTES = 20 * 1024 * 1024
const MAX_IMAGE_PIXELS = 40_000_000

export default function ToolsPage() {
  const [urlInput, setUrlInput] = useState('')
  const [cleanUrl, setCleanUrl] = useState('')
  const [removedParams, setRemovedParams] = useState<string[]>([])
  const [urlError, setUrlError] = useState('')
  const [password, setPassword] = useState('')
  const [passwordEstimate, setPasswordEstimate] = useState<PasswordEstimate | null>(null)
  const [imageName, setImageName] = useState('')
  const [imageInfo, setImageInfo] = useState<string[]>([])
  const [cleanImageUrl, setCleanImageUrl] = useState('')
  const [imageError, setImageError] = useState('')
  const [imageBusy, setImageBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [toolSearch, setToolSearch] = useState('')
  const [toolCategory, setToolCategory] = useState<ToolCategory>('all')
  const imageInput = useRef<HTMLInputElement>(null)

  useEffect(() => () => {
    if (cleanImageUrl) URL.revokeObjectURL(cleanImageUrl)
  }, [cleanImageUrl])

  function cleanUrlInput() {
    const result = stripTrackingParams(urlInput)
    setUrlError(result.error ?? '')
    setCleanUrl(result.url ?? '')
    setRemovedParams(result.removed)
    setCopied(false)
  }

  async function processImage(file?: File) {
    setImageError('')
    setImageInfo([])
    setImageName('')
    setImageBusy(true)
    if (cleanImageUrl) URL.revokeObjectURL(cleanImageUrl)
    setCleanImageUrl('')
    try {
      if (!file) return
      if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
        throw new Error('Choose a JPEG, PNG, WebP, or GIF image. SVG files are not accepted.')
      }
      if (file.size > MAX_IMAGE_BYTES) throw new Error('Image is larger than 20 MB. Choose a smaller file.')
      const buffer = await file.arrayBuffer()
      const embedded = detectEmbeddedMetadata(file.type, buffer)
      const bitmap = await createImageBitmap(file)
      const { width, height } = bitmap
      if (width * height > MAX_IMAGE_PIXELS) {
        bitmap.close()
        throw new Error('Image dimensions are too large to safely process in this browser.')
      }
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) {
        bitmap.close()
        throw new Error('Your browser could not create an image canvas.')
      }
      context.drawImage(bitmap, 0, 0)
      bitmap.close()
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => result ? resolve(result) : reject(new Error('Could not export a cleaned image.')), 'image/png')
      })
      canvas.width = 0
      canvas.height = 0
      const outputUrl = URL.createObjectURL(blob)
      setCleanImageUrl(outputUrl)
      setImageName(file.name.replace(/\.[^.]+$/, '') || 'image')
      setImageInfo([
        `${file.type} · ${Math.round(file.size / 1024)} KB · ${width} × ${height} px`,
        embedded.length ? `Embedded metadata markers found: ${embedded.join(', ')}` : 'No supported metadata markers detected in the file.',
        'The exported PNG is re-encoded in this browser; embedded metadata from the source is not carried over.',
      ])
    } catch (error) {
      setImageError(error instanceof Error ? error.message : 'The image could not be processed.')
    } finally {
      setImageBusy(false)
    }
  }

  function clearImage() {
    if (cleanImageUrl) URL.revokeObjectURL(cleanImageUrl)
    setCleanImageUrl('')
    setImageName('')
    setImageInfo([])
    setImageError('')
    if (imageInput.current) imageInput.current.value = ''
  }

  async function copyUrl() {
    if (!cleanUrl) return
    try {
      await navigator.clipboard.writeText(cleanUrl)
      setCopied(true)
    } catch {
      setUrlError('Clipboard access is unavailable. Select and copy the cleaned link manually.')
    }
  }

  function analyzeLocalPassword(value: string) {
    setPassword(value)
    setPasswordEstimate(analyzePassword(value))
  }

  const showTool = (name: string, category: ToolCategory, keywords: string) =>
    (toolCategory === 'all' || toolCategory === category)
      && (!toolSearch.trim() || `${name} ${keywords}`.toLowerCase().includes(toolSearch.trim().toLowerCase()))

  return (
    <main className="tools-page" id="main">
      <div className="page-heading">
        <div><p className="eyebrow">SMALL STEPS, MORE CONTROL</p><h1>Privacy tools</h1><p>Practical helpers that work in your browser. Your inputs stay on this device.</p></div>
      </div>
      <section className="tool-directory" aria-label="Search and filter privacy tools">
        <label className="field-label" htmlFor="tool-search">Search tools</label>
        <input id="tool-search" type="search" value={toolSearch} onChange={(event) => setToolSearch(event.target.value)} placeholder="Search URL, browser, password, image…" />
        <div className="tool-filters" role="group" aria-label="Filter tools by category">
          {(['all', 'Tracking', 'Browser', 'Passwords', 'Images', 'Personal Data', 'Cleanup', 'Utilities'] as const).map((filter) => (
            <button type="button" key={filter} className={`button button--small ${toolCategory === filter ? 'button--primary' : 'button--outline'}`} aria-pressed={toolCategory === filter} onClick={() => setToolCategory(filter)}>{filter === 'all' ? 'All tools' : filter}</button>
          ))}
        </div>
      </section>
      <div className="tools-grid">
        {showTool('Tracking URL Cleaner', 'Tracking', 'remove campaign click utm link') && <section id="tool-url-cleaner" className="tool-card tool-card--wide" aria-labelledby="url-tool">
          <div className="tool-title"><span className="tool-icon"><Icon name="external" size={19} /></span><div><h2 id="url-tool">Clean a tracking link</h2><p>Remove common campaign and click-tracking parameters from a URL.</p></div></div>
          <label className="field-label" htmlFor="tracking-url">Paste a link</label>
          <div className="input-row"><input id="tracking-url" type="url" inputMode="url" autoComplete="off" spellCheck={false} placeholder="https://example.com/page?utm_source=..." value={urlInput} onChange={(event) => setUrlInput(event.target.value)} /><button className="button button--primary button--small" type="button" onClick={cleanUrlInput}>Clean link</button></div>
          {urlError && <p className="error-message" role="alert">{urlError}</p>}
          {cleanUrl && <div className="tool-result"><p className="result-label">{removedParams.length ? `Removed ${removedParams.length} common tracking parameter${removedParams.length === 1 ? '' : 's'}` : 'No recognized tracking parameters found'}</p><output className="clean-url">{cleanUrl}</output><div className="result-actions"><button type="button" className="button button--outline button--small" onClick={copyUrl}><Icon name={copied ? 'check' : 'clipboard'} size={15} />{copied ? 'Copied' : 'Copy cleaned URL'}</button>{removedParams.length > 0 && <span>Removed: {removedParams.join(', ')}</span>}<button type="button" className="text-button" onClick={() => { setUrlInput(''); setCleanUrl(''); setRemovedParams([]); setUrlError('') }}>Reset</button></div><small>Unknown parameters are preserved. Removing these common values does not guarantee a link is tracking-free.</small></div>}
        </section>
        }

        {showTool('Password Strength Estimator', 'Passwords', 'password strength guessing') && <section id="tool-password-strength" className="tool-card" aria-labelledby="password-tool">
          <div className="tool-title"><span className="tool-icon"><Icon name="lock" size={19} /></span><div><h2 id="password-tool">Password strength</h2><p>Estimate resistance to basic guessing patterns locally.</p></div></div>
          <label className="field-label" htmlFor="password-input">Password to check</label>
          <input id="password-input" type="password" autoComplete="new-password" value={password} onChange={(event) => analyzeLocalPassword(event.target.value)} placeholder="Type a password to analyze" />
          {passwordEstimate && <div className="password-result" aria-live="polite"><div className="password-meter" aria-label={`Heuristic strength: ${passwordEstimate.label}`}><span style={{ width: `${passwordEstimate.score / 5 * 100}%` }} /></div><strong>{passwordEstimate.label}</strong><ul>{passwordEstimate.notes.map((note) => <li key={note}>{note}</li>)}</ul></div>}
          <button type="button" className="text-button" onClick={() => { setPassword(''); setPasswordEstimate(null) }}>Clear password</button>
          <p className="privacy-caption"><Icon name="lock" size={14} /> Never transmitted or saved. Clear the field when finished.</p>
        </section>
        }

        {showTool('Image Metadata Viewer and Remover', 'Images', 'image metadata exif remove clean photo') && <section id="tool-image-metadata" className="tool-card" aria-labelledby="image-tool">
          <div className="tool-title"><span className="tool-icon"><Icon name="scan" size={19} /></span><div><h2 id="image-tool">Image metadata</h2><p>Inspect common embedded metadata and make a metadata-free copy.</p></div></div>
          <input ref={imageInput} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp,image/gif" aria-label="Choose an image to inspect" onChange={(event) => void processImage(event.target.files?.[0])} />
          <button type="button" className="upload-zone" onClick={() => imageInput.current?.click()} disabled={imageBusy}>
            <Icon name="download" size={19} /><strong>{imageBusy ? 'Processing locally…' : 'Choose an image'}</strong><span>JPEG, PNG, WebP or GIF · up to 20 MB</span>
          </button>
          {imageError && <p className="error-message" role="alert">{imageError}</p>}
          {imageInfo.length > 0 && <div className="tool-result"><strong>{imageName}</strong>{imageInfo.map((line) => <p key={line}>{line}</p>)}{cleanImageUrl && <div className="result-actions"><a className="button button--outline button--small" href={cleanImageUrl} download={`${imageName}-metadata-removed.png`}><Icon name="download" size={15} /> Download cleaned PNG</a><button type="button" className="text-button" onClick={clearImage}>Clear image</button></div>}</div>}
          <p className="privacy-caption"><Icon name="lock" size={14} /> Image data is decoded and re-encoded in this tab only; it is never uploaded.</p>
        </section>
        }
      </div>
      <AdvancedTools query={toolSearch} category={toolCategory} />
      <p className="limitations-note"><Icon name="shield" size={16} /> Password estimates are educational heuristics, not a breach check or a guarantee. Images are re-encoded as PNG; file metadata detection covers common embedded markers and may not identify every format-specific field.</p>
    </main>
  )
}
