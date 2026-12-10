import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { Label } from '../lib/score'
import { cssColor, loop, reducedMotion, studioEnv } from './util'

// The score as a 3D pint: liquid rises to the score, colour follows the label,
// foam and rising bubbles on a pass, an empty red-tinted cracked glass on HONEYPOT.
// Drag to turn it. The SVG <Glass> stays as the no-WebGL / reduced-motion fallback.

const H0 = 0.18 // glass base thickness
const H1 = 2.4 // glass height
const RB = 0.52
const RT = 0.67
const WALL = 0.035
const inner = (y: number) => RB - WALL + ((RT - RB) * (y - H0)) / (H1 - H0)
const LIQ_MAX = H1 - 0.32

function liquidGeo(level: number) {
  const top = H0 + 0.002 + (LIQ_MAX - H0) * level
  const pts = [new THREE.Vector2(0, H0 + 0.002), new THREE.Vector2(inner(H0) - 0.004, H0 + 0.002)]
  for (let i = 1; i <= 8; i++) {
    const y = H0 + ((top - H0) * i) / 8
    pts.push(new THREE.Vector2(inner(y) - 0.004, y))
  }
  pts.push(new THREE.Vector2(0, top))
  return { geo: new THREE.LatheGeometry(pts, 64), top }
}

function foamGeo(top: number) {
  const r = inner(top) - 0.004
  const pts = [
    new THREE.Vector2(0, top - 0.01), new THREE.Vector2(r, top - 0.01), new THREE.Vector2(inner(top + 0.12) - 0.004, top + 0.12),
    new THREE.Vector2(r * 0.92, top + 0.2), new THREE.Vector2(r * 0.6, top + 0.25), new THREE.Vector2(0, top + 0.27),
  ]
  return new THREE.LatheGeometry(pts, 64)
}

export default function Glass3D({ score, label }: { score: number | null; label: Label | null }) {
  const ref = useRef<HTMLDivElement>(null)
  const state = useRef({ score, label })
  state.current = { score, label }

  useEffect(() => {
    const host = ref.current!
    const still = reducedMotion()
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.8
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.environment = studioEnv(renderer)
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
    camera.position.set(0, 1.75, 6.2)
    camera.lookAt(0, 1.2, 0)
    scene.add(new THREE.HemisphereLight(0xffffff, 0xc9b48a, 0.8))
    const key = new THREE.DirectionalLight(0xffffff, 1.6)
    key.position.set(3, 5, 4)
    scene.add(key)
    const rim = new THREE.DirectionalLight(0xffe2b0, 1.4)
    rim.position.set(-4, 2, -3)
    scene.add(rim)

    const rig = new THREE.Group()
    scene.add(rig)

    // Glass: lathe with real wall thickness and a heavy base.
    const prof = [
      new THREE.Vector2(0, 0), new THREE.Vector2(RB - 0.02, 0), new THREE.Vector2(RB, 0.03), new THREE.Vector2(RT, H1),
      new THREE.Vector2(RT - WALL, H1), new THREE.Vector2(inner(H0), H0), new THREE.Vector2(0, H0),
    ]
    // Plain transparent glass (not transmission): the canvas is see-through to the page,
    // and transmission would render the page behind it as white.
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03,
      envMapIntensity: 2.4, transparent: true, opacity: 0.1, side: THREE.FrontSide, depthWrite: false,
    })
    const glass = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), glassMat)
    rig.add(glass)
    // Ink rim: darkens the glass where it turns away from the camera, so the 3D pint
    // keeps the app's drawn, outlined look without hiding what is inside.
    const rimInk = new THREE.Mesh(
      glass.geometry,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { ink: { value: cssColor('--stout', '#23160f') } },
        vertexShader: `varying vec3 vN; varying vec3 vV;
          void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform vec3 ink; varying vec3 vN; varying vec3 vV;
          void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); float a = smoothstep(0.55, 0.95, f); gl_FragColor = vec4(ink, a * 0.9); }`,
      }),
    )
    rig.add(rimInk)
    const stout = cssColor('--stout', '#23160f')
    const lip = new THREE.Mesh(new THREE.TorusGeometry(RT - WALL / 2, 0.018, 12, 96), new THREE.MeshStandardMaterial({ color: stout, roughness: 0.4 }))
    lip.rotation.x = Math.PI / 2
    lip.position.y = H1
    rig.add(lip)

    // Opaque liquid draws before the transparent glass, so it reads clearly through it.
    const liquidMat = new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.15, envMapIntensity: 0.55 })
    let liq = liquidGeo(0.001)
    const liquid = new THREE.Mesh(liq.geo, liquidMat)
    rig.add(liquid)
    const foamMat = new THREE.MeshStandardMaterial({ color: cssColor('--foam', '#fffdf7'), roughness: 1 })
    const foam = new THREE.Mesh(foamGeo(liq.top), foamMat)
    rig.add(foam)

    const NB = 26
    const bubbles = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0xfff6dc, roughness: 0.2, transparent: true, opacity: 0.75 }),
      NB,
    )
    rig.add(bubbles)
    const bs = Array.from({ length: NB }, () => ({ a: Math.random() * 6.28, r: Math.random(), y: Math.random(), v: 0.25 + Math.random() * 0.4 }))

    const crackMat = new THREE.LineBasicMaterial({ color: cssColor('--bad', '#b3261e') })
    const crackPts = [[0, 2.2], [-0.12, 1.75], [0.1, 1.45], [-0.08, 1.0], [0.06, 0.7]].map(([a, y]) => {
      const r = inner(y) + WALL + 0.004
      return new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r)
    })
    const crack = new THREE.Line(new THREE.BufferGeometry().setFromPoints(crackPts), crackMat)
    rig.add(crack)

    // Pointer drag to turn the glass.
    let drag: number | null = null
    let spin = 0.35
    const down = (e: PointerEvent) => { drag = e.clientX; host.setPointerCapture(e.pointerId) }
    const move = (e: PointerEvent) => {
      if (drag == null) return
      rig.rotation.y += (e.clientX - drag) * 0.012
      spin = (e.clientX - drag) * 0.6
      drag = e.clientX
    }
    const up = () => { drag = null }
    host.addEventListener('pointerdown', down)
    host.addEventListener('pointermove', move)
    host.addEventListener('pointerup', up)
    host.addEventListener('pointercancel', up)

    const resize = () => {
      const w = host.clientWidth
      const h = host.clientHeight
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(host)
    resize()

    const colors = {
      VERIFIED: cssColor('--amber', '#d8892b'),
      BASIC: cssColor('--brass', '#c9a227'),
      UNRATED: new THREE.Color('#d6b874'), // flat, pale pour: no critical issue, low score
    }
    const clear = new THREE.Color(0xffffff)
    const red = cssColor('--bad', '#b3261e')
    let level = 0
    let builtLevel = -1
    let lastKey = ''
    let shake = 0
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const v = new THREE.Vector3()
    const sc = new THREE.Vector3()

    const stop = loop(host, (t, dt) => {
      const { score: sNow, label: lNow } = state.current
      const k = `${lNow}-${sNow}`
      if (k !== lastKey) {
        lastKey = k
        if (!still) level = Math.min(level, 0.02) // pour again from empty
        if (lNow === 'HONEYPOT') shake = 1
      }
      const honey = lNow === 'HONEYPOT'
      const target = sNow == null || honey ? 0 : Math.max(0.02, Math.min(1, sNow / 100))
      level = still ? target : level + (target - level) * Math.min(1, dt * 2.2)
      if (Math.abs(level - builtLevel) > 0.0015) {
        liq.geo.dispose()
        liq = liquidGeo(Math.max(0.001, level))
        liquid.geometry = liq.geo
        foam.geometry.dispose()
        foam.geometry = foamGeo(liq.top)
        builtLevel = level
      }
      const c = lNow && lNow !== 'HONEYPOT' ? colors[lNow] : colors.UNRATED
      liquidMat.color.lerp(c, 0.12)
      liquid.visible = level > 0.01
      foam.visible = liquid.visible && (lNow === 'VERIFIED' || lNow === 'BASIC')
      glassMat.color.lerp(honey ? red : clear, 0.1)
      glassMat.opacity += ((honey ? 0.3 : 0.1) - glassMat.opacity) * 0.1
      crack.visible = honey

      // Bubbles rise inside the liquid only.
      bubbles.visible = liquid.visible && !honey
      bs.forEach((b, i) => {
        b.y += b.v * (still ? 0 : dt) / Math.max(0.3, level * 2)
        if (b.y > 1) { b.y = 0; b.a = Math.random() * 6.28; b.r = Math.random() }
        const y = H0 + 0.05 + (liq.top - H0 - 0.1) * b.y
        const rr = (inner(y) - 0.06) * Math.sqrt(b.r)
        v.set(Math.sin(b.a) * rr, y, Math.cos(b.a) * rr)
        sc.setScalar(0.012 + 0.014 * b.r)
        bubbles.setMatrixAt(i, m.compose(v, q, sc))
      })
      bubbles.instanceMatrix.needsUpdate = true

      if (drag == null && !still) {
        spin += (0.35 - spin) * Math.min(1, dt * 1.5)
        rig.rotation.y += spin * dt
      }
      shake = Math.max(0, shake - dt * 1.2)
      rig.position.x = still ? 0 : Math.sin(t * 40) * 0.04 * shake
      renderer.render(scene, camera)
    }, true)

    return () => {
      stop()
      ro.disconnect()
      renderer.dispose()
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh
        mesh.geometry?.dispose()
        const mat = mesh.material as THREE.Material | undefined
        mat?.dispose?.()
      })
      host.removeChild(renderer.domElement)
    }
  }, [])

  return (
    <div
      ref={ref}
      className="glass3d"
      role="img"
      aria-label={score == null ? 'empty glass' : `${score}/100 ${label}`}
      title="Drag to turn"
    />
  )
}
