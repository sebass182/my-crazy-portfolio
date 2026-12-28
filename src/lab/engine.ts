import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  ColorManagement,
  CustomBlending,
  Group,
  LinearSRGBColorSpace,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  Texture,
  TextureLoader,
  VideoTexture,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three'
import { Z, galaxyZ, planeZ, portraitZ, ringZ, type LabState } from './layout'
import { particleFrag, particleVert, planeFrag, planeVert, postFrag, postVert } from './shaders'

/* The lab's WebGL scene. One camera flies down −z through: a blob of particles (hero) → a tunnel of dust with the project
   screens hanging in it → the same particles drawn as a portrait → a carousel of agency screenshots → a galaxy (contact).
   Nothing here knows about the scroll: the page hands a LabState every frame (see layout.ts) and this draws it.
   Colours are written as-is (no colour management): the pictures are sRGB and so is the screen. */
ColorManagement.enabled = false

export type EngineOptions = {
  host: HTMLElement
  screens: string[] // one per project, 1161 × 725
  films?: (string | undefined)[] // a silent film for some of the screens: it takes the picture's place once it plays
  portrait: string
  others: { src: string; w: number; h: number }[]
  low: boolean // phones and weak machines: fewer particles, lower resolution
  onProgress: (loaded: number, total: number) => void
}

export type Engine = {
  ready: Promise<void>
  frame: (time: number, dt: number, vel: number, s: LabState) => void
  resize: () => void
  front: () => number // index of the carousel picture facing the camera
  hover: (on: boolean) => void // the pointer is over the project screen in focus
  rest: () => void // a case study covers the scene: the films stop until the next frame
  dispose: () => void
}

const FOV = 40
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

export function createEngine(o: EngineOptions): Engine {
  const n = o.screens.length
  const canvas = document.createElement('canvas') // our own canvas: a context can't be taken twice from the same one
  canvas.className = 'lab__gl'
  canvas.setAttribute('aria-hidden', 'true')
  o.host.prepend(canvas)

  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' })
  renderer.outputColorSpace = LinearSRGBColorSpace
  renderer.autoClear = true
  // sharp, but never more pixels than a 1440p screen's worth (a 4K monitor would otherwise quadruple the work for nothing you can see)
  // the canvas is as tall as the screen with the phone's address bar away (100lvh): it doesn't change size when the bar slides
  const size = () => ({ w: canvas.clientWidth || window.innerWidth, h: canvas.clientHeight || window.innerHeight })
  const pixelRatio = () => Math.min(window.devicePixelRatio || 1, o.low ? 1.5 : 1.75, Math.sqrt((o.low ? 1.7e6 : 3.7e6) / (size().w * size().h)))
  let dpr = pixelRatio()
  renderer.setPixelRatio(dpr)

  const scene = new Scene()
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 140)
  const target = new WebGLRenderTarget(2, 2, { samples: o.low ? 0 : 4, depthBuffer: true })

  // ── Post: the frame is drawn once more through a lens (colour fringes and a pull that grow with the scroll speed, grain, vignette)
  const postScene = new Scene()
  const postCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const post = new ShaderMaterial({
    vertexShader: postVert,
    fragmentShader: postFrag,
    depthTest: false,
    depthWrite: false,
    uniforms: { tDiffuse: { value: target.texture }, uVel: { value: 0 }, uTime: { value: 0 }, uRes: { value: new Vector2(1, 1) }, uAccent: { value: new Vector3(0.5, 0.9, 1) } },
  })
  const postQuad = new Mesh(new PlaneGeometry(2, 2), post)
  postQuad.frustumCulled = false
  postScene.add(postQuad)

  // ── Particles: every particle knows its place in each of the four shapes; the vertex shader blends them by weight
  const count = o.low ? 34000 : 78000
  const cols = Math.round(Math.sqrt((count * 900) / 1159))
  const rows = Math.ceil(count / cols)
  const seeds = new Float32Array(count * 4)
  const uvs = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    seeds[i * 4] = Math.random()
    seeds[i * 4 + 1] = Math.random()
    seeds[i * 4 + 2] = Math.random()
    seeds[i * 4 + 3] = Math.random()
    uvs[i * 2] = ((i % cols) + 0.5) / cols
    uvs[i * 2 + 1] = (Math.floor(i / cols) + 0.5) / rows
  }
  const pGeo = new BufferGeometry()
  pGeo.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3))
  pGeo.setAttribute('aSeed', new BufferAttribute(seeds, 4))
  pGeo.setAttribute('aUv', new BufferAttribute(uvs, 2))
  const blank = new Texture()
  const pMat = new ShaderMaterial({
    vertexShader: particleVert,
    fragmentShader: particleFrag,
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    uniforms: {
      uTime: { value: 0 },
      uCamZ: { value: Z.heroCam },
      uProj: { value: 1 },
      uAspect: { value: 1 },
      uFit: { value: 1 },
      uIntro: { value: 0 },
      uW: { value: new Vector4(1, 0, 0, 0) },
      uTunnelLen: { value: Z.tunnel },
      uPortrait: { value: blank },
      uPortraitOn: { value: 0 },
      uPortraitPos: { value: new Vector3(0, 0, portraitZ(n)) },
      uPortraitSize: { value: new Vector2(3, 3.9) },
      uPortraitRot: { value: 0 },
      uPortraitDim: { value: 1 },
      uPortraitPoint: { value: 0.02 },
      uGalaxyPos: { value: new Vector3(0, -0.35, galaxyZ(n)) },
      uGalaxyScale: { value: 1 },
      uAccent: { value: new Vector3(0.5, 0.9, 1) },
      uMouse: { value: new Vector2(9, 9) },
      uMouseForce: { value: 0 },
      uVel: { value: 0 },
    },
  })
  const points = new Points(pGeo, pMat)
  points.frustumCulled = false
  points.renderOrder = 2
  scene.add(points)

  // ── Screens: one bendable sheet per project, hanging in the tunnel; the same sheet for the carousel pictures
  const sheet = new PlaneGeometry(1, 1, 28, 18)
  const makeSheet = (aspect: number) =>
    new ShaderMaterial({
      vertexShader: planeVert,
      fragmentShader: planeFrag,
      transparent: true,
      uniforms: {
        uMap: { value: blank },
        uLoaded: { value: 0 },
        uAlpha: { value: 0 },
        uLight: { value: 1 },
        uVel: { value: 0 },
        uTime: { value: 0 },
        uAspect: { value: aspect },
        uRadius: { value: 0.035 },
        uSeed: { value: Math.random() * 10 },
      },
    })

  const planeAspect = 1161 / 725
  const planes = o.screens.map((_, i) => {
    const m = new Mesh(sheet, makeSheet(planeAspect))
    m.position.z = planeZ(i)
    m.renderOrder = 1
    m.visible = false
    scene.add(m)
    return m
  })

  const ring = new Group()
  ring.position.set(0, -0.15, ringZ(n))
  scene.add(ring)
  const ringItems = o.others.map((p, i) => {
    const aspect = p.w / p.h
    const h = Math.min(2.5, 2.1 / aspect)
    const m = new Mesh(sheet, makeSheet(aspect))
    const a = (i / o.others.length) * Math.PI * 2
    m.scale.set(h * aspect, h, 1)
    m.position.set(Math.sin(a) * Z.ringR, ((i % 3) - 1) * 0.28, Math.cos(a) * Z.ringR)
    m.rotation.y = a
    m.renderOrder = 1
    m.userData.a = a
    m.visible = false
    ring.add(m)
    return m
  })

  // ── Pictures: the portrait and the first screens hold the loader; the rest arrive behind the scenes
  const loader = new TextureLoader()
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  const textures: Texture[] = []
  let alive = true
  const load = (src: string, use: (t: Texture) => void) =>
    new Promise<void>((done) => {
      loader.load(
        src,
        (t) => {
          if (!alive) return t.dispose()
          t.anisotropy = aniso
          textures.push(t)
          use(t)
          done()
        },
        undefined,
        () => done(), // a missing picture leaves its sheet invisible; the page goes on
      )
    })
  const intoSheet = (m: Mesh) => (t: Texture) => {
    const u = (m.material as ShaderMaterial).uniforms
    u.uMap.value = t
    u.uLoaded.value = 1
  }

  // a screen's film is only fetched once that screen shows; it rests while the screen is out of sight
  const films = planes.map((m, i) => {
    const src = o.films?.[i]
    if (!src) return null
    const v = document.createElement('video')
    v.muted = v.loop = v.playsInline = true
    v.preload = 'none'
    v.src = src
    v.addEventListener(
      'playing',
      () => {
        if (!alive) return
        const t = new VideoTexture(v)
        textures.push(t)
        intoSheet(m)(t)
      },
      { once: true },
    )
    return { v, on: false }
  })
  const runFilm = (i: number, on: boolean) => {
    const f = films[i]
    if (!f || f.on === on) return
    f.on = on
    if (on) f.v.play().catch(() => {}) // refused: the picture stays
    else f.v.pause()
  }

  const first = 3
  const critical = [
    () =>
      load(o.portrait, (t) => {
        pMat.uniforms.uPortrait.value = t
        pMat.uniforms.uPortraitOn.value = 1
      }),
    ...planes.slice(0, first).map((m, i) => () => load(o.screens[i], intoSheet(m))),
  ]
  let loaded = 0
  o.onProgress(0, critical.length)
  const ready = Promise.all(
    critical.map((job) =>
      job().then(() => {
        if (alive) o.onProgress(++loaded, critical.length)
      }),
    ),
  ).then(() => {
    // the rest, one after the other so the first scroll isn't fighting twenty decodes
    void (async () => {
      for (let i = first; i < planes.length && alive; i++) await load(o.screens[i], intoSheet(planes[i]))
      for (let i = 0; i < ringItems.length && alive; i++) await load(o.others[i].src, intoSheet(ringItems[i]))
    })()
  })

  // ── Pointer: the camera leans towards it, the particles step aside
  const mouse = { x: 0, y: 0, sx: 0, sy: 0, force: 0, seen: false }
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return // a finger is scrolling, not pointing
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1
    mouse.y = -((e.clientY / window.innerHeight) * 2 - 1)
    mouse.seen = true
  }
  window.addEventListener('pointermove', onMove, { passive: true })

  // ── Size: everything that has to fit the screen is measured against the camera's view at the distance it is seen from
  const view = { aspect: 1, fitX: 1, planeScale: 1, narrow: false }
  const half = Math.tan(((FOV / 2) * Math.PI) / 180) // half the view's height, per unit of distance
  const last = { w: 0, h: 0 }
  function resize() {
    const { w, h } = size()
    if (w === last.w && h === last.h) return
    last.w = w
    last.h = h
    dpr = pixelRatio()
    renderer.setPixelRatio(dpr)
    renderer.setSize(w, h, false)
    target.setSize(Math.round(w * dpr), Math.round(h * dpr))
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    view.aspect = w / h
    view.narrow = w / h < 0.95
    view.fitX = clamp(view.aspect / 1.7, 0.5, 1)
    view.planeScale = Math.min(1, (2 * half * Z.focus * view.aspect * (view.narrow ? 0.9 : 0.64)) / Z.planeW)
    post.uniforms.uRes.value.set(w * dpr, h * dpr)
    const u = pMat.uniforms
    u.uProj.value = (h * dpr) / (2 * half)
    u.uAspect.value = view.aspect
    u.uFit.value = view.fitX
    // portrait: beside the words on a wide screen; behind them, centred and smaller, on a tall one
    const visW = 2 * half * Z.aboutCam * view.aspect
    const pw = view.narrow ? Math.min(3, visW * 0.72) : Math.min(3, visW * 0.36)
    u.uPortraitSize.value.set(pw, (pw * 1159) / 900)
    u.uPortraitPos.value.set(view.narrow ? 0 : visW * 0.265, view.narrow ? 1.0 : 0, portraitZ(n))
    u.uPortraitPoint.value = (pw / cols) * 1.5
    u.uGalaxyScale.value = view.narrow ? 0.62 : 1
  }
  resize()

  let frontIndex = 0
  let hoverGoal = 0
  let hover = 0

  function frame(time: number, dt: number, vel: number, s: LabState) {
    const k = 1 - Math.exp(-dt * 4)
    mouse.sx += (mouse.x - mouse.sx) * k
    mouse.sy += (mouse.y - mouse.sy) * k
    mouse.force += ((mouse.seen ? 1 : 0) - mouse.force) * k
    const v = clamp(vel, -1.6, 1.6) // screens of scroll per second, eased by the page
    hover += (hoverGoal - hover) * (1 - Math.exp(-dt * 7))

    camera.position.set(mouse.sx * 0.28, s.camY + mouse.sy * 0.16, s.camZ)
    camera.rotation.set(s.pitch + mouse.sy * 0.018, -mouse.sx * 0.028, v * -0.012)

    const u = pMat.uniforms
    u.uTime.value = time
    u.uCamZ.value = s.camZ
    u.uIntro.value = s.intro
    u.uW.value.set(s.blob, s.tunnel, s.portrait, s.galaxy)
    u.uPortraitRot.value = s.portraitRot + mouse.sx * 0.12
    u.uPortraitDim.value = view.narrow ? s.portraitDim : 1 // on a tall screen the later beats' words reach up over it
    u.uAccent.value.set(s.acR, s.acG, s.acB)
    u.uMouse.value.set(mouse.sx, mouse.sy)
    u.uMouseForce.value = mouse.force
    u.uVel.value = v

    // project screens: far ahead they fade in, at "focus" they face the camera, then they swing aside like a door as it passes
    const w = Z.planeW * view.planeScale
    for (let i = 0; i < planes.length; i++) {
      const m = planes[i]
      const mu = (m.material as ShaderMaterial).uniforms
      const d = s.camZ - planeZ(i)
      const side = i % 2 ? 1 : -1
      let x = view.narrow ? 0 : side * 0.2
      let ry = -side * (view.narrow ? 0.07 : 0.12)
      let alpha: number
      let light = 1
      if (d >= Z.focus) {
        const far = d - Z.focus
        alpha = 1 - smooth(5, 15, far)
        x += side * far * (view.narrow ? 0.03 : 0.07)
        light = 1 - smooth(1, 9, far) * 0.55
      } else {
        const p = clamp((Z.focus - d) / Z.focus, 0, 1.3)
        const e = p * p
        x += side * e * (w * 0.9 + 1.2)
        ry += -side * e * 1.15
        alpha = 1 - smooth(0.5, 0.98, p)
      }
      alpha *= 1 - s.blob // nothing shows through the hero
      m.visible = alpha > 0.003 && mu.uLoaded.value > 0
      runFilm(i, m.visible)
      if (!m.visible) continue
      const near = 1 - smooth(0, 3, Math.abs(d - Z.focus)) // 1 when this is the screen in focus
      // on a wide screen the project's name lies across its screen: the picture steps back for it, and comes forward under the pointer
      mu.uLight.value = light * (view.narrow ? 1 : 1 - near * 0.5 * (1 - hover))
      m.position.x = x
      m.position.y = ((i % 3) - 1) * 0.05 + (view.narrow ? 0.55 : 0.1)
      m.rotation.set(-mouse.sy * 0.06 * near, ry + mouse.sx * 0.1 * near, 0)
      const lift = 1 + hover * near * 0.045
      m.scale.set(w * lift, (w / planeAspect) * lift, 1)
      mu.uAlpha.value = alpha
      mu.uVel.value = v + hover * near * 0.35 * Math.sin(time * 2.2)
      mu.uTime.value = time
    }

    // carousel
    ring.visible = s.ring > 0.003
    if (ring.visible) {
      ring.rotation.y = s.ringRot
      const fit = view.narrow ? 0.72 : 1
      ring.scale.setScalar(fit)
      let best = -2
      for (let i = 0; i < ringItems.length; i++) {
        const m = ringItems[i]
        const mu = (m.material as ShaderMaterial).uniforms
        const facing = Math.cos(m.userData.a + s.ringRot) // 1 = facing the camera, −1 = at the back
        if (facing > best) {
          best = facing
          frontIndex = i
        }
        m.visible = mu.uLoaded.value > 0
        mu.uAlpha.value = s.ring * (0.16 + 0.84 * smooth(-0.7, 0.75, facing))
        mu.uLight.value = 0.35 + 0.65 * smooth(-0.2, 0.9, facing)
        mu.uVel.value = v * 0.6
        mu.uTime.value = time
      }
    }

    renderer.setRenderTarget(target)
    renderer.setClearColor((Math.round(s.bgR * 255) << 16) | (Math.round(s.bgG * 255) << 8) | Math.round(s.bgB * 255), 1)
    renderer.clear()
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    post.uniforms.uVel.value = v
    post.uniforms.uTime.value = time
    post.uniforms.uAccent.value.set(s.acR, s.acG, s.acB)
    renderer.render(postScene, postCam)
  }

  function dispose() {
    alive = false
    window.removeEventListener('pointermove', onMove)
    films.forEach((f) => {
      if (!f) return
      f.v.pause()
      f.v.removeAttribute('src')
      f.v.load()
    })
    textures.forEach((t) => t.dispose())
    blank.dispose()
    pGeo.dispose()
    pMat.dispose()
    sheet.dispose()
    ;[...planes, ...ringItems].forEach((m) => (m.material as ShaderMaterial).dispose())
    postQuad.geometry.dispose()
    post.dispose()
    target.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }

  return { ready, frame, resize, front: () => frontIndex, hover: (on) => void (hoverGoal = on ? 1 : 0), rest: () => films.forEach((_, i) => runFilm(i, false)), dispose }
}
