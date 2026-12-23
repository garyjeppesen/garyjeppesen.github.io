import { useEffect, useRef, useState, type FormEvent } from 'react'
import { askHelm, STARTER_FOLLOW, streamText } from './helmAi'
import { useOs } from './OsContext'
import { APPS, type AppId } from './types'

type Msg = {
  role: 'user' | 'helm'
  text: string
  meta?: string
  opened?: AppId[]
  follow?: string[]
}

const THINK_STEPS = [
  'Looking that up…',
  'Checking related info…',
  'Writing a reply…',
]

const STARTER: Msg = {
  role: 'helm',
  text: 'Hi. Ask me anything about Gary: his current CFO role, results, public-company and SOX work, M&A, payments, technology and apps, education, the work he’s looking for, or how to reach him. Pick a question below or type your own.',
  meta: 'ready',
  follow: STARTER_FOLLOW,
}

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
        follow: reply.follow,
      }
      return copy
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
              <div className="ask-open-row">
                {m.opened.map((id) => (
                  <button key={id} type="button" onClick={() => openApp(id)}>
                    Open {APPS[id].title} →
                  </button>
                ))}
              </div>
            )}
            {i === msgs.length - 1 && !busy && m.follow && m.follow.length > 0 && (
              <div className="ask-chips ask-follow">
                {m.follow.map((q) => (
                  <button key={q} type="button" onClick={() => void run(q)}>
                    {q}
                  </button>
                ))}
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

      <form className="ask-form" onSubmit={onSubmit}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask anything about Gary…"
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
