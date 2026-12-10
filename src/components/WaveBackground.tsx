import { useEffect, useRef } from 'react'

/**
 * Animated sign-in background: a few ribbons of thin sine lines drifting slowly,
 * drawn with additive blending so overlapping strands glow teal/cyan.
 */
interface Ribbon {
  y: number // vertical centre, as a fraction of height
  amp: number // amplitude, as a fraction of height
  freq: number // waves across the screen
  speed: number
  lines: number
  spread: number // phase offset between neighbouring lines
  hueA: string
  hueB: string
  alpha: number
}

const RIBBONS: Ribbon[] = [
  {
    y: 0.62,
    amp: 0.13,
    freq: 1.15,
    speed: 0.16,
    lines: 26,
    spread: 0.055,
    hueA: '18,118,132',
    hueB: '92,203,217',
    alpha: 0.42,
  },
  {
    y: 0.7,
    amp: 0.09,
    freq: 1.7,
    speed: -0.11,
    lines: 18,
    spread: 0.07,
    hueA: '44,142,154',
    hueB: '96,165,250',
    alpha: 0.26,
  },
  {
    y: 0.36,
    amp: 0.06,
    freq: 0.9,
    speed: 0.07,
    lines: 12,
    spread: 0.09,
    hueA: '56,189,248',
    hueB: '44,142,154',
    alpha: 0.12,
  },
]

export default function WaveBackground() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    let w = 0
    let h = 0
    let raf = 0
    const start = performance.now()

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'lighter'
      ctx.lineWidth = 1
      const step = Math.max(6, w / 180)
      for (const r of RIBBONS) {
        const grad = ctx.createLinearGradient(0, 0, w, 0)
        grad.addColorStop(0, `rgba(${r.hueA},0)`)
        grad.addColorStop(0.25, `rgba(${r.hueA},${r.alpha})`)
        grad.addColorStop(0.75, `rgba(${r.hueB},${r.alpha})`)
        grad.addColorStop(1, `rgba(${r.hueB},0)`)
        ctx.strokeStyle = grad
        for (let i = 0; i < r.lines; i++) {
          const k = i / (r.lines - 1) - 0.5 // -0.5 … 0.5 across the ribbon
          const phase = t * r.speed + i * r.spread
          ctx.beginPath()
          for (let x = -step; x <= w + step; x += step) {
            const u = x / w
            // A slow "breathing" envelope makes the ribbon pinch and swell along its length.
            const env = 0.55 + 0.45 * Math.sin(u * Math.PI * 1.3 + t * 0.21 + k * 1.4)
            const y =
              h * r.y +
              Math.sin(u * Math.PI * 2 * r.freq + phase) * h * r.amp * env +
              Math.sin(u * Math.PI * 2 * r.freq * 0.47 - t * r.speed * 0.6) * h * r.amp * 0.45 +
              k * h * 0.05 * (1 - env * 0.5)
            if (x === -step) ctx.moveTo(x, y)
            else ctx.lineTo(x, y)
          }
          ctx.stroke()
        }
      }
      // Fine drifting specks, like light on spray.
      ctx.globalCompositeOperation = 'source-over'
      for (let i = 0; i < 46; i++) {
        const sx = ((i * 97.13) % 1) * w
        const px = (sx + t * (6 + (i % 5) * 3)) % (w + 20)
        const py = h * (0.15 + ((i * 0.6180339) % 1) * 0.8) + Math.sin(t * 0.4 + i) * 8
        const a = 0.15 + 0.25 * (0.5 + 0.5 * Math.sin(t * 0.8 + i * 1.7))
        ctx.fillStyle = `rgba(160,226,235,${a.toFixed(3)})`
        ctx.fillRect(px, py, 1.4, 1.4)
      }
    }

    const loop = (now: number) => {
      draw((now - start) / 1000)
      raf = requestAnimationFrame(loop)
    }
    const run = () => {
      cancelAnimationFrame(raf)
      resize()
      if (reduce.matches) draw(8)
      else raf = requestAnimationFrame(loop)
    }

    const ro = new ResizeObserver(() => {
      resize()
      if (reduce.matches) draw(8)
    })
    ro.observe(canvas)
    reduce.addEventListener('change', run)
    run()
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      reduce.removeEventListener('change', run)
    }
  }, [])

  return <canvas ref={ref} aria-hidden="true" />
}
