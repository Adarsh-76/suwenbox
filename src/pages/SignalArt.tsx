import { useEffect, useRef } from 'react'

// A synthetic print. No device or biometric data is sampled.
function model() {
  let seed = 34
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const nodes = Array.from({ length: 68 }, (_, i) => {
    const angle = 2.4 * i,
      r = Math.sqrt(i / 68) * 233
    return { x: Math.cos(angle) * r, y: Math.sin(angle) * r, z: rand() * 150 - 75 }
  })
  const points = []
  for (let i = 0; i < 32; i++) {
    const r = 5.8 * i + 5
    const start = rand() * 5
    for (let t = 0; t < Math.PI * 2; t += 2.9 / (r + 22)) {
      const a = t + start
      const u = r * Math.cos(a),
        v = (r * 1.2 + 30) * Math.sin(a)
      if (
        (u * u) / 35800 + (v - 29) ** 2 / 55300 > 1 ||
        (i % 3 === 0 && t < 0.23) ||
        (i % 5 === 2 && t > 5.79)
      )
        continue
      const x = u * (0.92 - 0.00056 * v) + 12 * Math.sin(v / 52 + u / 80)
      const y = v - 28 + 26 * Math.sin(u / 60 + v / 120) + Math.cos(v / 40) * 6
      const depth = Math.sqrt(Math.max(0, 1 - (r / 195) ** 2))
      const opacity = (0.48 + rand() * 0.52) * (0.38 + depth * 0.62)
      const node = nodes[Math.floor(rand() * nodes.length)]
      const end = nodes.filter((n) => Math.hypot(n.x - node.x, n.y - node.y) < 91)
      const target = end[Math.floor(rand() * end.length)]
      const p = rand()
      points.push({
        x: x * 0.94 - y * 0.34,
        y: y * 0.94 + x * 0.34,
        opacity,
        size: 0.8 + rand() * 1.35,
        tx: node.x + p * (target.x - node.x),
        ty: node.y + p * (target.y - node.y),
        z: node.z + p * (target.z - node.z),
      })
    }
  }
  return { nodes, points }
}

export default function SignalArt({ light }: { light: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const { nodes, points } = model()
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const small = matchMedia('(max-width: 800px)')
    let frame = 0
    function draw() {
      frame = 0
      const bounds = canvas.getBoundingClientRect()
      if (!ctx || bounds.bottom < 0 || bounds.top > innerHeight || !bounds.width) return
      const size = Math.round(bounds.width * Math.min(devicePixelRatio, 2))
      if (canvas.width !== size) canvas.width = canvas.height = size
      ctx.setTransform(size / 600, 0, 0, size / 600, size / 2, size / 2)
      ctx.clearRect(-300, -300, 600, 600)
      const progress =
        media.matches || small.matches
          ? 0
          : Math.max(0, Math.min(1, (scrollY / innerHeight - 0.09) * 1.32))
      const mix = progress * progress * (3 - 2 * progress)
      ctx.fillStyle = light ? '#046844' : '#74ffcc'
      ctx.strokeStyle = light ? '#096746' : '#68e8ba'
      for (let i = 0; i < 170; i++) {
        const a = i * 2.4,
          r = 165 + i * 0.78
        ctx.globalAlpha = 0.15 + (i % 7) * 0.055
        ctx.fillRect(r * Math.cos(a), r * Math.sin(a), 1.4, 1.4)
      }
      const theta = mix * 0.67
      const project = (x: number, z: number) => x * Math.cos(theta) + z * Math.sin(theta)
      for (const pt of points) {
        const x = pt.x * (1 - mix) + project(pt.tx, pt.z) * mix
        const y = pt.y * (1 - mix) + pt.ty * mix
        const shine = Math.max(0, Math.cos(x / 63 + y / 110 + progress * 5))
        ctx.globalAlpha = pt.opacity * (0.68 + 0.32 * shine) * (1 - mix * 0.68)
        const d = pt.size * (1.1 + shine * 0.5 - mix * 0.7)
        ctx.fillRect(x, y, d, d)
      }
      if (mix > 0)
        for (const n of nodes) {
          const x = project(n.x, n.z)
          ctx.globalAlpha = mix * 0.44
          ctx.beginPath()
          for (const m of nodes)
            if (n.y < m.y && Math.hypot(n.x - m.x, n.y - m.y) < 92) {
              ctx.moveTo(x, n.y)
              ctx.lineTo(project(m.x, m.z), m.y)
            }
          ctx.stroke()
          ctx.globalAlpha = mix
          ctx.beginPath()
          ctx.arc(x, n.y, 3 + n.z / 40, 0, Math.PI * 2)
          ctx.fill()
        }
      ctx.globalAlpha = 1
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw)
    }
    draw()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    media.addEventListener('change', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      media.removeEventListener('change', schedule)
    }
  }, [light])
  return (
    <div className="signal-art" aria-hidden="true">
      <canvas ref={ref} />
      <i />
      <b />
    </div>
  )
}
