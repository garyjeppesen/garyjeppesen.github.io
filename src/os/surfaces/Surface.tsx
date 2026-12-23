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

type AppLink = { label: string; href: string }

type Product = {
  name: string
  platforms: string
  blurb: string
  site: AppLink
  stores: AppLink[]
}

// Our own apps that are public on the App Store / Google Play (checked 2026-12-22).
const PRODUCTS: Product[] = [
  {
    name: 'NoRummage',
    platforms: 'iOS & Android',
    blurb: 'Know what’s in every box. Label it, take a photo, and search for it when you need it.',
    site: { label: 'norummage.com', href: 'https://norummage.com' },
    stores: [
      { label: 'App Store', href: 'https://apps.apple.com/us/app/norummage-home-inventory/id6738139909' },
      { label: 'Google Play', href: 'https://play.google.com/store/apps/details?id=com.mymetrixllc.ustor' },
    ],
  },
  {
    name: 'PetLoo',
    platforms: 'iOS & Android',
    blurb: 'A shared log for feeding, walks and meds, so everyone in the house knows what’s been done.',
    site: { label: 'petloo.dev', href: 'https://petloo.dev' },
    stores: [
      { label: 'App Store', href: 'https://apps.apple.com/us/app/petloo-pet-care-log/id6839395081' },
      { label: 'Google Play', href: 'https://play.google.com/store/apps/details?id=com.mymetrixllc.petloo' },
    ],
  },
  {
    name: 'PinParkSpot',
    platforms: 'iOS',
    blurb: 'Saves where you parked and reminds you before the meter runs out.',
    site: { label: 'pinparkspot.com', href: 'https://pinparkspot.com' },
    stores: [{ label: 'App Store', href: 'https://apps.apple.com/us/app/pinparkspot/id6744779769' }],
  },
]

function BuildSurface() {
  return (
    <div className="surface">
      <p className="surface-kicker">Apps</p>
      <h2>What we’ve built</h2>
      <p className="surface-lead">
        We’ve designed and shipped dozens of apps for individuals and companies.
        Most are in the App Store and Google Play under our clients’ names, and
        many more are internal tools that run part or all of a business, so we
        can’t list them here. These are our own.
      </p>

      <div className="build-grid">
        {PRODUCTS.map((p) => (
          <article key={p.name} className="build-card">
            <p className="surface-kicker">Live · {p.platforms}</p>
            <h3>{p.name}</h3>
            <p>{p.blurb}</p>
            <div className="surface-actions">
              {p.stores.map((link, i) => (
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
              <a className="os-btn" href={p.site.href} target="_blank" rel="noreferrer">
                {p.site.label} ↗
              </a>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}

const ENGAGEMENTS = [
  'Interim or fractional CFO / CTO',
  'M&A due diligence and integration',
  'Payments strategy and processor platforms',
  'SOX, PCI and SOC readiness',
  'Finance systems, ERP and data warehouse projects',
  'Putting AI to work in finance and engineering',
]

function LedgerSurface() {
  const { openApp } = useOs()
  return (
    <div className="surface">
      <p className="surface-kicker">Background</p>
      <h2>Enterprise finance and technology leadership</h2>
      <p className="surface-lead">
        30+ years as CFO, COO and CTO, most recently CFO of a $1.8 billion
        organization with 12,000 employees. Public-company SEC reporting and SOX,
        payments platforms, and 24 acquisitions. Available as a fractional
        executive or for defined projects, for companies in the $5–50 billion
        range.
      </p>
      <div className="ledger-grid">
        <article>
          <p className="surface-kicker">01 / Finance</p>
          <h3>CFO of a $1.8 billion organization</h3>
          <p>
            CFO of Pinellas County Schools, Florida’s ninth-largest school
            district: 12,000 employees and 124 schools. Leads budgeting and
            forecasting, accounting and reporting, payroll, purchasing, treasury,
            investments and debt, and is the district’s financial voice with the
            board, auditors and rating agencies, including a $225 million annual
            note program.
          </p>
        </article>
        <article>
          <p className="surface-kicker">02 / Transformation</p>
          <h3>$76.8 million in recurring savings</h3>
          <p>
            Led right-sizing through declining enrollment: about 1,425 positions
            and $76.8 million in recurring costs over two budgets. Cut the finance
            division’s own costs 15%, moved 44 schools to shared finance services
            with nearly half the staff, and automated cash posting, approvals and
            budget reporting. Nearly half the finance team now uses AI every day.
          </p>
        </article>
        <article>
          <p className="surface-kicker">03 / Public company</p>
          <h3>SEC reporting and SOX</h3>
          <p>
            VP of Finance and Reporting at a publicly traded timeshare and land
            development company: SEC filings, accounting for swaps and
            mortgage-backed securitizations, and a monthly close cut from 25 days
            to under 10. Then Senior IT Auditor at Mandalay Resort Group, a $2.5
            billion public company, building its SOX 404 IT controls. Former CISA.
          </p>
        </article>
        <article>
          <p className="surface-kicker">04 / Growth &amp; M&amp;A</p>
          <h3>$10M to $60M, 24 deals</h3>
          <p>
            CFO, then COO and CTO, of an Inc. 5000 payments company. Helped grow
            revenue from $10 million to $60 million and worked on 24 acquisitions
            and mergers, leading the systems and operations integration.
          </p>
        </article>
        <article>
          <p className="surface-kicker">05 / Payments &amp; technology</p>
          <h3>Platforms at scale</h3>
          <p>
            Built full-service card processing platforms on Fiserv and TSYS, used
            by 40,000+ merchants, and led product and engineering on
            customer-facing platforms with millions of end users. The data and
            support systems around them lifted staff productivity 225% and cut
            customer attrition from 39% to 14%, worth $1.5 million a year. Still
            writes code: three apps live in the app stores, and dozens more built
            for clients.
          </p>
        </article>
      </div>

      <div className="ledger-engage">
        <p className="surface-kicker">Fractional and project work</p>
        <ul>
          {ENGAGEMENTS.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
        <div className="surface-actions">
          <button type="button" className="os-btn primary" onClick={() => openApp('mail')}>
            Discuss a project
          </button>
          <button type="button" className="os-btn" onClick={() => openApp('resume')}>
            View resume
          </button>
        </div>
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
        Fractional CFO and CTO leadership and project work for enterprises and
        growing businesses. We also build software: dozens of apps for clients,
        internal tools that run their businesses, and our own apps, NoRummage,
        PetLoo and PinParkSpot. This site is the personal desk; MyMetrix is the
        company.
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
      <h2>Get in touch</h2>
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
