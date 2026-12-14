import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { cssColor, loop, reducedMotion, studioEnv } from './util'

// Page background: amber and foam bubbles rising slowly behind the content,
// with a gentle parallax toward the pointer. Decorative only (aria-hidden).
export default function Bubbles() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = ref.current!
    const still = reducedMotion()
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.environment = studioEnv(renderer)
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100)
    camera.position.set(0, 0, 18)

    const small = innerWidth < 700
    const N = small ? 16 : 36 // U6: fewer bubbles, calmer background
    const geo = new THREE.SphereGeometry(1, 32, 16)
    const mk = (color: THREE.Color, opacity: number) =>
      new THREE.MeshPhysicalMaterial({
        color, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1,
        transparent: true, opacity, envMapIntensity: 1.4,
      })
    const amber = new THREE.InstancedMesh(geo, mk(cssColor('--amber', '#d8892b'), 0.5), Math.ceil(N * 0.45))
    const foam = new THREE.InstancedMesh(geo, mk(cssColor('--foam', '#fffdf7'), 0.7), Math.floor(N * 0.55))
    scene.add(amber, foam)

    type B = { x: number; y: number; z: number; r: number; v: number; ph: number }
    const W = 16
    const H = 12
    const rand = (a: number, b: number) => a + Math.random() * (b - a)
    const make = (y?: number): B => ({
      x: rand(-W, W), y: y ?? rand(-H, H), z: rand(-10, 2),
      r: Math.pow(Math.random(), 2.2) * 0.9 + 0.08, v: rand(0.25, 0.8), ph: rand(0, Math.PI * 2),
    })
    const bs = { amber: Array.from({ length: amber.count }, () => make()), foam: Array.from({ length: foam.count }, () => make()) }

    scene.add(new THREE.HemisphereLight(0xffffff, 0xd8c8a8, 1.2))
    const key = new THREE.DirectionalLight(0xffffff, 1.6)
    key.position.set(5, 8, 10)
    scene.add(key)

    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const s = new THREE.Vector3()
    const p = new THREE.Vector3()
    const pointer = { x: 0, y: 0 }
    const onMove = (e: PointerEvent) => {
      pointer.x = e.clientX / innerWidth - 0.5
      pointer.y = e.clientY / innerHeight - 0.5
    }
    addEventListener('pointermove', onMove)

    const resize = () => {
      renderer.setSize(innerWidth, innerHeight, false)
      camera.aspect = innerWidth / innerHeight
      camera.updateProjectionMatrix()
    }
    resize()
    addEventListener('resize', resize)

    const place = (mesh: THREE.InstancedMesh, list: B[], t: number, dt: number) => {
      list.forEach((b, i) => {
        b.y += b.v * dt
        if (b.y > H + 2) Object.assign(b, make(-H - 2))
        p.set(b.x + Math.sin(t * 0.6 + b.ph) * 0.4, b.y, b.z)
        s.setScalar(b.r * (1 + Math.sin(t * 2 + b.ph) * 0.04))
        mesh.setMatrixAt(i, m.compose(p, q, s))
      })
      mesh.instanceMatrix.needsUpdate = true
    }

    const stop = loop(host, (t, dt) => {
      place(amber, bs.amber, t, still ? 0 : dt)
      place(foam, bs.foam, t, still ? 0 : dt)
      camera.position.x += (pointer.x * 2 - camera.position.x) * 0.03
      camera.position.y += (-pointer.y * 1.5 - camera.position.y) * 0.03
      camera.lookAt(0, 0, 0)
      renderer.render(scene, camera)
    }, !still)

    return () => {
      stop()
      removeEventListener('pointermove', onMove)
      removeEventListener('resize', resize)
      geo.dispose()
      ;(amber.material as THREE.Material).dispose()
      ;(foam.material as THREE.Material).dispose()
      renderer.dispose()
      host.removeChild(renderer.domElement)
    }
  }, [])

  return <div ref={ref} className="bg3d" aria-hidden="true" />
}
