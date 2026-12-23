export type HelmReply = {
  text: string
  open?: Array<
    | 'resume'
    | 'dual'
    | 'build'
    | 'ledger'
    | 'metrix'
    | 'mail'
    | 'ask'
    | 'links'
    | 'arcade'
    | 'photos'
    | 'settings'
  >
}

type Rule = {
  test: (q: string) => boolean
  reply: HelmReply
}

const rules: Rule[] = [
  {
    test: (q) => /\b(resume|cv|curriculum|experience)\b/.test(q),
    reply: {
      text: "Here’s Gary’s resume. You can print it from that window, or download a PDF if one’s been uploaded.",
      open: ['resume'],
    },
  },
  {
    test: (q) => /\b(board|advisory|director)\b/.test(q),
    reply: {
      text: "Gary is open to board and advisory seats, plus fractional CFO/CTO and project work. He’s been a CFO, COO and CTO: CFO of a $1.8 billion organization, public-company SEC reporting and SOX, payments, and 24 acquisitions. Opening his resume.",
      open: ['resume'],
    },
  },
  {
    test: (q) => /\b(cfo|finance|budget|treasury|audit|payroll)\b/.test(q),
    reply: {
      text: "On the finance side: he’s CFO of Pinellas County Schools, a $1.8 billion organization with 12,000 employees, where he led $76.8 million in recurring savings. Before that, CFO, COO and CTO roles in payments and public companies. Opening Roles.",
      open: ['dual'],
    },
  },
  {
    test: (q) => /\b(cto|tech|software|developer|code|devops|ai)\b/.test(q),
    reply: {
      text: "On the tech side: he still develops, has led product teams, and worked on payments platforms used by tens of thousands of merchants. Opening Roles and Apps.",
      open: ['dual', 'build'],
    },
  },
  {
    test: (q) => /\b(apps?|norummage|petloo|pinparkspot|bindertastic|ustor|shipped|store|products?)\b/.test(q),
    reply: {
      text: "MyMetrix has built dozens of apps and internal tools for clients, most under the clients’ own names. Its own apps in the stores are NoRummage (home and storage inventory), PetLoo (pet care log) and PinParkSpot (parking reminder). Opening Apps.",
      open: ['build'],
    },
  },
  {
    test: (q) => /\b(mymetrix|company|consult|fractional)\b/.test(q),
    reply: {
      text: "MyMetrix is Gary’s company: fractional CFO/CTO leadership, project work such as M&A integration, payments and SOX/PCI readiness, and the apps he builds. Opening MyMetrix.",
      open: ['metrix'],
    },
  },
  {
    test: (q) => /\b(contact|email|reach|hire|talk|meeting|calendar)\b/.test(q),
    reply: {
      text: "You can reach him at gary@mymetrix.co, or use the contact form. Opening Contact.",
      open: ['mail'],
    },
  },
  {
    test: (q) => /\b(who|gary|about|bio|background)\b/.test(q),
    reply: {
      text: "Gary Jeppesen — finance and technology executive. CFO, COO, and CTO experience across public companies, private firms, and the public sector. Opening his resume.",
      open: ['resume'],
    },
  },
  {
    test: (q) => /\b(payment|fintech|fiserv|tsys|bin|merchant)\b/.test(q),
    reply: {
      text: "He spent over a decade in payments — BIN setups with Fiserv and TSYS, gateways, underwriting and onboarding. Details are in Career and on his resume.",
      open: ['ledger', 'resume'],
    },
  },
  {
    test: (q) => /\b(weather|parrish|florida|forecast|temp)\b/.test(q),
    reply: {
      text: "He’s based in Parrish, Florida (Manatee County). Local weather is on the left side of the desktop.",
    },
  },
  {
    test: (q) => /\b(photo|photos|gallery|pictures?)\b/.test(q),
    reply: {
      text: "Photos is the gallery app on the dock. Opening it.",
      open: ['photos'],
    },
  },
  {
    test: (q) => /\b(linkedin|network|profile)\b/.test(q),
    reply: {
      text: "LinkedIn: linkedin.com/in/garyjeppesen — opening Links.",
      open: ['links'],
    },
  },
  {
    test: (q) =>
      /\b(arcade|game|tetris|snake|breakout|asteroids|missile|invaders)\b/.test(q),
    reply: {
      text: "Arcade has Tetris, Snake, Breakout, Asteroids, Missile Defender, Space Invaders, Pong, Hopper and Solitaire — with classic 3-letter high scores. Opening it.",
      open: ['arcade'],
    },
  },
  {
    test: (q) => /\b(settings?|preferences?|performance|neural|glass|blur)\b/.test(q),
    reply: {
      text: "Settings lets you toggle the neural field backdrop and glass blur. Both default off for smoother performance. Opening Settings.",
      open: ['settings'],
    },
  },
  {
    test: (q) => /\b(spotlight|command.?k|jump|open app)\b/.test(q),
    reply: {
      text: "Press ⌘K (Ctrl+K on Windows) anytime to jump straight to an app.",
    },
  },
  {
    test: (q) => /\b(help|commands?|what can)\b/.test(q),
    reply: {
      text: "Ask about his resume, board work, CFO or CTO background, his apps, MyMetrix, Photos, LinkedIn, Arcade, Settings, or how to get in touch. Press ⌘K to jump apps.",
    },
  },
  {
    test: (q) => /\bwhoami\b/.test(q),
    reply: {
      text: "You’re on Gary Jeppesen’s site — JeppOS is the interface. He’s focused on board and advisory opportunities.",
    },
  },
  {
    test: (q) => /\bskills?\b/.test(q),
    reply: {
      text: "Finance operations at scale, payments and FinTech, product and engineering leadership, mobile and web, and using AI in day-to-day development.",
      open: ['resume', 'dual'],
    },
  },
]

const fallback: HelmReply = {
  text: "Ask about Gary’s resume, board interests, CFO/CTO background, apps, MyMetrix, Photos, Arcade, or how to contact him. Or type help.",
}

export function askHelm(input: string): HelmReply {
  const q = input.trim().toLowerCase()
  if (!q) return { text: "What would you like to know? Try “resume”, “board”, or “contact”." }
  for (const rule of rules) {
    if (rule.test(q)) return rule.reply
  }
  return fallback
}

export async function streamText(
  text: string,
  onChunk: (soFar: string) => void,
  signal?: AbortSignal,
) {
  let soFar = ''
  for (const ch of text) {
    if (signal?.aborted) return
    soFar += ch
    onChunk(soFar)
    await new Promise((r) => setTimeout(r, ch === ' ' ? 8 : 12 + Math.random() * 10))
  }
}
