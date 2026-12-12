/*
 * The PR Gazette — 3D flyover engine.
 *
 * Framework-free so the Next.js route and the standalone preview share it.
 * THREE is passed in (npm import in Next, CDN import in the preview).
 *
 * Layers:
 *  1. Works everywhere: the real newspaper DOM on a CSS 3D plate that tilts
 *     back as you scroll, plus a Three.js "press room" world whose camera is
 *     matched to the CSS perspective so both line up pixel for pixel.
 *  2. Chrome lab ("Curl"): the sheet is drawn live into WebGL through the
 *     experimental HTML-in-Canvas API and bent up into a wall at the far end.
 *     Feature-detected; falls back to layer 1 on any error.
 */

const INK = '#0E0E0C'
const CREAM = '#F4EFE6'
const SEPIA = '#8a7c6e'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const lerp = (a, b, t) => a + (b - a) * t

function el(tag, cls, parent, html) {
  const n = document.createElement(tag)
  if (cls) n.className = cls
  if (html != null) n.innerHTML = html
  if (parent) parent.appendChild(n)
  return n
}

function hexToRgb(hex) {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Detects the experimental HTML-in-Canvas API (old and new shapes). */
export function htmlInCanvasSupport() {
  if (typeof window === 'undefined' || !window.WebGL2RenderingContext) return null
  const p = window.WebGL2RenderingContext.prototype
  if ('texElementSubImage2D' in p) return 'v2'
  if ('texElementImage2D' in p) return 'v1'
  return null
}

/* ── Wireframe props, one per desk ───────────────────────────── */

function buildProp(THREE, kind, mat) {
  const g = new THREE.Group()
  const wire = (geo) => new THREE.LineSegments(new THREE.WireframeGeometry(geo), mat)
  const edges = (geo) => new THREE.LineSegments(new THREE.EdgesGeometry(geo), mat)
  const add = (o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    o.position.set(x, y, z)
    o.rotation.set(rx, ry, rz)
    g.add(o)
    return o
  }
  switch (kind) {
    case 'press': {
      // Twin press rollers on a frame
      add(wire(new THREE.CylinderGeometry(55, 55, 360, 18, 1, true)), 0, 60, 0, 0, 0, Math.PI / 2)
      add(wire(new THREE.CylinderGeometry(55, 55, 360, 18, 1, true)), 0, -60, 0, 0, 0, Math.PI / 2)
      add(edges(new THREE.BoxGeometry(20, 260, 140)), -190, 0, 0)
      add(edges(new THREE.BoxGeometry(20, 260, 140)), 190, 0, 0)
      break
    }
    case 'quill': {
      add(wire(new THREE.ConeGeometry(22, 280, 10, 4)), 0, 0, 0, 0, 0, Math.PI)
      add(wire(new THREE.SphereGeometry(70, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.4)), 0, -40, 0, Math.PI, 0, 0)
      add(wire(new THREE.CylinderGeometry(50, 60, 70, 12, 1)), 0, -170, 0)
      break
    }
    case 'rack': {
      for (let i = 0; i < 5; i++) add(edges(new THREE.BoxGeometry(220, 44, 160)), 0, -100 + i * 50, 0)
      add(edges(new THREE.BoxGeometry(240, 270, 180)), 0, 0, 0)
      break
    }
    case 'briefcase': {
      add(edges(new THREE.BoxGeometry(260, 180, 70)), 0, 0, 0)
      add(wire(new THREE.TorusGeometry(40, 8, 6, 16, Math.PI)), 0, 90, 0)
      add(edges(new THREE.BoxGeometry(260, 4, 72)), 0, 40, 0)
      break
    }
    case 'flask': {
      const pts = [[0, -140], [95, -130], [105, -110], [90, -40], [40, 30], [32, 120], [42, 140]].map(
        ([x, y]) => new THREE.Vector2(x, y),
      )
      add(wire(new THREE.LatheGeometry(pts, 14)))
      break
    }
    case 'camera': {
      add(edges(new THREE.BoxGeometry(260, 160, 110)), 0, 0, 0)
      add(wire(new THREE.CylinderGeometry(58, 64, 90, 16, 2, true)), 0, 0, 95, Math.PI / 2, 0, 0)
      add(edges(new THREE.BoxGeometry(70, 40, 60)), -70, 100, 0)
      break
    }
    case 'books': {
      add(edges(new THREE.BoxGeometry(240, 40, 170)), 0, -60, 0)
      add(edges(new THREE.BoxGeometry(220, 34, 160)), 8, -22, 0, 0, 0.18, 0)
      add(edges(new THREE.BoxGeometry(230, 46, 165)), -6, 18, 0, 0, -0.12, 0)
      add(edges(new THREE.BoxGeometry(200, 30, 150)), 4, 56, 0, 0, 0.3, 0)
      break
    }
    case 'globe': {
      add(wire(new THREE.SphereGeometry(130, 16, 10)))
      add(wire(new THREE.TorusGeometry(150, 3, 4, 40, Math.PI * 1.3)), 0, 0, 0, 0, 0, -0.4)
      break
    }
    case 'cup': {
      const pts = [[0, -80], [70, -80], [82, 70], [86, 80]].map(([x, y]) => new THREE.Vector2(x, y))
      add(wire(new THREE.LatheGeometry(pts, 16)))
      add(wire(new THREE.TorusGeometry(34, 9, 6, 14, Math.PI * 1.2)), 86, 0, 0, 0, 0, -Math.PI * 0.6)
      add(wire(new THREE.CylinderGeometry(130, 130, 6, 20, 1)), 0, -86, 0)
      break
    }
    case 'envelope': {
      add(edges(new THREE.BoxGeometry(280, 180, 8)))
      const pos = new Float32Array([-140, 90, 4, 0, 0, 4, 0, 0, 4, 140, 90, 4, -140, -90, 4, -40, 10, 4, 140, -90, 4, 40, 10, 4])
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      g.add(new THREE.LineSegments(geo, mat))
      break
    }
    default: {
      add(wire(new THREE.TorusKnotGeometry(80, 18, 64, 6)))
    }
  }
  return g
}

/* ── Main ────────────────────────────────────────────────────── */

/**
 * @param {object} opts
 * @param {HTMLElement} opts.root   element with .fly-world canvas, .fly-stage > .fly-plate > (.fly-bed, .fly-sheet, .fly-type), .fly-spacer
 * @param {any} opts.THREE          three.js namespace
 * @param {string} [opts.homeHref]  link for "Read it flat"
 */
export function createFlyover({ root, THREE, homeHref = '/' }) {
  const stage = root.querySelector('.fly-stage')
  const plate = root.querySelector('.fly-plate')
  const sheet = root.querySelector('.fly-sheet')
  const bed = root.querySelector('.fly-bed')
  const typeLayer = root.querySelector('.fly-type')
  const spacer = root.querySelector('.fly-spacer')
  const worldCanvas = root.querySelector('.fly-world')

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const state = {
    s: window.scrollY,
    target: window.scrollY,
    vw: 0,
    vh: 0,
    W: 0,
    H: 0,
    P: 1200,
    tiltMax: 46,
    pullMax: 260,
    tiltF: 0,
    tilt: 0,
    calm: false,
    still: reduced.matches,
    enabled3d: !reduced.matches,
    curl: false,
    active: -1,
    sections: [],
    raf: 0,
    t0: performance.now(),
    last: performance.now(),
    fps: 60,
  }

  root.classList.add('fly-ready')
  // Shadow + chapter glow behind the sheet, on its own layer (opacity only)
  const glow = el('div', 'fly-glow')
  plate.insertBefore(glow, sheet)

  /* ── HUD ─────────────────────────────────────────────────── */
  const hud = el('div', 'fly-hud', root)
  hud.innerHTML = `
    <div class="fly-hud-row">
      <span class="fly-hud-brand">The PR Gazette · Flyover Edition</span>
      <span class="fly-hud-depth" aria-live="off"><b>0000</b> px · <i>Front page</i></span>
    </div>
    <div class="fly-hud-row fly-hud-btns">
      <button type="button" data-act="3d" aria-pressed="true">3D on</button>
      <button type="button" data-act="curl" hidden aria-pressed="false" title="Chrome lab: bends the paper with HTML-in-Canvas">Curl · lab</button>
      <a href="${homeHref}">Read it flat →</a>
    </div>
    <div class="fly-hud-note" hidden></div>`
  const hudDepth = hud.querySelector('.fly-hud-depth b')
  const hudSection = hud.querySelector('.fly-hud-depth i')
  const btn3d = hud.querySelector('[data-act="3d"]')
  const btnCurl = hud.querySelector('[data-act="curl"]')
  const hudNote = hud.querySelector('.fly-hud-note')
  const progress = el('div', 'fly-progress', root)
  const hicApi = htmlInCanvasSupport()
  if (hicApi) btnCurl.hidden = false

  const note = (msg) => {
    hudNote.textContent = msg
    hudNote.hidden = !msg
  }

  /* ── Measure sections and build the bed ──────────────────── */
  function measure() {
    state.vw = window.innerWidth
    state.vh = window.innerHeight
    state.calm = state.vw < 760
    state.tiltMax = state.calm ? 24 : 46
    state.pullMax = state.calm ? 90 : 260
    state.P = Math.max(state.calm ? 700 : 900, state.vh * (state.calm ? 1.1 : 1.3))
    const W = state.calm ? Math.round(state.vw * 0.9) : Math.round(Math.min(1200, state.vw * 0.84))
    root.style.setProperty('--fly-w', W + 'px')
    stage.style.perspective = state.P + 'px'
    state.W = W
    state.H = sheet.offsetHeight
    glow.style.height = state.H + 'px'
    spacer.style.height = state.H + 'px'
    state.sections = [...sheet.querySelectorAll('[data-fly-section]')].map((node, i) => ({
      node,
      i,
      top: node.offsetTop,
      height: node.offsetHeight,
      title: node.dataset.title || '',
      kicker: node.dataset.kicker || '',
      dek: node.dataset.dek || '',
      object: node.dataset.object || '',
      accent: node.dataset.accent || '#C1272D',
      side: i % 2 === 0 ? 'right' : 'left',
    }))
  }

  function buildBed() {
    const { W, H, sections, calm } = state
    bed.innerHTML = ''
    typeLayer.innerHTML = ''
    // Rulers on both edges
    for (const side of ['left', 'right']) {
      const r = el('div', `fly-ruler fly-ruler-${side}`, bed)
      r.style.height = H + 'px'
      r.style.left = (side === 'left' ? -64 : W + 16) + 'px'
      for (let y = 500; y < H; y += 500) {
        const lab = el('span', 'fly-ruler-num', r, String(y))
        lab.style.top = y + 'px'
      }
    }
    // Registration marks + CMYK proof strips along the margins
    for (let y = 0; y < H; y += 1600) {
      for (const x of [-120, W + 120]) {
        const m = el('div', 'fly-reg', bed)
        m.style.left = x + 'px'
        m.style.top = y + 60 + 'px'
      }
      const strip = el('div', 'fly-cmyk', bed, '<i></i><i></i><i></i><i></i><i></i><i></i>')
      strip.style.left = (y / 1600) % 2 ? W + 60 + 'px' : -96 + 'px'
      strip.style.top = y + 400 + 'px'
    }
    // Section labels, page markers, callouts, floating type
    sections.forEach((sec) => {
      const left = sec.side === 'left'
      const labelW = calm ? 0 : Math.min(320, W * 0.32)
      if (!calm) {
        const lx = left ? -labelW - 150 : W + 150
        const ly = sec.top + 110
        const lab = el('div', 'fly-label', bed)
        lab.style.cssText = `left:${lx}px;top:${ly}px;width:${labelW}px;--c:${sec.accent};text-align:${left ? 'right' : 'left'}`
        lab.innerHTML = `<span class="fly-label-k">${sec.kicker}</span><span class="fly-label-t">${sec.title}</span><span class="fly-label-d">${sec.dek}</span>`
        const pg = el('div', 'fly-page', bed, sec.kicker.split('·')[0].trim())
        pg.style.cssText = `left:${left ? -labelW - 150 : W + 150}px;top:${sec.top - 10}px;width:${labelW}px;text-align:${left ? 'right' : 'left'};--c:${sec.accent}`
        // Callout: from label edge to the sheet edge at the section flag
        const x1 = left ? lx + labelW + 12 : lx - 12
        const y1 = ly + 34
        const x2 = left ? 0 : W
        const y2 = sec.top + 24
        const minX = Math.min(x1, x2) - 10
        const minY = Math.min(y1, y2) - 10
        const w = Math.abs(x2 - x1) + 20
        const h = Math.abs(y2 - y1) + 20
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        svg.setAttribute('class', 'fly-callout')
        svg.setAttribute('width', w)
        svg.setAttribute('height', h)
        svg.style.cssText = `left:${minX}px;top:${minY}px;--c:${sec.accent}`
        const ax = x1 - minX, ay = y1 - minY, bx = x2 - minX, by = y2 - minY
        const mx = (ax + bx) / 2
        svg.innerHTML = `<path d="M${ax},${ay} C${mx},${ay} ${mx},${by} ${bx},${by}"/><circle cx="${ax}" cy="${ay}" r="4"/><circle cx="${bx}" cy="${by}" r="6" class="fly-callout-end"/>`
        bed.appendChild(svg)
      }
      if (sec.title && sec.i > 0) {
        const t = el('div', 'fly-title', typeLayer)
        const x = left ? W * 0.05 : W * 0.95
        t.style.cssText = `left:${x}px;top:${sec.top - 6}px;--c:${sec.accent};--ax:${left ? '0%' : '-100%'}`
        const layers = calm ? 4 : 9
        let inner = ''
        for (let k = layers; k >= 0; k--) {
          inner += `<span class="fly-title-l${k === 0 ? ' fly-title-face' : ''}" style="--k:${k}">${sec.title}</span>`
        }
        t.innerHTML = `<div class="fly-title-shadow">${sec.title}</div><div class="fly-title-3d">${inner}</div>`
      }
    })
  }

  /* ── Three.js world ──────────────────────────────────────── */
  let renderer, scene, camera, outer, mid, inner, gridMinor, gridMajor, props = []
  const bg = new THREE.Color(INK)
  const tint = new THREE.Color(SEPIA)

  function buildWorld() {
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ canvas: worldCanvas, antialias: window.devicePixelRatio < 2, alpha: false, powerPreference: 'high-performance' })
      scene = new THREE.Scene()
      camera = new THREE.PerspectiveCamera(50, 1, 10, 30000)
      outer = new THREE.Group()
      mid = new THREE.Group()
      inner = new THREE.Group()
      outer.add(mid)
      mid.add(inner)
      scene.add(outer)
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, state.calm ? 1.5 : 1.75))
    renderer.setSize(state.vw, state.vh, false)
    camera.fov = (2 * Math.atan(state.vh / 2 / state.P) * 180) / Math.PI
    camera.aspect = state.vw / state.vh
    camera.position.set(0, 0, state.P)
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    scene.background = bg
    scene.fog = new THREE.Fog(bg, state.P * 1.05, state.P * 2.9)

    // clear old
    while (inner.children.length) {
      const c = inner.children.pop()
      c.traverse?.((o) => o.geometry?.dispose())
    }
    props = []
    const { W, H, calm } = state
    const step = calm ? 80 : 100
    const x0 = -W * (calm ? 0.6 : 2.2)
    const x1 = W * (calm ? 1.6 : 3.2)
    const y0 = -2400
    const y1 = H + 2400
    const minor = []
    const major = []
    for (let x = Math.ceil(x0 / step) * step; x <= x1; x += step) {
      const arr = Math.round(x / step) % 5 === 0 ? major : minor
      arr.push(x, -y0, 0, x, -y1, 0)
    }
    for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) {
      const arr = Math.round(y / step) % 5 === 0 ? major : minor
      arr.push(x0, -y, 0, x1, -y, 0)
    }
    const mk = (arr, opacity) => {
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3))
      const m = new THREE.LineBasicMaterial({ color: tint.clone(), transparent: true, opacity, fog: true })
      const l = new THREE.LineSegments(geo, m)
      inner.add(l)
      return l
    }
    gridMinor = mk(minor, 0.16)
    gridMajor = mk(major, 0.34)

    // Props beside each section
    const propMat = new THREE.LineBasicMaterial({ color: new THREE.Color(CREAM), transparent: true, opacity: 0.6, fog: true })
    state.sections.forEach((sec, i) => {
      if (!sec.object || (calm && i % 2)) return
      const accentMat = propMat.clone()
      accentMat.color = new THREE.Color(sec.accent).lerp(new THREE.Color(CREAM), 0.45)
      const prop = buildProp(THREE, sec.object, accentMat)
      const left = sec.side !== 'left' // prop on the opposite side of the label
      const x = calm ? (left ? -W * 0.28 : W * 1.28) : left ? -W * 0.55 : W * 1.55
      const y = sec.top + 260
      const z = calm ? 120 : 210
      const s = calm ? 0.45 : 1
      prop.scale.setScalar(s)
      prop.position.set(x, -y, z)
      prop.userData = { z, phase: i * 1.7, spin: 0.18 + (i % 3) * 0.07 }
      inner.add(prop)
      props.push(prop)
    })
  }

  /* ── Frame ───────────────────────────────────────────────── */
  function geometry() {
    const { s, vh, W, H } = state
    const intro = vh * 0.9
    const outro = vh * 0.9
    const maxS = Math.max(1, H - vh)
    let f = state.enabled3d && !state.still ? ease(clamp(s / intro, 0, 1)) * ease(clamp((maxS - s) / outro, 0, 1)) : 0
    state.tiltF = f
    state.tilt = state.tiltMax * f
    const pull = state.pullMax * f
    const R = vh / 2
    return { tilt: state.tilt, pull, R, W }
  }

  function applyCss(g) {
    const { s } = state
    plate.style.transform = `translate3d(${-g.W / 2}px,0,${-g.pull}px) rotateX(${g.tilt}deg) translate3d(0,${-(s + g.R)}px,0)`
    // Scope the per-frame vars to small layers so the big sheet never restyles
    const tilt = g.tilt.toFixed(2) + 'deg'
    const tf = state.tiltF.toFixed(3)
    if (tilt !== state.lastTilt) {
      typeLayer.style.setProperty('--tilt', tilt)
      state.lastTilt = tilt
    }
    if (tf !== state.lastTf) {
      for (const n of [bed, typeLayer, glow]) n.style.setProperty('--tf', tf)
      state.lastTf = tf
    }
  }

  function applyThree(g, t) {
    if (!renderer) return
    outer.position.set(-g.W / 2, 0, -g.pull)
    mid.rotation.x = (-g.tilt * Math.PI) / 180
    inner.position.y = state.s + g.R
    for (const p of props) {
      const u = p.userData
      if (!state.still) {
        p.rotation.y = t * u.spin + u.phase
        p.rotation.x = Math.sin(t * 0.3 + u.phase) * 0.25
        p.position.z = u.z + Math.sin(t * 0.8 + u.phase) * 14
      }
    }
    renderer.render(scene, camera)
  }

  function updateSection() {
    const y = state.s + state.vh * 0.5
    let idx = 0
    for (const sec of state.sections) if (sec.top <= y) idx = sec.i
    if (idx !== state.active && state.sections[idx]) {
      state.active = idx
      const sec = state.sections[idx]
      hudSection.textContent = sec.title || 'Front page'
      root.style.setProperty('--chapter', sec.accent)
      const [r, gg, b] = hexToRgb(sec.accent.startsWith('#') ? sec.accent : '#8a7c6e')
      root.style.setProperty('--chapter-rgb', `${r},${gg},${b}`)
      chapterTarget.set(sec.accent.startsWith('#') ? sec.accent : SEPIA)
    }
  }
  const chapterTarget = new THREE.Color(SEPIA)
  const bgTarget = new THREE.Color()

  function frame(now) {
    state.raf = requestAnimationFrame(frame)
    const dt = Math.min(0.1, (now - state.last) / 1000)
    state.last = now
    state.fps = lerp(state.fps, 1 / Math.max(dt, 1e-3), 0.05)
    state.target = window.scrollY
    const k = state.still ? 1 : 1 - Math.pow(0.0009, dt)
    state.s = lerp(state.s, state.target, k)
    if (Math.abs(state.s - state.target) < 0.05) state.s = state.target
    const g = geometry()
    applyCss(g)
    updateSection()
    // chapter colour drift
    tint.lerp(chapterTarget, 0.04)
    bgTarget.set(INK).lerp(chapterTarget, 0.09)
    bg.lerp(bgTarget, 0.05)
    if (scene && scene.fog) scene.fog.color.copy(bg)
    if (gridMinor) {
      gridMinor.material.color.copy(tint)
      gridMajor.material.color.copy(tint)
    }
    applyThree(g, (now - state.t0) / 1000)
    if (state.curl) curlFrame(g)
    hudDepth.textContent = String(Math.round(state.s)).padStart(4, '0')
    progress.style.transform = `scaleX(${clamp(state.s / Math.max(1, state.H - state.vh), 0, 1)})`
  }

  /* ── Keyboard + anchors: keep focus in view ──────────────── */
  function scrollToSheetY(y, smooth = true) {
    window.scrollTo({ top: clamp(y, 0, state.H), behavior: smooth && !state.still ? 'smooth' : 'auto' })
  }
  function onFocusIn(e) {
    const t = e.target
    if (!sheet.contains(t)) return
    stage.scrollTop = 0
    stage.scrollLeft = 0
    let y = 0
    let n = t
    while (n && n !== sheet) {
      y += n.offsetTop || 0
      n = n.offsetParent
    }
    if (y < state.s + 80 || y > state.s + state.vh - 120) scrollToSheetY(y - state.vh * 0.4, false)
  }
  function onClick(e) {
    const a = e.target.closest && e.target.closest('a[href^="#"]')
    if (!a || !sheet.contains(a)) return
    const target = sheet.querySelector(a.getAttribute('href'))
    if (!target) return
    e.preventDefault()
    let y = 0
    let n = target
    while (n && n !== sheet) {
      y += n.offsetTop || 0
      n = n.offsetParent
    }
    scrollToSheetY(y - 40)
  }

  /* ── Curl (HTML-in-Canvas) ───────────────────────────────── */
  let curl = null

  function enableCurl() {
    try {
      const c = document.createElement('canvas')
      c.className = 'fly-curl'
      c.setAttribute('layoutsubtree', '')
      c.setAttribute('content', 'drawable')
      const win = document.createElement('div')
      win.className = 'fly-curl-win'
      win.setAttribute('drawable', '')
      c.appendChild(win)
      root.insertBefore(c, stage)
      const gl = c.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: true })
      if (!gl) throw new Error('No WebGL2')
      const vs = `#version 300 es
        in vec2 aUV;
        uniform float uW, uL, uTop, uPivot, uTilt, uBend, uRad, uMaxBend, uPull, uP, uVW, uVH;
        out vec2 vUV; out float vShade;
        void main(){
          float x = aUV.x * uW;
          float y = uTop + aUV.y * uL;
          float t = y - uPivot;
          float ly = t; float lz = 0.0; float sh = 0.0;
          float a = -t - uBend;
          if (a > 0.0) {
            float ab = uRad * uMaxBend;
            if (a < ab) { float ph = a / uRad; ly = -uBend - uRad * sin(ph); lz = uRad * (1.0 - cos(ph)); sh = ph / max(uMaxBend, 1e-3); }
            else { float rem = a - ab; ly = -uBend - uRad * sin(uMaxBend) - rem * cos(uMaxBend); lz = uRad * (1.0 - cos(uMaxBend)) + rem * sin(uMaxBend); sh = 1.0; }
          }
          float c = cos(uTilt), s = sin(uTilt);
          float wy = ly * c - lz * s;
          float wz = ly * s + lz * c - uPull;
          float wx = x - uW * 0.5;
          gl_Position = vec4(wx * uP / (uVW * 0.5), -wy * uP / (uVH * 0.5), 0.0, uP - wz);
          vUV = aUV; vShade = sh;
        }`
      const fs = `#version 300 es
        precision highp float;
        in vec2 vUV; in float vShade;
        uniform sampler2D uTex;
        out vec4 o;
        void main(){
          vec4 c = texture(uTex, vUV);
          float crease = sin(clamp(vShade, 0.0, 1.0) * 3.14159);
          c.rgb *= 1.0 - 0.18 * crease;
          o = c;
        }`
      const sh = (type, src) => {
        const s = gl.createShader(type)
        gl.shaderSource(s, src)
        gl.compileShader(s)
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
        return s
      }
      const prog = gl.createProgram()
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs))
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs))
      gl.linkProgram(prog)
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog))
      // Strip mesh: 2 columns x N rows
      const N = 160
      const uv = []
      for (let i = 0; i <= N; i++) uv.push(0, i / N, 1, i / N)
      const buf = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uv), gl.STATIC_DRAW)
      const loc = gl.getAttribLocation(prog, 'aUV')
      const vao = gl.createVertexArray()
      gl.bindVertexArray(vao)
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
      const tex = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      const U = {}
      for (const n of ['uW', 'uL', 'uTop', 'uPivot', 'uTilt', 'uBend', 'uRad', 'uMaxBend', 'uPull', 'uP', 'uVW', 'uVH', 'uTex'])
        U[n] = gl.getUniformLocation(prog, n)

      // Move the live sheet into the canvas (stays in the a11y tree)
      const home = { parent: sheet.parentNode, next: sheet.nextSibling }
      win.appendChild(sheet)
      curl = { c, win, gl, prog, vao, tex, U, home, N, alloc: [0, 0], g: null, painted: false }
      const onPaint = () => {
        curl.painted = true
        curlDraw(true)
      }
      c.addEventListener('paint', onPaint)
      curl.onPaint = onPaint
      state.curl = true
      root.classList.add('fly-curling')
      btnCurl.setAttribute('aria-pressed', 'true')
      note('Lab mode: the paper is drawn live by Chrome and bent in WebGL. Links are not clickable in this mode yet.')
    } catch (err) {
      console.warn('[flyover] curl unavailable', err)
      disableCurl()
      note('Curl could not start in this browser, so the flat 3D sheet stays on.')
    }
  }

  function disableCurl() {
    if (curl) {
      try {
        curl.c.removeEventListener('paint', curl.onPaint)
        sheet.style.transform = ''
        curl.home.parent.insertBefore(sheet, curl.home.next)
        curl.c.remove()
      } catch (e) {
        console.warn(e)
      }
    }
    curl = null
    state.curl = false
    root.classList.remove('fly-curling')
    btnCurl.setAttribute('aria-pressed', 'false')
  }

  function curlFrame(g) {
    if (!curl) return
    const dpr = Math.min(window.devicePixelRatio, 2)
    const { vw, vh, W, s } = state
    if (curl.c.width !== Math.round(vw * dpr)) {
      curl.c.width = Math.round(vw * dpr)
      curl.c.height = Math.round(vh * dpr)
    }
    const back = Math.min(2600, vh * 2.2)
    const front = vh * 0.75
    const L = Math.round(back + front)
    const top = s + g.R - back
    curl.win.style.width = W + 'px'
    curl.win.style.height = L + 'px'
    sheet.style.transform = `translateY(${-top}px)`
    curl.g = { ...g, L, top }
    if (curl.c.requestPaint) curl.c.requestPaint()
    if (!curl.painted) curlDraw(true) // older builds without a paint event
  }

  function curlDraw(upload) {
    if (!curl || !curl.g) return
    const { gl, prog, vao, tex, U, win, c } = curl
    const g = curl.g
    try {
      gl.bindTexture(gl.TEXTURE_2D, tex)
      if (upload) {
        if (hicApi === 'v2') {
          const img = c.captureElementImage ? c.captureElementImage(win) : null
          const w = Math.ceil(img ? img.width : win.offsetWidth * window.devicePixelRatio)
          const h = Math.ceil(img ? img.height : win.offsetHeight * window.devicePixelRatio)
          if (curl.alloc[0] !== w || curl.alloc[1] !== h) {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
            curl.alloc = [w, h]
          }
          gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, win)
        } else {
          gl.texElementImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, win)
        }
      }
      gl.viewport(0, 0, c.width, c.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.useProgram(prog)
      gl.bindVertexArray(vao)
      const tilt = (g.tilt * Math.PI) / 180
      gl.uniform1f(U.uW, g.W)
      gl.uniform1f(U.uL, g.L)
      gl.uniform1f(U.uTop, g.top)
      gl.uniform1f(U.uPivot, state.s + g.R)
      gl.uniform1f(U.uTilt, tilt)
      gl.uniform1f(U.uBend, state.vh * 0.55)
      gl.uniform1f(U.uRad, state.vh * 0.7)
      gl.uniform1f(U.uMaxBend, tilt)
      gl.uniform1f(U.uPull, g.pull)
      gl.uniform1f(U.uP, state.P)
      gl.uniform1f(U.uVW, state.vw)
      gl.uniform1f(U.uVH, state.vh)
      gl.uniform1i(U.uTex, 0)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, (curl.N + 1) * 2)
    } catch (err) {
      console.warn('[flyover] curl draw failed', err)
      disableCurl()
      note('Curl stopped: this Chrome build has a different version of the API. Back to the flat 3D sheet.')
    }
  }

  /* ── Wiring ──────────────────────────────────────────────── */
  function rebuild() {
    measure()
    buildBed()
    try {
      buildWorld()
    } catch (err) {
      console.warn('[flyover] WebGL world unavailable', err)
      root.classList.add('fly-noworld')
    }
    updateSection()
  }

  btn3d.addEventListener('click', () => {
    state.enabled3d = !state.enabled3d
    btn3d.setAttribute('aria-pressed', String(state.enabled3d))
    btn3d.textContent = state.enabled3d ? '3D on' : '3D off'
    if (!state.enabled3d && state.curl) disableCurl()
  })
  btnCurl.addEventListener('click', () => {
    if (state.curl) {
      disableCurl()
      note('')
    } else {
      if (!state.enabled3d) btn3d.click()
      enableCurl()
    }
  })

  let resizeT
  const onResize = () => {
    clearTimeout(resizeT)
    resizeT = setTimeout(rebuild, 120)
  }
  const ro = new ResizeObserver(onResize)
  ro.observe(sheet)
  window.addEventListener('resize', onResize)
  root.addEventListener('focusin', onFocusIn)
  root.addEventListener('click', onClick)
  const onReduced = () => {
    state.still = reduced.matches
  }
  reduced.addEventListener?.('change', onReduced)

  rebuild()
  state.raf = requestAnimationFrame(frame)

  return {
    destroy() {
      cancelAnimationFrame(state.raf)
      disableCurl()
      ro.disconnect()
      window.removeEventListener('resize', onResize)
      root.removeEventListener('focusin', onFocusIn)
      root.removeEventListener('click', onClick)
      reduced.removeEventListener?.('change', onReduced)
      hud.remove()
      glow.remove()
      progress.remove()
      bed.innerHTML = ''
      typeLayer.innerHTML = ''
      plate.style.transform = ''
      renderer?.dispose()
      root.classList.remove('fly-ready')
    },
    get fps() {
      return state.fps
    },
  }
}
