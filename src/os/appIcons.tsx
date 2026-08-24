import type { ReactElement } from 'react'
import type { AppId } from './types'
import {
  IconArcade,
  IconAsk,
  IconBuild,
  IconDual,
  IconLedger,
  IconLinks,
  IconMail,
  IconMetrix,
  IconPhotos,
  IconResume,
  IconSettings,
  type JeppIconProps,
} from './icons/jeppIcons'

export type AppIcon = (props: JeppIconProps) => ReactElement

export const APP_ICONS: Record<AppId, AppIcon> = {
  ask: IconAsk,
  resume: IconResume,
  dual: IconDual,
  build: IconBuild,
  ledger: IconLedger,
  metrix: IconMetrix,
  links: IconLinks,
  photos: IconPhotos,
  arcade: IconArcade,
  mail: IconMail,
  settings: IconSettings,
}

/** Dock / titlebar accent per app */
export const APP_COLORS: Record<AppId, string> = {
  ask: '#ff7a45',
  resume: '#5b9fd4',
  dual: '#2eb8a0',
  build: '#e8a838',
  ledger: '#7cb87a',
  metrix: '#4a8fd9',
  links: '#3db8e8',
  photos: '#e86b8a',
  arcade: '#c45ce0',
  mail: '#d4785c',
  settings: '#8b9aab',
}
