import { useEffect, useRef, type ReactNode } from 'react'
import { unlockAudio } from './sfx'

/**
 * On-screen game buttons. They send the same key events the games already read
 * from the keyboard, so every game gets touch, mouse and trackpad control without
 * changing its own input code. Pointer events cover all three input types.
 */
export type PadButton = {
  /** KeyboardEvent.key to send, e.g. 'ArrowLeft' or ' '. */
  key: string
  label: ReactNode
  /** Accessible name, e.g. "Move left". */
  name: string
  /** Hold the key down while the button is pressed (thrust, paddles). */
  hold?: boolean
  /** Repeat key presses while held (Tetris left/right/down). */
  repeat?: boolean
  /** Visual weight: 'primary' for the main action. */
  tone?: 'primary'
  wide?: boolean
  /** Spot in a d-pad group. */
  area?: 'up' | 'down' | 'left' | 'right'
}

export type PadLayout = {
  /** Button groups, laid out left to right (e.g. a d-pad, then action buttons). */
  groups: { buttons: PadButton[]; dpad?: boolean }[]
}

function send(type: 'keydown' | 'keyup', key: string) {
  window.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }))
}

function PadKey({ b }: { b: PadButton }) {
  const timers = useRef<{ delay?: number; rep?: number }>({})
  const down = useRef(false)

  function stopTimers() {
    window.clearTimeout(timers.current.delay)
    window.clearInterval(timers.current.rep)
    timers.current = {}
  }

  function release() {
    if (!down.current) return
    down.current = false
    stopTimers()
    if (b.hold || b.repeat) send('keyup', b.key)
  }

  useEffect(() => () => release(), []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <button
      type="button"
      className={`pad-key ${b.tone === 'primary' ? 'primary' : ''} ${b.wide ? 'wide' : ''}`}
      aria-label={b.name}
      title={b.name}
      style={b.area ? { gridArea: b.area } : undefined}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return
        e.preventDefault()
        unlockAudio()
        e.currentTarget.setPointerCapture(e.pointerId)
        down.current = true
        send('keydown', b.key)
        if (b.repeat) {
          timers.current.delay = window.setTimeout(() => {
            timers.current.rep = window.setInterval(() => send('keydown', b.key), 70)
          }, 200)
        }
        if (!b.hold && !b.repeat) {
          send('keyup', b.key)
          down.current = false
        }
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
      // Keyboard users already have the real keys; keep the pad out of the tab order.
      tabIndex={-1}
    >
      {b.label}
    </button>
  )
}

export function TouchControls({ layout }: { layout: PadLayout }) {
  return (
    <div className="pad" role="group" aria-label="Game controls">
      {layout.groups.map((g, i) => (
        <div key={i} className={`pad-group ${g.dpad ? 'dpad' : ''}`}>
          {g.buttons.map((b) => (
            <PadKey key={b.key + b.name} b={b} />
          ))}
        </div>
      ))}
    </div>
  )
}
