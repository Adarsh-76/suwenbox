import { useEffect, useRef, type RefObject } from 'react'

/** Synthetic geometry only; no device or biometric data is sampled. */
export default function SignalArt({
  light,
  skip,
  onIntroComplete,
}: {
  light: boolean
  skip: RefObject<boolean>
  onIntroComplete: () => void
}) {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = host.current!
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let disposed = false
    let generation = 0
    let cleanup = () => {}
    async function mount() {
      const current = ++generation
      if (motion.matches) return
      const [THREE, { gsap }, { ScrollTrigger }] = await Promise.all([
        import('./sceneEngine'),
        import('gsap'),
        import('gsap/ScrollTrigger'),
      ])
      if (disposed || motion.matches || current !== generation) return
      gsap.registerPlugin(ScrollTrigger)
      let renderer: InstanceType<typeof THREE.WebGLRenderer>
      try {
        renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: false,
          powerPreference: 'low-power',
        })
      } catch {
        onIntroComplete()
        return
      }
      renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 800 ? 1.25 : 1.75))
      element.appendChild(renderer.domElement)
      element.classList.add('signal-ready')
      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100)
      camera.position.z = 8
      const group = new THREE.Group()
      scene.add(group)
      const count = innerWidth < 800 ? 2600 : 6200
      const targets = Array.from({ length: 5 }, () => new Float32Array(count * 3))
      const scatter = new Float32Array(count * 3)
      let seed = 34
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
      const nodes = Array.from({ length: 44 }, (_, i) => {
        const y = 1 - (2 * (i + 0.5)) / 44,
          a = i * 2.39996,
          r = Math.sqrt(1 - y * y)
        return new THREE.Vector3(Math.cos(a) * r * 2, y * 2, Math.sin(a) * r * 2)
      })
      const shield = new THREE.Shape()
      shield.moveTo(0, 2.1)
      shield.quadraticCurveTo(0.9, 1.5, 1.65, 1.45)
      shield.bezierCurveTo(1.8, -0.5, 0.9, -1.8, 0, -2.1)
      shield.bezierCurveTo(-0.9, -1.8, -1.8, -0.5, -1.65, 1.45)
      shield.quadraticCurveTo(-0.9, 1.5, 0, 2.1)
      const outline = shield.getPoints(240)
      for (let i = 0; i < count; i++) {
        const o = i * 3,
          a = random() * Math.PI * 2
        const r = 0.12 + Math.floor(random() * 32) * 0.055
        const x = r * Math.cos(a),
          y = r * 1.35 * Math.sin(a)
        targets[0].set(
          [
            x + 0.16 * Math.sin(y * 2) - y * 0.15,
            y + 0.22 * Math.sin(x * 2),
            0.4 * Math.sqrt(Math.max(0, 1 - r / 2)),
          ],
          o,
        )
        const sy = 1 - (2 * (i + 0.5)) / count,
          sr = Math.sqrt(1 - sy * sy),
          sa = i * 2.39996
        targets[1].set([Math.cos(sa) * sr * 2, sy * 2, Math.sin(sa) * sr * 2], o)
        const n = nodes[i % nodes.length],
          m = nodes[((i % nodes.length) + 7) % nodes.length],
          t = random()
        targets[2].set([n.x + (m.x - n.x) * t, n.y + (m.y - n.y) * t, n.z + (m.z - n.z) * t], o)
        const edge = outline[i % outline.length],
          inset = 0.28 + Math.floor(random() * 18) / 24
        targets[3].set([edge.x * inset, edge.y * inset, 0.25 * Math.sin(inset * Math.PI)], o)
        targets[4].set([(random() - 0.5) * 8, (random() - 0.5) * 5, random() * 4], o)
        scatter.set([(random() - 0.5) * 10, (random() - 0.5) * 8, (random() - 0.5) * 6], o)
      }
      const positions = new Float32Array(count * 3)
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute(
        'position',
        new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage),
      )
      const material = new THREE.PointsMaterial({
        color: light ? '#66645F' : '#D6D4CE',
        size: 0.017,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.NormalBlending,
      })
      const points = new THREE.Points(geometry, material)
      points.frustumCulled = false
      group.add(points)
      const nodeGeometry = new THREE.BufferGeometry().setFromPoints(nodes)
      const nodeMaterial = new THREE.PointsMaterial({ color: light ? '#935025' : '#D79462', size: .045, transparent: true, opacity: 0, depthWrite: false })
      group.add(new THREE.Points(nodeGeometry, nodeMaterial))
      const dustGeometry = new THREE.BufferGeometry()
      dustGeometry.setAttribute('position', new THREE.BufferAttribute(scatter.slice(0, 600), 3))
      const dustMaterial = new THREE.PointsMaterial({
        color: light ? '#66645F' : '#D6D4CE',
        size: 0.012,
        opacity: 0.3,
        transparent: true,
        depthWrite: false,
      })
      const dust = new THREE.Points(dustGeometry, dustMaterial)
      scene.add(dust)
      const state = { progress: 0 }
      const tween = gsap.to(state, {
        progress: 4,
        ease: 'none',
        scrollTrigger: {
          trigger: element.closest('.sb-story'),
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.7,
        },
      })
      const pointer = { x: 0, y: 0, active: false }
      const move = (event: PointerEvent) => {
        if (event.pointerType !== 'mouse') return
        const rect = element.getBoundingClientRect()
        pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
        pointer.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1)
        pointer.active = Math.abs(pointer.x) < 1 && Math.abs(pointer.y) < 1
      }
      const leave = () => {
        pointer.active = false
        pointer.x = pointer.y = 0
      }
      window.addEventListener('pointermove', move, { passive: true })
      document.addEventListener('pointerleave', leave)
      const resize = new ResizeObserver(() => {
        const { width, height } = element.getBoundingClientRect()
        renderer.setSize(width, height)
        camera.aspect = width / Math.max(height, 1)
        camera.updateProjectionMatrix()
      })
      resize.observe(element)
      let contextLost = false
      let visible = true,
        frame = 0,
        introComplete = false
      const born = performance.now()
      function draw(time: number) {
        frame = 0
        if (disposed || contextLost || !visible || document.hidden || motion.matches) return
        const p = state.progress,
          stage = Math.min(3, Math.floor(p)),
          fraction = p - stage
        const mix = fraction * fraction * (3 - 2 * fraction)
        const intro = skip.current ? 1 : Math.min(1, (time - born) / 1700)
        if (intro === 1 && !introComplete) {
          introComplete = true
          onIntroComplete()
        }
        const assemble = 1 - (1 - intro) ** 3
        for (let i = 0; i < count; i++) {
          const o = i * 3
          for (let axis = 0; axis < 3; axis++) {
            const target = targets[stage][o + axis] * (1 - mix) + targets[stage + 1][o + axis] * mix
            positions[o + axis] = scatter[o + axis] * (1 - assemble) + target * assemble
          }
          if (pointer.active) {
            const dx = positions[o] - pointer.x * 2.9,
              dy = positions[o + 1] - pointer.y * 2.9
            const force = Math.exp(-(dx * dx + dy * dy) * 5) * 0.22
            positions[o] += dx * force
            positions[o + 1] += dy * force
            positions[o + 2] += force * 1.5
          }
        }
        geometry.attributes.position.needsUpdate = true
        nodeMaterial.opacity = Math.max(0, 1 - Math.abs(p - 1.5) / .8) * .9
        group.rotation.y +=
          (pointer.x * 0.14 + Math.sin(p * Math.PI) * 0.32 - group.rotation.y) * 0.04
        group.rotation.x += (-pointer.y * 0.08 - group.rotation.x) * 0.04
        camera.position.z = 8 - Math.sin((p * Math.PI) / 4) * 0.6
        material.opacity = 0.85 * (1 - Math.max(0, p - 3))
        dust.rotation.z = time * 0.000012
        renderer.render(scene, camera)
        frame = requestAnimationFrame(draw)
      }
      const resume = () => {
        if (!frame && !contextLost && visible && !document.hidden) frame = requestAnimationFrame(draw)
      }
      const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting
        if (visible) resume()
        else {
          cancelAnimationFrame(frame)
          frame = 0
        }
      })
      observer.observe(element)
      document.addEventListener('visibilitychange', resume)
      const lost = (event: Event) => {
        event.preventDefault()
        contextLost = true
        cancelAnimationFrame(frame)
        element.classList.remove('signal-ready')
        onIntroComplete()
      }
      renderer.domElement.addEventListener('webglcontextlost', lost)
      resume()
      cleanup = () => {
        cancelAnimationFrame(frame)
        tween.scrollTrigger?.kill()
        tween.kill()
        observer.disconnect()
        resize.disconnect()
        window.removeEventListener('pointermove', move)
        document.removeEventListener('pointerleave', leave)
        document.removeEventListener('visibilitychange', resume)
        renderer.domElement.removeEventListener('webglcontextlost', lost)
        nodeGeometry.dispose(); nodeMaterial.dispose()
        geometry.dispose()
        material.dispose()
        dustGeometry.dispose()
        dustMaterial.dispose()
        renderer.dispose()
        renderer.forceContextLoss()
        renderer.domElement.remove()
        element.classList.remove('signal-ready')
      }
    }
    const change = () => {
      generation++
      cleanup()
      cleanup = () => {}
      if (!motion.matches) void mount().catch(onIntroComplete)
    }
    motion.addEventListener('change', change)
    void mount().catch(onIntroComplete)
    return () => {
      disposed = true
      cleanup()
      motion.removeEventListener('change', change)
    }
  }, [light, skip, onIntroComplete])
  return (
    <div ref={host} className="signal-art" aria-hidden="true">
      <svg className="signal-fallback" viewBox="-260 -300 520 600">
        {Array.from({ length: 30 }, (_, i) => (
          <ellipse
            key={i}
            rx={12 + i * 5.8}
            ry={18 + i * 7.8}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="1 4"
            transform="rotate(-17)"
          />
        ))}
      </svg>
      <div className="signal-orbit" />
      <div className="signal-orbit signal-orbit--outer" />
    </div>
  )
}
