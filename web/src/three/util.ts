import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

export { reducedMotion, webglOK } from './support'

/** Soft studio reflections so glass and bubbles catch light. */
export function studioEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer)
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  pmrem.dispose()
  return env
}

/** requestAnimationFrame loop that pauses while the tab is hidden or the canvas is off-screen. */
export function loop(el: HTMLElement, frame: (t: number, dt: number) => void, animate: boolean): () => void {
  let raf = 0
  let last = performance.now()
  let visible = true
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
    if (visible && animate) start()
  })
  io.observe(el)
  const tick = (now: number) => {
    raf = 0
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    frame(now / 1000, dt)
    if (animate && visible && !document.hidden) raf = requestAnimationFrame(tick)
  }
  const start = () => {
    if (!raf) {
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }
  }
  const onVis = () => !document.hidden && animate && start()
  document.addEventListener('visibilitychange', onVis)
  start()
  return () => {
    cancelAnimationFrame(raf)
    io.disconnect()
    document.removeEventListener('visibilitychange', onVis)
  }
}

export function cssColor(name: string, fallback: string): THREE.Color {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return new THREE.Color(v || fallback)
}
