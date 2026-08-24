import { useEffect, useRef } from 'react'

/** Ambient neural field — denser than a flat wallpaper. */
export function NeuralField({ active }: { active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas || !active) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf = 0
    let nodes: { x: number; y: number; vx: number; vy: number; p: number }[] = []
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas!.width = canvas!.clientWidth * dpr
      canvas!.height = canvas!.clientHeight * dpr
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.floor((canvas!.clientWidth * canvas!.clientHeight) / 18000)
      nodes = Array.from({ length: Math.max(28, Math.min(70, count)) }, () => ({
        x: Math.random() * canvas!.clientWidth,
        y: Math.random() * canvas!.clientHeight,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        p: Math.random(),
      }))
    }

    resize()
    window.addEventListener('resize', resize)

    function frame() {
      const w = canvas!.clientWidth
      const h = canvas!.clientHeight
      ctx!.clearRect(0, 0, w, h)

      if (!reduced) {
        for (const n of nodes) {
          n.x += n.vx
          n.y += n.vy
          if (n.x < 0 || n.x > w) n.vx *= -1
          if (n.y < 0 || n.y > h) n.vy *= -1
        }
      }

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i]
          const b = nodes[j]
          const dx = a.x - b.x
          const dy = a.y - b.y
          const d = Math.hypot(dx, dy)
          if (d < 140) {
            ctx!.beginPath()
            ctx!.strokeStyle = `rgba(59, 111, 212, ${0.16 * (1 - d / 140)})`
            ctx!.lineWidth = 1
            ctx!.moveTo(a.x, a.y)
            ctx!.lineTo(b.x, b.y)
            ctx!.stroke()
          }
        }
      }

      for (const n of nodes) {
        ctx!.beginPath()
        ctx!.fillStyle =
          n.p > 0.82
            ? 'rgba(232, 90, 42, 0.85)'
            : 'rgba(90, 140, 210, 0.75)'
        ctx!.arc(n.x, n.y, n.p > 0.82 ? 2.4 : 1.6, 0, Math.PI * 2)
        ctx!.fill()
      }

      raf = requestAnimationFrame(frame)
    }

    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [active])

  return <canvas ref={ref} className="neural-field" aria-hidden />
}
