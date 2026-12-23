import { useEffect, useState, type FormEvent } from 'react'
import { EMAIL, LINKEDIN_URL } from '../os/types'
import { CONTACT_TOPICS, sendContact } from './send'
import { loadPrefs } from '../os/prefs'
import './contact.css'

export function ContactPage() {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')

  useEffect(() => {
    document.title = 'Contact · Gary Jeppesen'
  }, [])

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    setState('sending')
    try {
      await sendContact(form)
      form.reset()
      setState('sent')
    } catch {
      setState('error')
    }
  }

  return (
    <div className={`cp ${loadPrefs().theme === 'night' ? '' : 'cp-light'}`}>
      <header className="cp-top">
        <a className="cp-brand" href="/">
          <span aria-hidden="true">✦</span> JeppOS
        </a>
        <a className="cp-back" href="/">
          Open the desktop →
        </a>
      </header>

      <main className="cp-main">
        <section className="cp-intro">
          <p className="cp-kicker">Contact</p>
          <h1>Let’s talk.</h1>
          <p className="cp-lead">
            Board and advisory roles, fractional CFO or CTO work, apps, or just a
            question. Send a note and I’ll get back to you, usually within a day.
          </p>
          <ul className="cp-ways">
            <li>
              <em>Email</em>
              <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
            </li>
            <li>
              <em>LinkedIn</em>
              <a href={LINKEDIN_URL} target="_blank" rel="noopener">
                linkedin.com/in/garyjeppesen
              </a>
            </li>
            <li>
              <em>Company</em>
              <a href="https://mymetrix.co" target="_blank" rel="noopener">
                mymetrix.co
              </a>
            </li>
            <li>
              <em>Based in</em>
              <span>Parrish, Florida</span>
            </li>
          </ul>
        </section>

        <section className="cp-card" aria-live="polite">
          {state === 'sent' ? (
            <div className="cp-done">
              <h2>Thanks, message sent.</h2>
              <p>I’ll reply to the email address you gave.</p>
              <button type="button" className="cp-btn ghost" onClick={() => setState('idle')}>
                Send another
              </button>
            </div>
          ) : (
            <form className="cp-form" onSubmit={onSubmit}>
              <div className="cp-row">
                <label>
                  Name
                  <input name="name" required autoComplete="name" />
                </label>
                <label>
                  Email
                  <input name="email" type="email" required autoComplete="email" />
                </label>
              </div>
              <label>
                Company (optional)
                <input name="company" autoComplete="organization" />
              </label>
              <label>
                What’s it about?
                <select name="subject" defaultValue={CONTACT_TOPICS[0]}>
                  {CONTACT_TOPICS.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                Message
                <textarea name="message" rows={6} required />
              </label>
              <input
                className="cp-hp"
                type="text"
                name="_honeypot"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
              />
              <button type="submit" className="cp-btn" disabled={state === 'sending'}>
                {state === 'sending' ? 'Sending…' : 'Send message'}
              </button>
              {state === 'error' && (
                <p className="cp-error">
                  That didn’t go through. Please email <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.
                </p>
              )}
            </form>
          )}
        </section>
      </main>

      <footer className="cp-foot">
        <span>© {new Date().getFullYear()} Gary Jeppesen</span>
        <a href="https://mymetrix.co" target="_blank" rel="noopener">
          MyMetrix
        </a>
      </footer>
    </div>
  )
}
