export type AppId =
  | 'resume'
  | 'dual'
  | 'build'
  | 'ledger'
  | 'metrix'
  | 'mail'
  | 'ask'
  | 'links'
  | 'photos'
  | 'arcade'
  | 'settings'

export type AppMeta = {
  id: AppId
  title: string
  subtitle: string
  icon: string
  defaultSize: { w: number; h: number }
}

export type OsWindow = {
  instanceId: string
  appId: AppId
  x: number
  y: number
  w: number
  h: number
  z: number
  minimized: boolean
}

export const APPS: Record<AppId, AppMeta> = {
  resume: {
    id: 'resume',
    title: 'Resume',
    subtitle: 'Experience & background',
    icon: 'resume',
    defaultSize: { w: 720, h: 680 },
  },
  dual: {
    id: 'dual',
    title: 'Roles',
    subtitle: 'CFO + CTO',
    icon: 'dual',
    defaultSize: { w: 620, h: 540 },
  },
  build: {
    id: 'build',
    title: 'Apps',
    subtitle: 'What I’ve shipped',
    icon: 'build',
    defaultSize: { w: 640, h: 580 },
  },
  ledger: {
    id: 'ledger',
    title: 'Career',
    subtitle: 'Background',
    icon: 'ledger',
    defaultSize: { w: 900, h: 760 },
  },
  metrix: {
    id: 'metrix',
    title: 'MyMetrix',
    subtitle: 'My company',
    icon: 'metrix',
    defaultSize: { w: 540, h: 480 },
  },
  mail: {
    id: 'mail',
    title: 'Contact',
    subtitle: 'Send a message',
    icon: 'mail',
    defaultSize: { w: 540, h: 620 },
  },
  ask: {
    id: 'ask',
    title: 'Ask',
    subtitle: 'Ask about Gary',
    icon: 'ask',
    defaultSize: { w: 500, h: 640 },
  },
  links: {
    id: 'links',
    title: 'Links',
    subtitle: 'LinkedIn & sites',
    icon: 'links',
    defaultSize: { w: 820, h: 620 },
  },
  photos: {
    id: 'photos',
    title: 'Photos',
    subtitle: 'Gallery',
    icon: 'photos',
    defaultSize: { w: 760, h: 560 },
  },
  arcade: {
    id: 'arcade',
    title: 'Arcade',
    subtitle: 'Retro games',
    icon: 'arcade',
    defaultSize: { w: 1020, h: 820 },
  },
  settings: {
    id: 'settings',
    title: 'Settings',
    subtitle: 'Desktop preferences',
    icon: 'settings',
    defaultSize: { w: 480, h: 460 },
  },
}

export const DOCK_ORDER: AppId[] = [
  'ask',
  'resume',
  'build',
  'mail',
  'dual',
  'ledger',
  'metrix',
  'links',
  'photos',
  'arcade',
  'settings',
]

export const EMAIL =
  (import.meta.env.VITE_CONTACT_EMAIL as string) || 'gary@mymetrix.co'

export const LINKEDIN_URL = 'https://www.linkedin.com/in/garyjeppesen/'
