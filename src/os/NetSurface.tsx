import { useMemo, useState, type FormEvent, type KeyboardEvent } from 'react'
import { LINKEDIN_URL } from './types'

type Bookmark = {
  id: string
  label: string
  url: string
  note: string
}

const BOOKMARKS: Bookmark[] = [
  {
    id: 'linkedin',
    label: 'LinkedIn',
    url: LINKEDIN_URL,
    note: 'Gary Jeppesen — profile, posts, and network',
  },
  {
    id: 'mymetrix',
    label: 'MyMetrix',
    url: 'https://mymetrix.co',
    note: 'Software and consulting',
  },
  {
    id: 'norummage',
    label: 'NoRummage',
    url: 'https://norummage.com',
    note: 'Home and storage inventory app',
  },
]

function hostOf(url: string) {
  try {
    return new URL(url).host.replace(/^www\./, '')
  } catch {
    return url
  }
}

function normalizeUrl(input: string) {
  const trimmed = input.trim()
  if (!trimmed) return LINKEDIN_URL
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (trimmed.includes(' ') || !trimmed.includes('.')) {
    return `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`
  }
  return `https://${trimmed}`
}

export function NetSurface() {
  const [url, setUrl] = useState(LINKEDIN_URL)
  const [draft, setDraft] = useState(LINKEDIN_URL)
  const active = useMemo(
    () => BOOKMARKS.find((b) => b.url === url) ?? null,
    [url],
  )

  function go(next: string) {
    const normalized = normalizeUrl(next)
    setDraft(normalized)
    setUrl(normalized)
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    go(draft)
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault()
      go(draft)
    }
  }

  function openExternal() {
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="net">
      <div className="net-chrome">
        <div className="net-traffic" aria-hidden>
          <span />
          <span />
          <span />
        </div>
        <form className="net-omnibox" onSubmit={onSubmit}>
          <span className="net-lock" aria-hidden>
            🔒
          </span>
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            aria-label="Address"
            spellCheck={false}
          />
          <button type="submit" className="net-go">
            Go
          </button>
        </form>
        <button type="button" className="net-ext" onClick={openExternal}>
          Open ↗
        </button>
      </div>

      <div className="net-bookmarks">
        {BOOKMARKS.map((b) => (
          <button
            key={b.id}
            type="button"
            className={url === b.url ? 'is-on' : ''}
            onClick={() => go(b.url)}
          >
            {b.label}
          </button>
        ))}
      </div>

      <div className="net-stage">
        <div className="net-page">
          <p className="net-kicker">{hostOf(url)}</p>
          <h2>{active?.label ?? 'External site'}</h2>
          <p className="net-copy">
            {active?.note ??
              'Some sites (like LinkedIn) can’t be shown inside another app. Use the button below to open the page in a new tab.'}
          </p>

          <div className="net-preview">
            <div className="net-preview-mark">
              {active?.id === 'linkedin' ? 'in' : hostOf(url).slice(0, 2)}
            </div>
            <div>
              <strong>{active?.label ?? hostOf(url)}</strong>
              <em>{url}</em>
            </div>
          </div>

          <div className="net-actions">
            <button type="button" className="os-btn primary" onClick={openExternal}>
              {active?.id === 'linkedin' ? 'Open LinkedIn profile' : 'Open in browser'}
            </button>
            {active?.id !== 'linkedin' && (
              <button
                type="button"
                className="os-btn"
                onClick={() => go(LINKEDIN_URL)}
              >
                LinkedIn home
              </button>
            )}
          </div>

          <p className="net-footnote">
            LinkedIn blocks in-app embedding, so Links launches the real profile
            in a new tab.
          </p>
        </div>
      </div>
    </div>
  )
}
