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
    title: 'Dual',
    subtitle: 'CFO / CTO',
    icon: 'dual',
    defaultSize: { w: 620, h: 540 },
  },
  build: {
    id: 'build',
    title: 'Build',
    subtitle: 'Products',
    icon: 'build',
    defaultSize: { w: 640, h: 580 },
  },
  ledger: {
    id: 'ledger',
    title: 'Ledger',
    subtitle: 'Background',
    icon: 'ledger',
    defaultSize: { w: 620, h: 560 },
  },
  metrix: {
    id: 'metrix',
    title: 'Metrix',
    subtitle: 'MyMetrix',
    icon: 'metrix',
    defaultSize: { w: 540, h: 480 },
  },
  mail: {
    id: 'mail',
    title: 'Mail',
    subtitle: 'Contact',
    icon: 'mail',
    defaultSize: { w: 540, h: 620 },
  },
  ask: {
    id: 'ask',
    title: 'Ask',
    subtitle: 'Questions',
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
    subtitle: 'Games',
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
  'dual',
  'build',
  'ledger',
  'metrix',
  'links',
  'photos',
  'arcade',
  'mail',
  'settings',
]

export const EMAIL =
  (import.meta.env.VITE_CONTACT_EMAIL as string) || 'gary@mymetrix.co'
export const FORMSPREE = import.meta.env.VITE_FORMSPREE_ENDPOINT as string

export const LINKEDIN_URL = 'https://www.linkedin.com/in/garyjeppesen/'
