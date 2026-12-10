import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { Label } from '../lib/score'
import { cssColor, loop, reducedMotion, studioEnv } from './util'

// The score as a 3D pint: liquid rises to the score, colour follows the label,
// foam and rising bubbles on a pass, an empty red-tinted cracked glass on HONEYPOT.
// Drag to turn it. The SVG <Glass> stays as the no-WebGL / reduced-motion fallback.

const H0 = 0.2 // heavy glass base
const H1 = 2.4 // rim height
const WALL = 0.03
// Nonic pint: tapered body, a bulge ~2/3 up (the grip ring), then in again to the rim.
const RB = 0.5
const RT = 0.64
const BULGE_Y = 1.92
const BULGE = 0.055
const outer = (y: number) => {
  const taper = RB + (RT - RB) * Math.min(1, Math.max(0, y / H1))
  const d = (y - BULGE_Y) / 0.22
  return taper + BULGE * Math.exp(-d * d) - (y > H1 - 0.06 ? (y - (H1 - 0.06)) * 0.2 : 0)
}
const inner = (y: number) => outer(y) - WALL
const LIQ_MAX = H1 - 0.34

// Beer is darker at the bottom and catches light near the top: brightness per height.
function shade(geo: THREE.BufferGeometry, y0: number, y1: number, lo: number, hi: number) {
  const pos = geo.getAttribute('position')
  const col = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, (pos.getY(i) - y0) / Math.max(0.001, y1 - y0)))
    const k = lo + (hi - lo) * t * t
    col.set([k, k, k], i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
}

function liquidGeo(level: number) {
  const top = H0 + 0.004 + (LIQ_MAX - H0) * level
  const pts = [new THREE.Vector2(0, H0 + 0.004)]
  for (let i = 0; i <= 16; i++) {
    const y = H0 + 0.004 + ((top - H0 - 0.004) * i) / 16
    pts.push(new THREE.Vector2(inner(y) - 0.003, y))
  }
  pts.push(new THREE.Vector2(0, top))
  const geo = new THREE.LatheGeometry(pts, 72)
  shade(geo, H0, top, 0.5, 1.0)
  return { geo, top }
}

function foamGeo(top: number) {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, top - 0.02)]
  const h = 0.24
  for (let i = 0; i <= 12; i++) {
    const t = i / 12
    const y = top - 0.02 + h * Math.sin((t * Math.PI) / 2) ** 0.7
    // Straight wall against the glass, then a soft rounded crown.
    const r = t < 0.55 ? inner(y) - 0.003 : (inner(y) - 0.003) * Math.cos(((t - 0.55) / 0.45) * (Math.PI / 2)) ** 0.6
    pts.push(new THREE.Vector2(Math.max(0, r), y))
  }
  pts.push(new THREE.Vector2(0, top - 0.02 + h + 0.01))
  return new THREE.LatheGeometry(pts, 72)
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
    // Neutral keeps beer hues (ACES pushes saturated amber toward pink).
    renderer.toneMapping = THREE.NeutralToneMapping
    renderer.toneMappingExposure = 0.9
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

    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const qd = new THREE.Quaternion()
    const Z = new THREE.Vector3(0, 0, 1)
    const v = new THREE.Vector3()
    const sc = new THREE.Vector3()
    const rig = new THREE.Group()
    scene.add(rig)

    // Glass: lathe with real wall thickness and a heavy base.
    const prof: THREE.Vector2[] = [new THREE.Vector2(0, 0), new THREE.Vector2(outer(0) - 0.03, 0), new THREE.Vector2(outer(0.03), 0.03)]
    for (let i = 1; i <= 40; i++) prof.push(new THREE.Vector2(outer((H1 * i) / 40), (H1 * i) / 40))
    prof.push(new THREE.Vector2(inner(H1) + 0.004, H1 + 0.004))
    for (let i = 40; i >= 0; i--) {
      const y = H0 + ((H1 - H0) * i) / 40
      prof.push(new THREE.Vector2(inner(y), y))
    }
    prof.push(new THREE.Vector2(0, H0))
    // Glass as a small custom shader: clear in the middle, reflective toward the edges
    // (Fresnel), one soft vertical highlight, and an ink rim on the silhouette so the pint
    // keeps the app's drawn look. Built-in glass materials laid a milky film over the beer.
    const glassMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: {
        ink: { value: cssColor('--stout', '#23160f') },
        tint: { value: new THREE.Color(0xffffff) },
        tintAmt: { value: 0 },
      },
      vertexShader: `varying vec3 vN; varying vec3 vV; varying float vUp;
        void main() {
          vUp = abs(normal.y);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform vec3 ink; uniform vec3 tint; uniform float tintAmt;
        varying vec3 vN; varying vec3 vV; varying float vUp;
        void main() {
          vec3 n = normalize(vN);
          float f = 1.0 - abs(dot(n, normalize(vV)));
          float side = 1.0 - smoothstep(0.45, 0.8, vUp);
          float edge = smoothstep(0.6, 0.97, f) * side;              // ink silhouette
          float fres = pow(f, 3.0) * 0.35;                           // reflections near the edges
          float streak = smoothstep(0.82, 0.97, n.x) * 0.45 * side;  // window highlight
          float streak2 = smoothstep(0.9, 0.99, -n.x) * 0.15 * side;
          vec3 col = mix(vec3(1.0), ink, edge);
          float a = max(edge * 0.9, fres + streak + streak2);
          col = mix(col, tint, tintAmt * (1.0 - edge));
          a = max(a, tintAmt * 0.2);
          gl_FragColor = vec4(col, a);
        }`,
    })
    const glass = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), glassMat)
    rig.add(glass)
    const stout = cssColor('--stout', '#23160f')
    const lip = new THREE.Mesh(new THREE.TorusGeometry(outer(H1) - WALL / 2, 0.016, 12, 96), new THREE.MeshStandardMaterial({ color: stout, roughness: 0.4 }))
    lip.rotation.x = Math.PI / 2
    lip.position.y = H1 + 0.002
    rig.add(lip)

    // Opaque liquid draws before the transparent glass, so it reads clearly through it.
    const liquidMat = new THREE.MeshPhysicalMaterial({ roughness: 0.25, envMapIntensity: 0.06, specularIntensity: 0.25, vertexColors: true })
    let liq = liquidGeo(0.001)
    const liquid = new THREE.Mesh(liq.geo, liquidMat)
    rig.add(liquid)
    const foamMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#fbf3e2'), roughness: 0.9 })
    const foam = new THREE.Mesh(foamGeo(liq.top), foamMat)
    rig.add(foam)

    // Foam grain: tiny bubbles on the crown so the head reads as foam, not plastic.
    const NG = 90
    const grain = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6), foamMat, NG)
    const gs = Array.from({ length: NG }, () => ({ a: Math.random() * 6.283, r: Math.sqrt(Math.random()), s: 0.012 + Math.random() * 0.022 }))
    rig.add(grain)

    // Condensation: droplets on the outside, only where the cold beer is behind the glass.
    const ND = 110
    const drops = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 10, 6),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, clearcoat: 1, envMapIntensity: 2, transparent: true, opacity: 0.3 }),
      ND,
    )
    const ds = Array.from({ length: ND }, () => ({ a: Math.random() * 6.283, y: Math.random(), s: 0.005 + Math.random() ** 4 * 0.02 }))
    rig.add(drops)
    const placeStatic = (top: number, wet: boolean) => {
      const n = new THREE.Vector3()
      gs.forEach((g, i) => {
        const rr = (inner(top) - 0.03) * g.r
        const y = top + 0.22 * Math.cos((g.r * Math.PI) / 2) ** 0.8
        v.set(Math.sin(g.a) * rr, y, Math.cos(g.a) * rr)
        sc.setScalar(g.s)
        grain.setMatrixAt(i, m.compose(v, q, sc))
      })
      grain.instanceMatrix.needsUpdate = true
      ds.forEach((d, i) => {
        const y = H0 + 0.08 + (top - H0 - 0.1) * d.y
        const r = outer(y) + d.s * 0.3
        n.set(Math.sin(d.a), 0, Math.cos(d.a))
        v.set(n.x * r, y, n.z * r)
        // Flattened against the glass, slightly elongated by gravity.
        qd.setFromUnitVectors(Z, n)
        sc.set(d.s, d.s * 1.35, d.s * 0.35)
        drops.setMatrixAt(i, m.compose(v, qd, sc))
      })
      drops.instanceMatrix.needsUpdate = true
      drops.visible = wet
    }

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
      // Beer colours (deeper than the UI accents so they survive lighting and tone mapping).
      VERIFIED: new THREE.Color('#a9580a'),
      BASIC: new THREE.Color('#b8891a'),
      UNRATED: new THREE.Color('#c4a463'), // flat, pale pour: no critical issue, low score
    }
    const red = cssColor('--bad', '#b3261e')
    let level = 0
    let builtLevel = -1
    let placed = ''
    let lastKey = ''
    let shake = 0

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
      const pk = `${builtLevel.toFixed(3)}-${lNow}`
      if (pk !== placed) {
        placed = pk
        placeStatic(liq.top, level > 0.05 && lNow !== 'HONEYPOT')
      }
      const c = lNow && lNow !== 'HONEYPOT' ? colors[lNow] : colors.UNRATED
      liquidMat.color.lerp(c, still ? 1 : 0.15)
      // Backlit glow: light through beer makes it luminous, not milky.
      liquidMat.emissive.copy(liquidMat.color).multiplyScalar(0.45)
      liquid.visible = level > 0.01
      foam.visible = liquid.visible && (lNow === 'VERIFIED' || lNow === 'BASIC')
      grain.visible = foam.visible
      glassMat.uniforms.tint.value.copy(red)
      glassMat.uniforms.tintAmt.value += ((honey ? 1 : 0) - glassMat.uniforms.tintAmt.value) * (still ? 1 : 0.1)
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
