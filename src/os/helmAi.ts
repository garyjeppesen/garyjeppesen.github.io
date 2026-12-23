import type { AppId } from './types'

/**
 * Ask: a small knowledge base about Gary, answered on the device (no AI service).
 * Each topic has weighted keywords; the topic with the highest score answers.
 * Facts come from Gary's current resume and the rest of the site.
 */

export type HelmReply = {
  text: string
  /** Windows the answer points to, offered as buttons. */
  open?: AppId[]
  /** Follow-up questions offered as chips. */
  follow?: string[]
}

type Topic = {
  id: string
  /** Keyword or phrase → weight. Phrases match as substrings; single words match whole words. */
  keys: Record<string, number>
  reply: HelmReply
}

const TOPICS: Topic[] = [
  {
    id: 'intro',
    keys: { who: 2, gary: 1, about: 1, bio: 3, background: 2, introduce: 3, summary: 2, overview: 2, 'tell me': 1 },
    reply: {
      text: 'Gary Jeppesen is a finance and technology executive with 30+ years as CFO, COO and CTO. He is CFO of Pinellas County Schools, a $1.8 billion organization with 12,000 employees. Before that he spent ten years at MiCamp Solutions, an Inc. 5000 payments company, as CFO and then COO/CTO, and earlier did SEC reporting at a public company and SOX 404 work at Mandalay Resort Group. Through his company, MyMetrix, he takes on fractional executive roles and defined projects, and he still writes software.',
      open: ['resume', 'ledger'],
      follow: ['What is he doing now?', 'What kind of work is he looking for?', 'What results has he delivered?'],
    },
  },
  {
    id: 'availability',
    keys: { available: 3, availability: 3, fractional: 3, interim: 3, project: 2, projects: 2, hire: 2, engage: 2, engagement: 3, looking: 2, services: 2, offer: 1, 'work with': 3, consulting: 2, consultant: 2, help: 1 },
    reply: {
      text: 'Gary is available as a fractional or interim CFO or CTO, for board and advisory seats, and for defined projects, mainly for companies in the $5–50 billion range. Typical projects: M&A due diligence and integration, payments strategy and processor platforms, SOX, PCI and SOC readiness, finance systems, ERP and data warehouse work, and putting AI to work in finance and engineering.',
      open: ['ledger', 'mail'],
      follow: ['How do I get in touch?', 'Does he do board work?', 'What does an M&A project look like?'],
    },
  },
  {
    id: 'board',
    keys: { board: 3, boards: 3, advisory: 3, advisor: 3, director: 2, directors: 2, governance: 3, 'audit committee': 4 },
    reply: {
      text: 'Gary is open to board and advisory seats. He reports to an elected school board today, presents budgets at public hearings, and works with auditors, the State Auditor General and rating agencies. He brings CFO and CTO experience, public-company SEC reporting, SOX 404 controls work, a former CISA certification and 24 acquisitions, which fits audit, finance and technology committees.',
      open: ['resume'],
      follow: ['What is his public company experience?', 'What does he do as CFO now?', 'How do I get in touch?'],
    },
  },
  {
    id: 'pinellas',
    keys: { now: 2, current: 3, currently: 3, today: 1, pinellas: 4, school: 3, schools: 3, district: 3, education: 1, 'public sector': 4, government: 2, cfo: 2 },
    reply: {
      text: 'Since 2024 Gary has been CFO of Pinellas County Schools, Florida’s ninth-largest school district: a $1.8 billion organization with 74,000 students, 12,000 employees and 124 schools. He leads budgeting and forecasting, accounting and financial reporting, payroll, purchasing, treasury and investments, debt management and credit ratings, and is the district’s financial voice with the Superintendent, School Board, auditors and rating agencies.',
      open: ['ledger', 'resume'],
      follow: ['What savings has he delivered?', 'How has he used automation and AI?', 'Does he handle debt and ratings?'],
    },
  },
  {
    id: 'savings',
    keys: { savings: 4, saved: 3, save: 2, cost: 3, costs: 3, cut: 2, cuts: 2, reduce: 2, reduction: 3, rightsizing: 4, 'right-sizing': 4, 'right sizing': 4, results: 3, achievements: 3, accomplishments: 3, impact: 2, restructuring: 3, efficiency: 2 },
    reply: {
      text: 'Highlights: at Pinellas County Schools he drove right-sizing during declining enrollment, about 1,425 positions and $76.8 million in recurring costs over two budgets. He cut the finance division’s own costs 15%, moved 44 schools onto shared finance services with nearly 50% fewer staff, and is rebuilding General Fund reserves. At MiCamp he helped grow revenue from $10 million to $60 million, raised support productivity 225% and cut customer attrition from 39% to 14%, worth more than $1.5 million a year.',
      open: ['ledger'],
      follow: ['How has he used automation and AI?', 'Tell me about MiCamp', 'What kind of work is he looking for?'],
    },
  },
  {
    id: 'automation',
    keys: { automation: 4, automate: 4, automated: 3, ai: 3, 'artificial intelligence': 4, workflow: 3, workflows: 3, digital: 2, transformation: 3, paperless: 3, process: 2, modernize: 3 },
    reply: {
      text: 'At Pinellas Gary sponsored and helped design district-wide automation: bank-to-ledger cash posting, electronic approvals replacing paper forms, and self-service budget reporting for school and department leaders. He led the finance division’s adoption of AI tools, with nearly half of finance staff now using them for analysis, reporting and process work. He also uses AI every day in his own software development.',
      open: ['ledger'],
      follow: ['What is his technology background?', 'What savings has he delivered?', 'Can he help with an AI project?'],
    },
  },
  {
    id: 'ai-project',
    keys: { 'ai project': 5, 'ai strategy': 5, 'ai adoption': 5, 'help with ai': 5, 'use ai': 4, llm: 4, chatgpt: 3, claude: 3, copilot: 3 },
    reply: {
      text: 'Yes. Putting AI to work in finance and engineering is one of the projects Gary takes on: picking the right uses, rolling tools out to staff with sensible controls, and automating reporting and process work. He has done this across a large public finance team and uses AI daily in the apps and tools MyMetrix builds.',
      open: ['metrix', 'mail'],
      follow: ['How do I get in touch?', 'What apps has he built?'],
    },
  },
  {
    id: 'treasury',
    keys: { treasury: 4, debt: 4, bonds: 4, bond: 4, rating: 3, ratings: 4, investments: 3, investment: 2, cash: 2, tan: 3, 'tax anticipation': 5, reserves: 3, liquidity: 3, banking: 2 },
    reply: {
      text: 'Treasury and debt are part of Gary’s role at Pinellas: investments, debt management, credit ratings and the annual tax anticipation notes program, $225 million for FY2026/27. He works directly with the rating agencies and is rebuilding General Fund reserves. At MiCamp and earlier companies he also ran day-to-day treasury.',
      open: ['ledger'],
      follow: ['What savings has he delivered?', 'Does he do board work?'],
    },
  },
  {
    id: 'reporting',
    keys: { reporting: 3, reports: 2, kpi: 4, kpis: 4, forecast: 3, forecasting: 3, budget: 3, budgeting: 3, close: 2, 'month end': 4, 'month-end': 4, fpa: 4, 'fp&a': 4, analytics: 2, dashboards: 3 },
    reply: {
      text: 'Gary set up a regular reporting cadence at Pinellas: timely financial results, forecasts, performance analytics and KPIs for executives. Earlier, at a public company, he cut the monthly close from 25 days to under 10. He has built budgeting, forecasting and dashboard systems at every company he has worked for, often coding them himself.',
      open: ['ledger'],
      follow: ['What data tools does he use?', 'What is his public company experience?'],
    },
  },
  {
    id: 'sec',
    keys: { sec: 4, public: 2, 'public company': 5, 'publicly traded': 5, filings: 4, '10-k': 4, '10-q': 4, securitization: 4, securitizations: 4, swaps: 4, gaap: 3, mego: 4, leisure: 2, timeshare: 2 },
    reply: {
      text: 'From 1995 to 2003 Gary was at MEGO Financial (later Leisure Industries), a publicly traded timeshare and land development company, rising to VP of Finance and Reporting. He prepared and reviewed SEC filings, handled the accounting for interest rate swaps and mortgage-backed securitizations, and cut the monthly close from 25 days to under 10. He then joined Mandalay Resort Group, a $2.5 billion public company, as Senior IT Auditor for its SOX 404 program.',
      open: ['ledger', 'resume'],
      follow: ['What SOX and audit experience does he have?', 'What did he do after that?'],
    },
  },
  {
    id: 'sox',
    keys: { sox: 5, sarbanes: 5, '404': 4, audit: 3, auditor: 3, controls: 4, 'internal controls': 5, cisa: 5, pci: 4, soc: 4, compliance: 4, mandalay: 5, risk: 2 },
    reply: {
      text: 'At Mandalay Resort Group, a $2.5 billion public casino company, Gary was Senior IT Auditor reporting to the Chief Internal Auditor and built the IT internal controls for its first Sarbanes-Oxley 404 program. He previously held the CISA (Certified Information Systems Auditor) certification. At MiCamp he led PCI and SOC compliance for the payments business, and at Pinellas he works with external auditors and the State Auditor General.',
      open: ['ledger'],
      follow: ['What is his public company experience?', 'Tell me about payments'],
    },
  },
  {
    id: 'ma',
    keys: { 'm&a': 5, acquisition: 4, acquisitions: 5, merger: 4, mergers: 5, deals: 3, 'due diligence': 5, diligence: 4, integration: 4, integrate: 3, acquire: 3 },
    reply: {
      text: 'Gary worked on 24 acquisitions and mergers at MiCamp Solutions, providing the technical and financial analysis and leading the integration of systems and operations so each acquired company fit cleanly into the business. Due diligence and post-deal integration are among the projects he takes on today.',
      open: ['ledger'],
      follow: ['Tell me about MiCamp', 'What kind of work is he looking for?'],
    },
  },
  {
    id: 'micamp',
    keys: { micamp: 5, growth: 3, grew: 3, revenue: 3, 'inc 5000': 5, coo: 3, operations: 2, startup: 1, scale: 1 },
    reply: {
      text: 'From 2013 to 2023 Gary was on the executive team of MiCamp Solutions, an Inc. 5000 merchant services and payments company: CFO for five years, then COO and CTO. Revenue grew from $10 million to $60 million. He worked on 24 acquisitions, set up full-service processing platforms with Fiserv and TSYS, raised support productivity 225%, lifted satisfactory support responses from 35% to 93% and cut customer attrition from 39% to 14%.',
      open: ['ledger', 'resume'],
      follow: ['Tell me about payments', 'What M&A has he done?', 'What is his technology background?'],
    },
  },
  {
    id: 'payments',
    keys: { payments: 4, payment: 4, fintech: 4, fiserv: 5, tsys: 5, merchant: 4, merchants: 4, processing: 3, processor: 4, cards: 3, card: 2, gateway: 3, bin: 3, acquiring: 4, iso: 2 },
    reply: {
      text: 'Gary spent a decade in payments. At MiCamp he helped set up full-service provider platforms with both Fiserv and TSYS, from the negotiations and legal work through operations, systems integration, data and dashboards, and the platforms grew to serve 40,000+ merchants. He also worked on gateways, underwriting, onboarding and support, and led PCI and SOC compliance. Payments strategy and processor platforms are among the projects he takes on.',
      open: ['ledger'],
      follow: ['Tell me about MiCamp', 'What SOX and audit experience does he have?'],
    },
  },
  {
    id: 'tech',
    keys: { cto: 4, tech: 3, technology: 3, engineering: 3, software: 3, developer: 3, code: 3, coding: 3, programming: 3, languages: 3, stack: 3, cloud: 3, aws: 3, azure: 3, swift: 3, kotlin: 3, python: 2, architecture: 3, devops: 3 },
    reply: {
      text: 'Gary has been CTO twice, at MiCamp and at Vacation Business Services, and still writes code. He has led product and engineering on customer-facing platforms with millions of end users, and works in C#/.NET, Python, Swift, Java/Kotlin, VB.NET and SQL, on Google Cloud, Azure and AWS, with AI in day-to-day development. MyMetrix has shipped three apps of its own and dozens for clients.',
      open: ['dual', 'build'],
      follow: ['What apps has he built?', 'What data tools does he use?', 'How has he used automation and AI?'],
    },
  },
  {
    id: 'data',
    keys: { data: 3, sql: 3, mssql: 4, tableau: 4, 'power bi': 5, powerbi: 5, excel: 3, warehouse: 4, bi: 3, 'business intelligence': 5, analysis: 2, erp: 4 },
    reply: {
      text: 'Gary works hands-on with data: MSSQL, Tableau, Microsoft Power BI, Python and Excel to collect, clean, store, analyze and report large data sets for executives, boards and outside stakeholders. He has built data warehouses and dashboards for payments platforms, and finance systems, ERP and data warehouse projects are among the work he takes on.',
      open: ['ledger'],
      follow: ['What is his technology background?', 'What kind of work is he looking for?'],
    },
  },
  {
    id: 'apps',
    keys: { apps: 4, app: 3, 'app store': 5, 'google play': 5, ios: 3, android: 3, mobile: 3, products: 3, product: 2, shipped: 3, built: 2 },
    reply: {
      text: 'MyMetrix’s own apps in the stores: NoRummage, a home and storage inventory app (iOS and Android); PetLoo, a pet care log (iOS and Android); and PinParkSpot, a parking spot reminder (iOS). Beyond those, MyMetrix has built dozens of apps for individuals and companies, published under the clients’ own names, plus many internal tools that run part or all of a business.',
      open: ['build'],
      follow: ['What is NoRummage?', 'What is PetLoo?', 'What client work has he done?'],
    },
  },
  {
    id: 'norummage',
    keys: { norummage: 6, inventory: 3, storage: 3, ustor: 5 },
    reply: {
      text: 'NoRummage is a home and storage inventory app for iOS and Android: label each box, take a photo of what’s inside, and search for it when you need it. It is on the App Store and Google Play, and at norummage.com.',
      open: ['build'],
      follow: ['What is PetLoo?', 'What is PinParkSpot?'],
    },
  },
  {
    id: 'petloo',
    keys: { petloo: 6, pet: 4, pets: 4, dog: 3, cat: 3 },
    reply: {
      text: 'PetLoo is a shared pet care log for iOS and Android: feeding, walks and meds, so everyone in the house knows what’s been done. It is on the App Store and Google Play, and at petloo.dev.',
      open: ['build'],
      follow: ['What is NoRummage?', 'What is PinParkSpot?'],
    },
  },
  {
    id: 'pinparkspot',
    keys: { pinparkspot: 6, parking: 4, park: 3, car: 2 },
    reply: {
      text: 'PinParkSpot is an iPhone app that saves where you parked and reminds you before the meter runs out. It is on the App Store, and at pinparkspot.com.',
      open: ['build'],
      follow: ['What is NoRummage?', 'What is PetLoo?'],
    },
  },
  {
    id: 'clients',
    keys: { client: 3, clients: 4, 'client work': 5, 'internal tools': 5, tools: 2, custom: 3, portfolio: 3, 'case study': 4, examples: 2 },
    reply: {
      text: 'Most of what MyMetrix builds is for clients: dozens of apps for individuals and companies, published in the App Store and Google Play under the clients’ own names, and internal business tools that run parts or all of a business, from sales and commission tracking to operations dashboards. Because the work belongs to the clients, it is not listed on this site; ask about it directly.',
      open: ['build', 'mail'],
      follow: ['How do I get in touch?', 'What apps has he built?'],
    },
  },
  {
    id: 'mymetrix',
    keys: { mymetrix: 6, company: 3, firm: 3, business: 1, llc: 4 },
    reply: {
      text: 'MyMetrix LLC is Gary’s company in Tampa Bay, Florida. It provides fractional CFO and CTO leadership and project work (M&A integration, payments, SOX/PCI/SOC readiness, finance systems and AI), builds apps and internal tools for clients, and publishes its own apps. See mymetrix.co.',
      open: ['metrix'],
      follow: ['What apps has he built?', 'What kind of work is he looking for?', 'How do I get in touch?'],
    },
  },
  {
    id: 'history',
    keys: { history: 3, career: 3, previous: 3, earlier: 3, before: 2, past: 2, jobs: 3, roles: 2, timeline: 4, 'work history': 5, exploria: 5, 'summer bay': 5, vacation: 3, hospitality: 3, casino: 3, gaming: 2 },
    reply: {
      text: 'Career in order: VP Finance & Reporting at MEGO Financial, a public timeshare and land developer (1995–2003); Senior IT Auditor at Mandalay Resort Group (2003–2005); CFO of Exploria Resorts / IMI Partners, a multi-resort timeshare sales company (2005–2010); CTO and CFO of Vacation Business Services, a web platform start-up where he wrote the sales and commission system (2010–2013); CFO then COO/CTO of MiCamp Solutions (2013–2023); and CFO of Pinellas County Schools (2024–present).',
      open: ['resume'],
      follow: ['What is he doing now?', 'Tell me about MiCamp', 'What is his public company experience?'],
    },
  },
  {
    id: 'industries',
    keys: { industries: 5, industry: 4, sectors: 4, sector: 3, verticals: 4 },
    reply: {
      text: 'Gary has worked in the public sector (a $1.8 billion school district), payments and fintech, hospitality and gaming (Mandalay Resort Group, timeshare and resorts), real estate finance (land development and mortgage-backed securitizations) and software. The common thread is finance and technology together.',
      open: ['resume'],
      follow: ['Show me his career history', 'What kind of work is he looking for?'],
    },
  },
  {
    id: 'education',
    keys: { education: 4, degree: 4, degrees: 4, mba: 5, university: 4, college: 4, school: 1, unlv: 5, montana: 5, studied: 3 },
    reply: {
      text: 'Gary has an MBA in Finance and Economics from the University of Nevada, Las Vegas, and a BS in Business Administration and Economics from the University of Montana.',
      open: ['resume'],
      follow: ['What certifications does he have?', 'Show me his career history'],
    },
  },
  {
    id: 'certs',
    keys: { certification: 5, certifications: 5, certified: 4, certificate: 4, cisa: 3, cpfo: 5, cma: 5, cpa: 4, license: 3 },
    reply: {
      text: 'Gary previously held the CISA (Certified Information Systems Auditor). He is working toward the CPFO (Certified Public Finance Officer) and the CMA (Certified Management Accountant).',
      open: ['resume'],
      follow: ['Where did he go to school?', 'What SOX and audit experience does he have?'],
    },
  },
  {
    id: 'experience',
    keys: { experience: 3, years: 3, 'how long': 4, senior: 2, seniority: 3 },
    reply: {
      text: 'More than 30 years, most of it as an executive: CFO at four organizations, COO and CTO at MiCamp, CTO at Vacation Business Services, plus public-company SEC reporting and SOX 404 work early on. He has run finance for organizations from start-ups to a $1.8 billion public entity.',
      open: ['resume'],
      follow: ['Show me his career history', 'What results has he delivered?'],
    },
  },
  {
    id: 'leadership',
    keys: { leadership: 4, lead: 2, leader: 3, manage: 2, management: 3, team: 3, teams: 3, style: 3, people: 2, staff: 2 },
    reply: {
      text: 'Gary leads large finance teams today and has run executive teams in fast-growing private companies. His approach, by his record: clear reporting and KPIs so everyone sees the same numbers, redesigning jobs and workflows rather than adding headcount, automating manual work, and working openly with boards, auditors and the public.',
      open: ['resume'],
      follow: ['What results has he delivered?', 'Does he do board work?'],
    },
  },
  {
    id: 'rates',
    keys: { rate: 4, rates: 4, price: 4, pricing: 5, cost: 1, fee: 4, fees: 4, charge: 3, budget: 1, retainer: 5, hourly: 5 },
    reply: {
      text: 'Fees depend on scope: a fractional role, a fixed project, or advisory hours. Send a short note through Contact with what you need and the timing, and Gary will reply with options.',
      open: ['mail'],
      follow: ['What kind of work is he looking for?', 'How do I get in touch?'],
    },
  },
  {
    id: 'location',
    keys: { where: 3, location: 4, located: 4, based: 4, live: 2, lives: 3, florida: 4, tampa: 4, parrish: 4, remote: 4, travel: 4, onsite: 4, 'on-site': 4, timezone: 4 },
    reply: {
      text: 'Gary is based in the Tampa Bay area of Florida (Eastern time). For remote, on-site or hybrid arrangements and travel, mention what you need when you get in touch.',
      open: ['mail'],
      follow: ['How do I get in touch?', 'What kind of work is he looking for?'],
    },
  },
  {
    id: 'contact',
    keys: { contact: 5, email: 4, reach: 4, message: 3, talk: 3, call: 3, meeting: 3, meet: 3, schedule: 3, calendar: 3, phone: 3, connect: 2, 'get in touch': 6 },
    reply: {
      text: 'Email gary@mymetrix.co, or use the Contact window to send a message straight from this site. LinkedIn: linkedin.com/in/garyjeppesen.',
      open: ['mail', 'links'],
      follow: ['What kind of work is he looking for?', 'Can I download his resume?'],
    },
  },
  {
    id: 'resume',
    keys: { resume: 5, cv: 5, 'résumé': 5, pdf: 4, download: 3, print: 2 },
    reply: {
      text: 'The Resume window has his full resume. Use Download for the PDF, or Print.',
      open: ['resume'],
      follow: ['Show me his career history', 'What results has he delivered?'],
    },
  },
  {
    id: 'linkedin',
    keys: { linkedin: 6, social: 3, profile: 3, network: 2, github: 3 },
    reply: {
      text: 'LinkedIn: linkedin.com/in/garyjeppesen. The Links window has his other links.',
      open: ['links'],
      follow: ['How do I get in touch?'],
    },
  },
  {
    id: 'arcade',
    keys: { arcade: 5, game: 4, games: 5, play: 3, tetris: 5, snake: 5, breakout: 5, asteroids: 5, missile: 5, invaders: 5, pong: 5, hopper: 5, solitaire: 5, 'high score': 4 },
    reply: {
      text: 'The Arcade has Tetris, Snake, Breakout, Asteroids, Missile Defender, Space Invaders, Pong, Hopper and Solitaire, with 3-letter high scores. Every game has on-screen buttons, so they work on phones and tablets too.',
      open: ['arcade'],
      follow: ['What is this site?'],
    },
  },
  {
    id: 'photos',
    keys: { photo: 4, photos: 5, gallery: 4, pictures: 4, picture: 3 },
    reply: { text: 'Photos is the gallery on the dock.', open: ['photos'] },
  },
  {
    id: 'site',
    keys: { site: 3, website: 3, jeppos: 5, desktop: 3, 'this site': 5, interface: 3, built: 1, react: 3, shortcut: 3, shortcuts: 3, 'command k': 4, '⌘k': 4 },
    reply: {
      text: 'This site is JeppOS, a desktop-style interface Gary built himself with React and TypeScript. Open apps from the dock, drag and resize windows, and press ⌘K (Ctrl+K on Windows) to jump to any app. Settings has display options.',
      open: ['settings'],
      follow: ['What apps has he built?', 'What is in the Arcade?'],
    },
  },
]

const STOP = new Set(['the', 'a', 'an', 'is', 'are', 'does', 'do', 'did', 'his', 'he', 'what', 'of', 'to', 'in', 'on', 'for', 'and', 'or', 'me', 'about', 'can', 'i'])

function score(topic: Topic, q: string, words: Set<string>): number {
  let total = 0
  for (const [key, weight] of Object.entries(topic.keys)) {
    if (key.includes(' ') || /[^a-z0-9]/.test(key)) {
      if (q.includes(key)) total += weight
    } else if (words.has(key) || (key.length > 4 && [...words].some((w) => w.startsWith(key)))) {
      total += weight
    }
  }
  return total
}

export const STARTER_FOLLOW = [
  'Who is Gary?',
  'What kind of work is he looking for?',
  'What results has he delivered?',
  'What is he doing now?',
  'Public company experience?',
  'Payments background?',
  'Technology background?',
  'What apps has he built?',
  'How do I get in touch?',
]

const fallback: HelmReply = {
  text: 'I don’t have an answer for that one. I can tell you about Gary’s current CFO role, results and savings, public-company SEC and SOX work, M&A, payments, technology and apps, education, the kind of work he is looking for, or how to reach him. For anything else, send him a note.',
  open: ['mail'],
  follow: ['Who is Gary?', 'What kind of work is he looking for?', 'How do I get in touch?'],
}

export function askHelm(input: string): HelmReply {
  const q = input.trim().toLowerCase()
  if (!q) return { text: 'What would you like to know?', follow: STARTER_FOLLOW }
  const words = new Set(q.split(/[^a-z0-9&@'+-]+/).filter((w) => w && !STOP.has(w)))
  let best: Topic | null = null
  let bestScore = 0
  for (const t of TOPICS) {
    const sc = score(t, q, words)
    if (sc > bestScore) {
      best = t
      bestScore = sc
    }
  }
  return best ? best.reply : fallback
}

export async function streamText(
  text: string,
  onChunk: (soFar: string) => void,
  signal?: AbortSignal,
) {
  let soFar = ''
  // stream a few characters at a time so long answers don't drag
  const step = text.length > 300 ? 4 : 2
  for (let i = 0; i < text.length; i += step) {
    if (signal?.aborted) return
    soFar = text.slice(0, i + step)
    onChunk(soFar)
    await new Promise((r) => setTimeout(r, 14))
  }
  onChunk(text)
}
