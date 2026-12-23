import { Download, Link2, Mail, Printer } from 'lucide-react'
import { EMAIL, LINKEDIN_URL } from './types'
import { useOs } from './OsContext'

/**
 * Structured resume for JeppOS. Drop a PDF at public/resume.pdf anytime —
 * the Download button will prefer it when present (same path).
 */
const PDF_PATH = '/resume.pdf'

export function ResumeSurface() {
  const { openApp } = useOs()

  function printResume() {
    document.body.classList.add('printing-resume')
    window.print()
    window.setTimeout(() => document.body.classList.remove('printing-resume'), 500)
  }

  async function downloadResume() {
    try {
      const res = await fetch(PDF_PATH, { method: 'HEAD' })
      if (res.ok) {
        const a = document.createElement('a')
        a.href = PDF_PATH
        a.download = 'Gary-Jeppesen-Resume.pdf'
        a.click()
        return
      }
    } catch {
      /* fall through */
    }
    printResume()
  }

  return (
    <div className="surface resume-surface">
      <div className="resume-toolbar no-print">
        <p className="surface-kicker">Resume</p>
        <div className="resume-toolbar-actions">
          <button type="button" className="os-btn" onClick={printResume}>
            <Printer size={14} /> Print
          </button>
          <button type="button" className="os-btn" onClick={downloadResume}>
            <Download size={14} /> PDF
          </button>
          <button type="button" className="os-btn primary" onClick={() => openApp('mail')}>
            <Mail size={14} /> Contact
          </button>
        </div>
      </div>

      <article className="resume-doc" id="jeppos-resume">
        <header className="resume-head">
          <div>
            <h1>Gary Jeppesen</h1>
            <p className="resume-title">CFO · CTO · Product builder</p>
            <p className="resume-locale">Parrish, FL</p>
          </div>
          <div className="resume-contacts">
            <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
            <a href={LINKEDIN_URL} target="_blank" rel="noreferrer">
              <Link2 size={13} /> linkedin.com/in/garyjeppesen
            </a>
            <a href="https://mymetrix.co" target="_blank" rel="noreferrer">
              mymetrix.co
            </a>
            <a href="https://norummage.com" target="_blank" rel="noreferrer">
              norummage.com
            </a>
          </div>
        </header>

        <section className="resume-section">
          <h2>Summary</h2>
          <p>
            Finance and technology executive with 30+ years as CFO, COO and CTO:
            CFO of a $1.8 billion organization, public-company SEC reporting and
            SOX, payments platforms, and 24 acquisitions. I still write software. Available for
            fractional CFO/CTO roles, defined projects, and board or advisory seats.
          </p>
        </section>

        <section className="resume-section">
          <h2>Experience highlights</h2>

          <div className="resume-job">
            <div className="resume-job-head">
              <h3>Chief Financial Officer</h3>
              <span>Pinellas County Schools · Florida</span>
            </div>
            <p>
              CFO of Florida’s ninth-largest school district since 2024: a $1.8
              billion organization with 12,000 employees and 124 schools. Led
              right-sizing that removed about 1,425 positions and $76.8 million in
              recurring costs, cut finance division costs 15%, centralized finance
              for 44 schools with nearly half the staff, automated cash posting and
              approvals, and brought AI into daily use across the finance team.
              Financial lead with the board, auditors and rating agencies, including
              the $225 million annual tax anticipation notes.
            </p>
          </div>

          <div className="resume-job">
            <div className="resume-job-head">
              <h3>CFO, then COO / CTO</h3>
              <span>MiCamp Solutions · payments · 2013–2023</span>
            </div>
            <p>
              Executive team of an Inc. 5000 payments company. Helped grow revenue
              from $10 million to $60 million, worked on 24 acquisitions and mergers, set up Fiserv
              and TSYS processing platforms, raised support productivity 225% and cut
              customer attrition from 39% to 14%.
            </p>
          </div>

          <div className="resume-job">
            <div className="resume-job-head">
              <h3>Senior IT Auditor</h3>
              <span>Mandalay Resort Group · $2.5B public company</span>
            </div>
            <p>
              Built the IT controls for the company’s Sarbanes-Oxley 404 program
              across corporate IT and 12 decentralized IT departments, and set up the IT
              audit function.
            </p>
          </div>

          <div className="resume-job">
            <div className="resume-job-head">
              <h3>VP, Finance &amp; Reporting</h3>
              <span>MEGO Financial · public company</span>
            </div>
            <p>
              Prepared and reviewed SEC filings, accounted for swaps and
              mortgage-backed securitizations, supported 3 acquisitions, and cut the
              monthly close from 25 days to under 10.
            </p>
          </div>

          <div className="resume-job">
            <div className="resume-job-head">
              <h3>Payments / FinTech leadership</h3>
              <span>10+ years</span>
            </div>
            <p>
              Full BIN setups with Fiserv and TSYS, gateway work, underwriting through
              onboarding and support. Platforms used by 40,000+ merchants.
            </p>
          </div>

          <div className="resume-job">
            <div className="resume-job-head">
              <h3>CTO / product &amp; engineering</h3>
              <span>Mobile, web, enterprise tools</span>
            </div>
            <p>
              Led mid-sized teams building customer-facing and internal systems —
              architecture, delivery, CI/CD, and day-to-day use of AI in development.
              Includes platforms with millions of end users.
            </p>
          </div>

          <div className="resume-job">
            <div className="resume-job-head">
              <h3>Founder · MyMetrix</h3>
              <span>Software, consulting, fractional CFO/CTO</span>
            </div>
            <p>
              Software, consulting, and fractional CFO/CTO work. Built and
              shipped <strong>NoRummage</strong> (home and storage inventory),{' '}
              <strong>PetLoo</strong> (shared pet care log) and{' '}
              <strong>PinParkSpot</strong> (parking reminder), plus dozens of apps
              and internal business tools built for clients.
            </p>
          </div>
        </section>

        <section className="resume-section">
          <h2>Core strengths</h2>
          <div className="resume-chips">
            {[
              'Budget & treasury',
              'Internal controls',
              'Payroll & purchasing',
              'Payments / FinTech',
              'Product delivery',
              'Mobile & web',
              'AI in the workflow',
              'DevOps / CI/CD',
              'Team productivity',
              'CFO + CTO experience',
            ].map((c) => (
              <span key={c}>{c}</span>
            ))}
          </div>
        </section>

        <section className="resume-section">
          <h2>Selected products</h2>
          <ul className="resume-list">
            <li>
              <strong>NoRummage</strong> — live on App Store &amp; Google Play; norummage.com
            </li>
            <li>
              <strong>PetLoo</strong> — live on App Store &amp; Google Play; petloo.dev
            </li>
            <li>
              <strong>PinParkSpot</strong> — live on the App Store; pinparkspot.com
            </li>
            <li>
              <strong>JeppOS</strong> — this site
            </li>
            <li>
              <strong>MyMetrix</strong> — software studio & consulting
            </li>
          </ul>
        </section>

        <section className="resume-section">
          <h2>Education &amp; certifications</h2>
          <ul className="resume-list">
            <li>MBA, Finance &amp; Economics · University of Nevada, Las Vegas</li>
            <li>BS, Business Administration, Economics · University of Montana</li>
            <li>Certified Information Systems Auditor (CISA), previously held</li>
            <li>In progress: Certified Public Finance Officer (CPFO), Certified Management Accountant (CMA)</li>
          </ul>
        </section>

        <section className="resume-section">
          <h2>Focus</h2>
          <p>
            Fractional CFO/CTO and project work (M&amp;A integration, payments,
            SOX/PCI readiness, finance systems and data), plus board and advisory
            seats. Reach out by email.
          </p>
        </section>

        <footer className="resume-foot">
          <span>garyjeppesen.com</span>
          <span className="no-print">
            Need a PDF version?{' '}
            <button type="button" className="text-link" onClick={() => openApp('mail')}>
              Email Gary
            </button>
          </span>
        </footer>
      </article>
    </div>
  )
}
