import { useEffect, useRef } from 'react'
import { seasonFor, type EffectId } from './seasons'

/**
 * Seasonal backdrop behind the desktop: snow, fireworks, hearts, shamrocks, petals,
 * leaves or bats. Canvas only, no pointer events, and nothing at all for visitors who
 * ask for reduced motion.
 */

type P = {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  a: number // angle
  va: number // spin
  ph: number // sway phase
  life: number
  max: number
  hue: number
  kind: number
}

const TAU = Math.PI * 2

function rnd(a: number, b: number) {
  return a + Math.random() * (b - a)
}

function density(effect: EffectId, w: number, h: number): number {
  const area = w * h
  switch (effect) {
    case 'snow':
      return Math.max(90, Math.min(340, Math.floor(area / 4200)))
    case 'petals':
    case 'leaves':
      return Math.max(18, Math.min(55, Math.floor(area / 26000)))
    case 'hearts':
    case 'shamrocks':
      return Math.max(14, Math.min(40, Math.floor(area / 34000)))
    case 'bats':
      return Math.max(6, Math.min(14, Math.floor(area / 90000)))
    case 'fireworks':
      return 0
  }
}

function spawn(effect: EffectId, w: number, h: number, initial: boolean): P {
  const p: P = { x: rnd(0, w), y: initial ? rnd(-40, h) : rnd(-60, -10), vx: 0, vy: 0, r: 0, a: rnd(0, TAU), va: 0, ph: rnd(0, TAU), life: 0, max: 0, hue: 0, kind: 0 }
  switch (effect) {
    case 'snow': {
      const depth = Math.random()
      p.r = 1.3 + depth * 3.2
      p.vy = 0.3 + depth * 1
      p.vx = rnd(-0.15, 0.15)
      p.kind = depth > 0.75 ? 1 : 0 // the nearest flakes are drawn as crystals
      p.va = rnd(-0.01, 0.01)
      break
    }
    case 'petals':
      p.r = rnd(4, 8)
      p.vy = rnd(0.35, 0.8)
      p.vx = rnd(0.1, 0.5)
      p.va = rnd(-0.03, 0.03)
      p.hue = rnd(330, 355)
      break
    case 'leaves':
      p.r = rnd(7, 13)
      p.vy = rnd(0.45, 1)
      p.vx = rnd(-0.3, 0.3)
      p.va = rnd(-0.04, 0.04)
      p.hue = [18, 28, 38, 8, 45][Math.floor(Math.random() * 5)]
      break
    case 'shamrocks':
      p.r = rnd(7, 12)
      p.vy = rnd(0.35, 0.75)
      p.vx = rnd(-0.2, 0.2)
      p.va = rnd(-0.02, 0.02)
      p.hue = rnd(120, 145)
      break
    case 'hearts':
      // hearts float up from the bottom
      p.y = initial ? rnd(0, h * 1.6) : h + rnd(10, 60)
      p.r = rnd(6, 12)
      p.vy = -rnd(0.3, 0.7)
      p.vx = rnd(-0.15, 0.15)
      p.hue = [350, 340, 0, 330][Math.floor(Math.random() * 4)]
      break
    case 'bats': {
      const dir = Math.random() < 0.5 ? 1 : -1
      p.x = initial ? rnd(0, w) : dir > 0 ? -40 : w + 40
      p.y = rnd(h * 0.08, h * 0.6)
      p.vx = dir * rnd(0.8, 1.6)
      p.vy = rnd(-0.15, 0.15)
      p.r = rnd(10, 18)
      break
    }
    case 'fireworks':
      break
  }
  return p
}

function drawHeart(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath()
  ctx.moveTo(0, r * 0.35)
  ctx.bezierCurveTo(-r * 1.1, -r * 0.35, -r * 0.55, -r * 1.15, 0, -r * 0.45)
  ctx.bezierCurveTo(r * 0.55, -r * 1.15, r * 1.1, -r * 0.35, 0, r * 0.35)
  ctx.closePath()
}

function drawShamrock(ctx: CanvasRenderingContext2D, r: number) {
  for (let i = 0; i < 3; i++) {
    ctx.save()
    ctx.rotate((i * TAU) / 3)
    ctx.beginPath()
    ctx.arc(-r * 0.22, -r * 0.42, r * 0.32, 0, TAU)
    ctx.arc(r * 0.22, -r * 0.42, r * 0.32, 0, TAU)
    ctx.fill()
    ctx.restore()
  }
  ctx.fillRect(-r * 0.06, 0, r * 0.12, r * 0.8)
}

function drawLeaf(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath()
  ctx.moveTo(0, -r)
  ctx.quadraticCurveTo(r * 0.9, -r * 0.2, 0, r)
  ctx.quadraticCurveTo(-r * 0.9, -r * 0.2, 0, -r)
  ctx.fill()
  ctx.strokeStyle = 'rgba(80,40,10,0.35)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(0, -r * 0.9)
  ctx.lineTo(0, r * 1.15)
  ctx.stroke()
}

function drawPetal(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath()
  ctx.ellipse(0, 0, r, r * 0.55, 0, 0, TAU)
  ctx.fill()
}

function drawBat(ctx: CanvasRenderingContext2D, r: number, flap: number) {
  const wy = Math.sin(flap) * r * 0.5
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(-r * 0.5, -r * 0.3 - wy, -r, -wy)
  ctx.quadraticCurveTo(-r * 0.7, r * 0.05, -r * 0.45, r * 0.15 - wy * 0.2)
  ctx.quadraticCurveTo(-r * 0.25, r * 0.05, 0, r * 0.3)
  ctx.quadraticCurveTo(r * 0.25, r * 0.05, r * 0.45, r * 0.15 - wy * 0.2)
  ctx.quadraticCurveTo(r * 0.7, r * 0.05, r, -wy)
  ctx.quadraticCurveTo(r * 0.5, -r * 0.3 - wy, 0, 0)
  ctx.fill()
}

function drawCrystal(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6
    ctx.moveTo(0, 0)
    ctx.lineTo(Math.cos(a) * r * 1.6, Math.sin(a) * r * 1.6)
  }
  ctx.stroke()
}

export function SeasonalField({ effect, active }: { effect: EffectId; active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas || !active) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let raf = 0
    let w = 0
    let h = 0
    let parts: P[] = []
    const sparks: P[] = []
    let nextRocket = 0
    // Fourth of July fireworks are red, white and blue; others are every colour.
    const july = seasonFor()?.label === 'Fourth of July'
    const palette = july ? [0, 220, -1] : [45, 0, 200, 300, 140, 30]

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = canvas!.clientWidth
      h = canvas!.clientHeight
      canvas!.width = w * dpr
      canvas!.height = h * dpr
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      parts = Array.from({ length: density(effect, w, h) }, () => spawn(effect, w, h, true))
    }
    resize()
    window.addEventListener('resize', resize)

    let last = performance.now()
    function frame(now: number) {
      const k = Math.min(3, (now - last) / 16.7)
      last = now
      const night = document.documentElement.dataset.theme === 'night'
      ctx!.clearRect(0, 0, w, h)

      for (let i = 0; i < parts.length; i++) {
        const p = parts[i]
        p.ph += 0.012 * k
        p.a += p.va * k
        p.x += (p.vx + Math.sin(p.ph) * (effect === 'snow' ? 0.25 : 0.6)) * k
        p.y += p.vy * k
        const gone =
          effect === 'hearts' ? p.y < -30 : effect === 'bats' ? p.x < -60 || p.x > w + 60 : p.y > h + 30
        if (gone) {
          parts[i] = spawn(effect, w, h, false)
          continue
        }
        if (p.x < -30) p.x = w + 20
        if (p.x > w + 30) p.x = -20

        ctx!.save()
        ctx!.translate(p.x, p.y)
        switch (effect) {
          case 'snow':
            // a soft blue-grey halo keeps white flakes visible on the light desktop
            if (!night) {
              ctx!.fillStyle = 'rgba(70,100,150,0.32)'
              ctx!.beginPath()
              ctx!.arc(0, 0, p.r + 1.6, 0, TAU)
              ctx!.fill()
            }
            ctx!.fillStyle = 'rgba(255,255,255,0.95)'
            ctx!.beginPath()
            ctx!.arc(0, 0, p.r, 0, TAU)
            ctx!.fill()
            if (p.kind === 1) {
              ctx!.rotate(p.a)
              ctx!.strokeStyle = night ? 'rgba(255,255,255,0.85)' : 'rgba(90,120,175,0.75)'
              ctx!.lineWidth = 1
              drawCrystal(ctx!, p.r)
            }
            break
          case 'petals':
            ctx!.rotate(p.a)
            ctx!.fillStyle = `hsla(${p.hue}, 75%, 82%, 0.85)`
            drawPetal(ctx!, p.r)
            break
          case 'leaves':
            ctx!.rotate(p.a)
            ctx!.fillStyle = `hsla(${p.hue}, 75%, 48%, 0.8)`
            drawLeaf(ctx!, p.r)
            break
          case 'shamrocks':
            ctx!.rotate(p.a)
            ctx!.fillStyle = `hsla(${p.hue}, 60%, 38%, 0.75)`
            drawShamrock(ctx!, p.r)
            break
          case 'hearts':
            ctx!.rotate(Math.sin(p.ph) * 0.25)
            ctx!.fillStyle = `hsla(${p.hue}, 80%, 60%, 0.7)`
            drawHeart(ctx!, p.r)
            ctx!.fill()
            break
          case 'bats':
            if (p.vx < 0) ctx!.scale(-1, 1)
            ctx!.fillStyle = night ? 'rgba(20,14,30,0.9)' : 'rgba(40,30,55,0.75)'
            drawBat(ctx!, p.r, now * 0.018 + p.ph * 10)
            break
          case 'fireworks':
            break
        }
        ctx!.restore()
      }

      if (effect === 'fireworks') {
        if (now > nextRocket) {
          nextRocket = now + rnd(500, 1300)
          const hue = palette[Math.floor(Math.random() * palette.length)]
          sparks.push({ x: rnd(w * 0.15, w * 0.85), y: h + 10, vx: rnd(-0.6, 0.6), vy: -Math.sqrt(2 * 0.07 * h) * rnd(0.9, 1.05), r: 2, a: 0, va: 0, ph: rnd(h * 0.12, h * 0.45), life: 0, max: 999, hue, kind: 1 })
        }
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i]
          s.x += s.vx * k
          s.y += s.vy * k
          s.life += k
          if (s.kind === 1) {
            // rocket: climbs, then bursts at its target height
            s.vy += 0.07 * k
            if (s.y <= s.ph || s.vy >= -1) {
              const n = 46 + Math.floor(Math.random() * 30)
              for (let j = 0; j < n; j++) {
                const a = (j / n) * TAU + rnd(-0.05, 0.05)
                const sp = rnd(1.4, 3.6)
                sparks.push({ x: s.x, y: s.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rnd(1.2, 2.2), a: 0, va: 0, ph: 0, life: 0, max: rnd(55, 85), hue: s.hue, kind: 0 })
              }
              sparks.splice(i, 1)
              continue
            }
            ctx!.fillStyle = 'rgba(255,230,180,0.9)'
          } else {
            s.vx *= 0.985
            s.vy = s.vy * 0.985 + 0.035 * k
            if (s.life > s.max) {
              sparks.splice(i, 1)
              continue
            }
            const alpha = Math.max(0, 1 - s.life / s.max)
            ctx!.fillStyle = s.hue < 0 ? `rgba(255,255,255,${alpha})` : `hsla(${s.hue}, 90%, ${night ? 65 : 52}%, ${alpha})`
          }
          ctx!.beginPath()
          ctx!.arc(s.x, s.y, s.r, 0, TAU)
          ctx!.fill()
        }
      }

      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [effect, active])

  return <canvas ref={ref} className="seasonal-field" aria-hidden />
}
