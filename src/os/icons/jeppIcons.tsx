import type { SVGProps } from 'react'

export type JeppIconProps = SVGProps<SVGSVGElement> & {
  size?: number | string
  strokeWidth?: number | string
  absoluteStrokeWidth?: boolean
}

const DEFAULT_SIZE = 24
const DEFAULT_STROKE = 1.75

function baseProps({
  size = DEFAULT_SIZE,
  strokeWidth = DEFAULT_STROKE,
  absoluteStrokeWidth,
  ...rest
}: JeppIconProps) {
  const numericSize = typeof size === 'string' ? Number.parseFloat(size) || DEFAULT_SIZE : size
  const numericStroke =
    typeof strokeWidth === 'string' ? Number.parseFloat(strokeWidth) || DEFAULT_STROKE : strokeWidth
  const stroke = absoluteStrokeWidth
    ? (numericStroke * DEFAULT_SIZE) / numericSize
    : numericStroke

  return {
    xmlns: 'http://www.w3.org/2000/svg',
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: stroke,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    ...rest,
  }
}

/** Ask — faceted helm spark */
export function IconAsk(props: JeppIconProps) {
  return (
    <svg {...baseProps(props)}>
      <path
        d="M12 2.6 13.7 8.2 19.4 10 13.7 11.8 12 17.4 10.3 11.8 4.6 10 10.3 8.2Z"
        fill="currentColor"
        fillOpacity="0.18"
      />
      <path d="M12 2.6 13.7 8.2 19.4 10 13.7 11.8 12 17.4 10.3 11.8 4.6 10 10.3 8.2Z" />
      <path d="M18.2 15.2 18.9 17.4 21.2 18.2 18.9 19 18.2 21.2 17.5 19 15.2 18.2 17.5 17.4Z" />
      <path d="M5.2 14.8 5.7 16.4 7.4 17 5.7 17.6 5.2 19.2 4.7 17.6 3 17 4.7 16.4Z" />
    </svg>
  )
}

/** Resume — dossier with portrait + detail lines */
export function IconResume(props: JeppIconProps) {
  return (
    <svg {...baseProps(props)}>
      <path
        d="M7.2 3.4h7.1L18.6 7.8V19a1.8 1.8 0 0 1-1.8 1.8H7.2A1.8 1.8 0 0 1 5.4 19V5.2A1.8 1.8 0 0 1 7.2 3.4Z"
        fill="currentColor"
        fillOpacity="0.16"
      />
      <path d="M7.2 3.4h7.1L18.6 7.8V19a1.8 1.8 0 0 1-1.8 1.8H7.2A1.8 1.8 0 0 1 5.4 19V5.2A1.8 1.8 0 0 1 7.2 3.4Z" />
      <path d="M14.2 3.5V7.4h4.2" />
      <circle cx="11.2" cy="10.4" r="1.9" />
      <path d="M8.1 15.5c.65-1.45 1.85-2.2 3.1-2.2s2.45.75 3.1 2.2" />
      <path d="M8 18.2h6.4" />
    </svg>
  )
}

/** Dual — twin panels (CFO / CTO) */
export function IconDual(props: JeppIconProps) {
  return (
    <svg {...baseProps(props)}>
      <rect x="3.5" y="4.5" width="7.5" height="15" rx="2" fill="currentColor" fillOpacity="0.16" />
      <rect x="13" y="4.5" width="7.5" height="15" rx="2" fill="currentColor" fillOpacity="0.08" />
      <rect x="3.5" y="4.5" width="7.5" height="15" rx="2" />
      <rect x="13" y="4.5" width="7.5" height="15" rx="2" />
      <path d="M6 9.2h2.5M6 12h2.5M6 14.8h1.6" />
      <path d="M15.5 9.2h2.5M15.5 12h2.5M15.5 14.8h1.6" />
    </svg>
  )
}

/** Build — isometric stack */
export function IconBuild(props: JeppIconProps) {
  return (
    <svg {...baseProps(props)}>
      <path
        d="M12 3.2 19 7.1v3.6L12 14.6 5 10.7V7.1Z"
        fill="currentColor"
        fillOpacity="0.16"
      />
      <path d="M12 3.2 19 7.1v3.6L12 14.6 5 10.7V7.1Z" />
      <path d="M12 14.6V21M5 10.7 12 14.6 19 10.7" />
      <path d="M8.2 16.6 12 18.7l3.8-2.1" />
    </svg>
  )
}

/** Ledger — bound ledger book */
export function IconLedger(props: JeppIconProps) {
  return (
    <svg {...baseProps(props)}>
      <path
        d="M5.5 5.2c0-.9.7-1.6 1.6-1.6H18a1 1 0 0 1 1 1v14.8a1 1 0 0 1-1 1H7.1c-.9 0-1.6-.7-1.6-1.6Z"
        fill="currentColor"
        fillOpacity="0.14"
      />
      <path d="M5.5 5.2c0-.9.7-1.6 1.6-1.6H18a1 1 0 0 1 1 1v14.8a1 1 0 0 1-1 1H7.1c-.9 0-1.6-.7-1.6-1.6Z" />
      <path d="M5.5 5.2v13.6" />
      <path d="M9.2 8.2h6.8M9.2 11.2h6.8M9.2 14.2h4.6" />
    </svg>
  )
}

/** Metrix — hex mark with signal bars */
export function IconMetrix(props: JeppIconProps) {
  return (
    <svg {...baseProps(props)}>
      <path
        d="M12 2.8 19.2 7v10L12 21.2 4.8 17V7Z"
        fill="currentColor"
        fillOpacity="0.14"
      />
      <path d="M12 2.8 19.2 7v10L12 21.2 4.8 17V7Z" />
      <path d="M9 14.6V11M12 15.4V9.4M15 14.6v-2.2" />
    </svg>
  )
}

/** Links — interlocking chain */
export function IconLinks(props: JeppIconProps) {
  return (
    <svg {...baseProps(props)}>
      <path
        d="M10 14.2 8.2 16a3.1 3.1 0 0 1-4.4-4.4l1.8-1.8a3.1 3.1 0 0 1 4.4 0"
        fill="currentColor"
        fillOpacity="0.12"
      />
      <path d="M10 14.2 8.2 16a3.1 3.1 0 0 1-4.4-4.4l1.8-1.8a3.1 3.1 0 0 1 4.4 0" />
      <path d="M14 9.8 15.8 8a3.1 3.1 0 0 1 4.4 4.4l-1.8 1.8a3.1 3.1 0 0 1-4.4 0" />
      <path d="M9.2 14.8 14.8 9.2" />
    </svg>
  )
}

/** Photos — framed landscape */
export function IconPhotos(props: JeppIconProps) {
  return (
    <svg {...baseProps(props)}>
      <rect x="3.5" y="5" width="17" height="14" rx="2.2" fill="currentColor" fillOpacity="0.14" />
      <rect x="3.5" y="5" width="17" height="14" rx="2.2" />
      <circle cx="8.4" cy="9.4" r="1.35" />
      <path d="M3.8 15.6 8.6 11.8l3.1 2.6 3.2-3.5 5.3 4.7" />
    </svg>
  )
}

/** Arcade — gamepad */
export function IconArcade(props: JeppIconProps) {
  return (
    <svg {...baseProps(props)}>
      <path
        d="M7.2 9.2h9.6c2.4 0 4.2 2.1 3.8 4.4l-.5 2.6c-.3 1.5-1.6 2.6-3.1 2.6h-.7c-.7 0-1.3-.3-1.7-.9l-.6-.9a1.6 1.6 0 0 0-1.3-.7h-1.8c-.5 0-1 .3-1.3.7l-.6.9c-.4.6-1 .9-1.7.9h-.7c-1.5 0-2.8-1.1-3.1-2.6l-.5-2.6c-.4-2.3 1.4-4.4 3.8-4.4Z"
        fill="currentColor"
        fillOpacity="0.14"
      />
      <path d="M7.2 9.2h9.6c2.4 0 4.2 2.1 3.8 4.4l-.5 2.6c-.3 1.5-1.6 2.6-3.1 2.6h-.7c-.7 0-1.3-.3-1.7-.9l-.6-.9a1.6 1.6 0 0 0-1.3-.7h-1.8c-.5 0-1 .3-1.3.7l-.6.9c-.4.6-1 .9-1.7.9h-.7c-1.5 0-2.8-1.1-3.1-2.6l-.5-2.6c-.4-2.3 1.4-4.4 3.8-4.4Z" />
      <path d="M8.2 13.1v2.4M7 14.3h2.4" />
      <circle cx="15.2" cy="13.2" r="0.85" fill="currentColor" stroke="none" />
      <circle cx="17.1" cy="14.8" r="0.85" fill="currentColor" stroke="none" />
    </svg>
  )
}

/** Mail — envelope */
export function IconMail(props: JeppIconProps) {
  return (
    <svg {...baseProps(props)}>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2.2" fill="currentColor" fillOpacity="0.14" />
      <rect x="3.5" y="5.5" width="17" height="13" rx="2.2" />
      <path d="M4.2 7.2 12 13.1l7.8-5.9" />
    </svg>
  )
}

/** Settings — gear */
export function IconSettings(props: JeppIconProps) {
  return (
    <svg {...baseProps(props)}>
      <path
        d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"
        fill="currentColor"
        fillOpacity="0.14"
      />
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}
