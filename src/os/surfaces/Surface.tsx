import { lazy, Suspense, useState, type FormEvent, type ReactNode } from 'react'
import { AskSurface } from '../AskSurface'
import { NetSurface } from '../NetSurface'
import { ResumeSurface } from '../ResumeSurface'
import { SettingsSurface } from '../SettingsSurface'
import { EMAIL, LINKEDIN_URL, type AppId } from '../types'
import { CONTACT_TOPICS, sendContact } from '../../contact/send'
import { useOs } from '../OsContext'

const ArcadeSurface = lazy(() =>
  import('../games/ArcadeSurface').then((m) => ({ default: m.ArcadeSurface })),
)
const PhotosSurface = lazy(() =>
  import('../PhotosSurface').then((m) => ({ default: m.PhotosSurface })),
)

function SurfaceFallback() {
  return (
    <div className="surface surface-loading" aria-busy="true">
      <p className="surface-kicker">Loading</p>
      <p className="surface-lead">Opening app…</p>
    </div>
  )
}

function Lazy({ children }: { children: ReactNode }) {
  return <Suspense fallback={<SurfaceFallback />}>{children}</Suspense>
}

export function Surface({ appId }: { appId: AppId }) {
  switch (appId) {
    case 'ask':
      return <AskSurface />
    case 'resume':
      return <ResumeSurface />
    case 'dual':
      return <DualSurface />
    case 'build':
      return <BuildSurface />
    case 'ledger':
      return <LedgerSurface />
    case 'metrix':
      return <MetrixSurface />
    case 'mail':
      return <MailSurface />
    case 'links':
      return <NetSurface />
    case 'photos':
      return (
        <Lazy>
          <PhotosSurface />
        </Lazy>
      )
    case 'arcade':
      return (
        <Lazy>
          <ArcadeSurface />
        </Lazy>
      )
    case 'settings':
      return <SettingsSurface />
  }
}

function DualSurface() {
  const [mode, setMode] = useState<'cfo' | 'cto'>('cfo')
  return (
    <div className="surface">
      <p className="surface-kicker">CFO / CTO</p>
      <h2>I’ve worked as CFO and as CTO.</h2>
      <p className="surface-lead">
        Same person, both sides. Useful when a company needs someone who
        understands the books and the systems.
      </p>
      <div className="dual-switch" role="group" aria-label="Role">
        <button
          type="button"
          aria-pressed={mode === 'cfo'}
          onClick={() => setMode('cfo')}
        >
          CFO
        </button>
        <button
          type="button"
          aria-pressed={mode === 'cto'}
          onClick={() => setMode('cto')}
        >
          CTO
        </button>
      </div>
      {mode === 'cfo' ? (
        <div className="dual-panel">
          <h3>As CFO</h3>
          <p>
            I’ve owned finance and operations through growth, turnarounds, and
            a lot of complexity — public companies, private firms, and the public
            sector. Controls, reporting, and keeping the foundation solid while
            everything else moves.
          </p>
          <div className="chip-row">
            {['Budget & treasury', 'Internal controls', 'Reporting', 'Payroll & purchasing', 'Ops finance'].map(
              (c) => (
                <span key={c}>{c}</span>
              ),
            )}
          </div>
        </div>
      ) : (
        <div className="dual-panel">
          <h3>As CTO</h3>
          <p>
            I’ve led product and engineering teams, shipped mobile and web
            platforms, and still write code — including payments systems and
            AI-assisted development in day-to-day work.
          </p>
          <div className="chip-row">
            {['Product leadership', 'Mobile & web', 'Payments / FinTech', 'DevOps', 'AI in practice'].map(
              (c) => (
                <span key={c}>{c}</span>
              ),
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function BuildSurface() {
  type Product = {
    name: string
    status: 'live' | 'testing'
    blurb: string
    links?: { label: string; href: string }[]
  }

  const products: Product[] = [
    {
      name: 'uStor',
      status: 'live',
      blurb:
        'Storage and box organization — what’s in each box, photos, QR labels, and search. Live on iOS and Android under MyMetrix.',
      links: [
        { label: 'ustor.xyz', href: 'https://ustor.xyz' },
        {
          label: 'App Store',
          href: 'https://apps.apple.com/app/ustor-box-organization/id6738139909',
        },
        {
          label: 'Google Play',
          href: 'https://play.google.com/store/apps/details?id=com.mymetrixllc.ustor',
        },
      ],
    },
  ]

  const liveCount = products.filter((p) => p.status === 'live').length
  const testingCount = products.filter((p) => p.status === 'testing').length

  return (
    <div className="surface">
      <p className="surface-kicker">Products</p>
      <h2>What I’ve shipped</h2>
      <p className="surface-lead">
        {liveCount > 0 && testingCount > 0
          ? `${liveCount} live in the stores; ${testingCount} more under MyMetrix in testing.`
          : liveCount > 0
            ? 'Flagship product live in the app stores, built under MyMetrix.'
            : 'Products under MyMetrix.'}
      </p>
      {products.map((p) => (
        <article
          key={p.name}
          className={`build-card ${p.status === 'testing' ? 'muted' : ''}`}
        >
          <p className="surface-kicker">
            {p.status === 'live' ? 'Live · iOS & Android' : 'In testing'}
          </p>
          <h3>{p.name}</h3>
          <p>{p.blurb}</p>
          {p.links && p.links.length > 0 && (
            <div className="surface-actions">
              {p.links.map((link, i) => (
                <a
                  key={link.href}
                  className={`os-btn ${i === 0 ? 'primary' : ''}`}
                  href={link.href}
                  target="_blank"
                  rel="noreferrer"
                >
                  {link.label}
                </a>
              ))}
            </div>
          )}
        </article>
      ))}
    </div>
  )
}

function LedgerSurface() {
  return (
    <div className="surface">
      <p className="surface-kicker">Background</p>
      <h2>Three lanes, one career</h2>
      <p className="surface-lead">
        School-district finance at scale, payments infrastructure, and shipping
        product — not a single track.
      </p>
      <div className="ledger-grid">
        <article>
          <p className="surface-kicker">01 / Finance</p>
          <h3>District-scale CFO</h3>
          <p>
            CFO for one of Florida’s largest school districts: budget, treasury,
            payroll, audit, and purchasing across 80,000+ students, 13,000
            employees, and 130 schools.
          </p>
        </article>
        <article>
          <p className="surface-kicker">02 / Payments</p>
          <h3>FinTech platforms</h3>
          <p>
            A decade-plus in payments — BIN setups with Fiserv and TSYS,
            gateways, underwriting through onboarding. Platforms used by 40,000+
            merchants.
          </p>
        </article>
        <article>
          <p className="surface-kicker">03 / Product</p>
          <h3>Hands-on builder</h3>
          <p>
            Still develops. Led mobile, systems, and web product in Agile and
            DevOps shops — including customer-facing platforms with millions of
            end users.
          </p>
        </article>
      </div>
    </div>
  )
}

function MetrixSurface() {
  return (
    <div className="surface">
      <p className="surface-kicker">Company</p>
      <h2>MyMetrix</h2>
      <p className="surface-lead">
        Fractional CFO and CTO leadership for growing businesses, plus the
        apps Gary builds and ships — uStor, ReadySetGrad and more. This site is
        the personal desk; MyMetrix is the company.
      </p>
      <div className="surface-actions">
        <a
          className="os-btn primary"
          href="https://mymetrix.co"
          target="_blank"
          rel="noopener"
        >
          Visit mymetrix.co ↗
        </a>
      </div>
    </div>
  )
}

function MailSurface() {
  const { openApp } = useOs()
  const [status, setStatus] = useState<{ tone: 'ok' | 'error'; text: string } | null>(
    null,
  )
  const [sending, setSending] = useState(false)

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSending(true)
    setStatus(null)
    const form = e.currentTarget
    try {
      await sendContact(form)
      setStatus({ tone: 'ok', text: 'Message sent. I’ll get back to you.' })
      form.reset()
    } catch {
      setStatus({
        tone: 'error',
        text: `Couldn’t send via the form. Email ${EMAIL} instead.`,
      })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="surface">
      <p className="surface-kicker">Contact</p>
      <h2>Mail</h2>
      <p className="surface-lead">
        Email works best. Use the form below, or write directly.
      </p>
      <div className="surface-actions">
        <a className="os-btn primary" href={`mailto:${EMAIL}`}>
          {EMAIL}
        </a>
        <a className="os-btn" href={LINKEDIN_URL} target="_blank" rel="noreferrer">
          LinkedIn
        </a>
        <a className="os-btn" href="/contact">
          Contact page
        </a>
        <button type="button" className="os-btn" onClick={() => openApp('ask')}>
          Ask instead
        </button>
      </div>
      <form className="mail-form" onSubmit={onSubmit}>
        <label>
          Name
          <input name="name" required autoComplete="name" />
        </label>
        <label>
          Email
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          About
          <select name="subject" defaultValue={CONTACT_TOPICS[0]}>
            {CONTACT_TOPICS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Message
          <textarea name="message" rows={5} required />
        </label>
        <input
          className="cp-hp"
          style={{ position: 'absolute', left: -9999, width: 1, height: 1, opacity: 0 }}
          type="text"
          name="_honeypot"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
        />
        <button type="submit" className="os-btn primary" disabled={sending}>
          {sending ? 'Sending…' : 'Send'}
        </button>
        {status && (
          <p className={`mail-status ${status.tone}`}>{status.text}</p>
        )}
      </form>
    </div>
  )
}
