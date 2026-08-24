import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { APP_COLORS, APP_ICONS } from './appIcons'
import { useOs } from './OsContext'
import { APPS, DOCK_ORDER, type AppId } from './types'

type Row = {
  id: AppId
  title: string
  subtitle: string
}

export function Spotlight() {
  const { booted, openApp, windows, restore } = useOs()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const rows = useMemo<Row[]>(() => {
    const needle = q.trim().toLowerCase()
    return DOCK_ORDER.map((id) => ({
      id,
      title: APPS[id].title,
      subtitle: APPS[id].subtitle,
    })).filter((r) => {
      if (!needle) return true
      return (
        r.title.toLowerCase().includes(needle) ||
        r.subtitle.toLowerCase().includes(needle) ||
        r.id.includes(needle)
      )
    })
  }, [q])

  useEffect(() => {
    function onKey(e: globalThis.KeyboardEvent) {
      if (!booted) return
      const meta = e.metaKey || e.ctrlKey
      if (meta && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((v) => !v)
        return
      }
      if (e.key === 'Escape' && open) {
        e.preventDefault()
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [booted, open])

  useEffect(() => {
    if (!open) {
      setQ('')
      setActive(0)
      return
    }
    const t = window.setTimeout(() => inputRef.current?.focus(), 20)
    return () => clearTimeout(t)
  }, [open])

  useEffect(() => {
    setActive(0)
  }, [q])

  function launch(id: AppId) {
    const minimized = windows.find((w) => w.appId === id && w.minimized)
    if (minimized) restore(minimized.instanceId)
    else openApp(id)
    setOpen(false)
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(rows.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter' && rows[active]) {
      e.preventDefault()
      launch(rows[active].id)
    }
  }

  if (!booted || !open) return null

  return (
    <div className="spotlight-root" role="dialog" aria-modal="true" aria-label="Jump to app">
      <button
        type="button"
        className="spotlight-backdrop"
        aria-label="Close"
        onClick={() => setOpen(false)}
      />
      <div className="spotlight-panel">
        <div className="spotlight-bar">
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Jump to app…"
            aria-label="Search apps"
          />
          <kbd>esc</kbd>
        </div>
        <ul className="spotlight-list" role="listbox">
          {rows.length === 0 && <li className="spotlight-empty">No matches</li>}
          {rows.map((r, i) => {
            const Icon = APP_ICONS[r.id]
            return (
              <li key={r.id}>
                <button
                  type="button"
                  className={i === active ? 'is-active' : ''}
                  role="option"
                  aria-selected={i === active}
                  style={{ '--app-color': APP_COLORS[r.id] } as CSSProperties}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => launch(r.id)}
                >
                  <span className="spotlight-icon">
                    <Icon size={20} strokeWidth={1.85} aria-hidden />
                  </span>
                  <span className="spotlight-text">
                    <strong>{r.title}</strong>
                    <em>{r.subtitle}</em>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        <p className="spotlight-hint">↑↓ navigate · enter open · ⌘K toggle</p>
      </div>
    </div>
  )
}
