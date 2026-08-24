import { useEffect, useRef, useState, type FormEvent } from 'react'
import { askHelm, streamText } from './helmAi'
import { useOs } from './OsContext'
import type { AppId } from './types'

type Msg = {
  role: 'user' | 'helm'
  text: string
  meta?: string
  opened?: AppId[]
}

const THINK_STEPS = [
  'Looking that up…',
  'Checking related info…',
  'Writing a reply…',
]

const STARTER: Msg = {
  role: 'helm',
  text: "Hi — ask about Gary’s background, board interests, products, Photos, Arcade, or how to get in touch. Press ⌘K to jump apps.",
  meta: 'ready',
}

const PROMPTS: { label: string; q: string }[] = [
  { label: 'Resume', q: 'resume' },
  { label: 'Board work', q: 'board' },
  { label: 'CFO side', q: 'cfo' },
  { label: 'CTO side', q: 'cto' },
  { label: 'uStor', q: 'ustor' },
  { label: 'Photos', q: 'photos' },
  { label: 'Arcade', q: 'arcade' },
  { label: 'Contact', q: 'contact' },
]

export function AskSurface() {
  const { openApp } = useOs()
  const [msgs, setMsgs] = useState<Msg[]>([STARTER])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [think, setThink] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [msgs, think])

  async function run(q: string) {
    if (!q.trim() || busy) return
    setBusy(true)
    setMsgs((m) => [...m, { role: 'user', text: q.trim() }])
    setInput('')

    for (const step of THINK_STEPS) {
      setThink(step)
      await new Promise((r) => setTimeout(r, 220 + Math.random() * 180))
    }

    const reply = askHelm(q)
    abortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac
    const started = performance.now()

    setThink(null)
    setMsgs((m) => [
      ...m,
      { role: 'helm', text: '', meta: 'replying' },
    ])
    await streamText(
      reply.text,
      (soFar) => {
        setMsgs((m) => {
          const copy = [...m]
          copy[copy.length - 1] = {
            role: 'helm',
            text: soFar,
            meta: 'replying',
            opened: reply.open,
          }
          return copy
        })
      },
      ac.signal,
    )

    const ms = Math.round(performance.now() - started)
    setMsgs((m) => {
      const copy = [...m]
      const last = copy[copy.length - 1]
      copy[copy.length - 1] = {
        ...last,
        meta: `${ms}ms`,
        opened: reply.open,
      }
      return copy
    })

    reply.open?.forEach((id: AppId, i) => {
      window.setTimeout(() => openApp(id), 280 + i * 220)
    })
    setBusy(false)
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void run(input)
  }

  return (
    <div className="ask">
      <div className="ask-header">
        <div>
          <p className="surface-kicker">Assistant</p>
          <h2>Ask</h2>
        </div>
        <div className="ask-badges">
          <span className={busy ? 'pulse' : ''}>{busy ? 'thinking' : 'ready'}</span>
        </div>
      </div>

      <div className="ask-context">
        <span>Topics: resume · finance · tech · products · photos · arcade · contact</span>
      </div>

      <div className="ask-stream">
        {msgs.map((m, i) => (
          <div key={i} className={`ask-msg ${m.role}`}>
            <div className="ask-msg-top">
              <span className="ask-role">
                {m.role === 'helm' ? 'JeppOS' : 'You'}
              </span>
              {m.meta && <span className="ask-meta">{m.meta}</span>}
            </div>
            <p>{m.text || (busy && i === msgs.length - 1 ? '' : '')}</p>
            {m.opened && m.opened.length > 0 && m.text && (
              <div className="ask-opened">
                opened {m.opened.join(', ')}
              </div>
            )}
          </div>
        ))}
        {think && (
          <div className="ask-think">
            <span className="ask-think-dots" aria-hidden>
              <i />
              <i />
              <i />
            </span>
            {think}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="ask-chips">
        {PROMPTS.map((c) => (
          <button key={c.q} type="button" onClick={() => void run(c.q)} disabled={busy}>
            {c.label}
          </button>
        ))}
      </div>
      <form className="ask-form" onSubmit={onSubmit}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question…"
          aria-label="Ask"
          disabled={busy}
        />
        <button type="submit" disabled={busy || !input.trim()}>
          Send
        </button>
      </form>
    </div>
  )
}
