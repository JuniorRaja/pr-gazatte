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
 *     Section titles and side labels rise off the page into the air as each
 *     section arrives, and white wires run from the labels down into the page.
 *  2. Chrome lab ("Curl"): the sheet is drawn live into WebGL through the
 *     experimental HTML-in-Canvas API and bent up into a wall at the far end.
 *     Feature-detected; falls back to layer 1 on any error.
 */

const INK = '#0E0E0C'
const CREAM = '#F4EFE6'
const SEPIA = '#8a7c6e'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const smooth = (t) => {
  t = clamp(t, 0, 1)
  return t * t * (3 - 2 * t)
}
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

/** Offset of an element inside the sheet, via the offsetParent chain (ignores 3D transforms). */
function offsetIn(node, sheet) {
  let x = 0
  let y = 0
  let n = node
  while (n && n !== sheet) {
    x += n.offsetLeft || 0
    y += n.offsetTop || 0
    n = n.offsetParent
  }
  return { x, y, w: node.offsetWidth, h: node.offsetHeight }
}

/** Detects the experimental HTML-in-Canvas API (old and new shapes). */
export function htmlInCanvasSupport() {
  if (typeof window === 'undefined' || !window.WebGL2RenderingContext) return null
  const p = window.WebGL2RenderingContext.prototype
  if ('texElementSubImage2D' in p) return 'v2'
  if ('texElementImage2D' in p) return 'v1'
  return null
}

/* ── Wireframe props ─────────────────────────────────────────── */

// Each desk gets a main prop and a smaller companion on the other side.
const COMPANION = {
  press: 'bundle',
  quill: 'inkpot',
  rack: 'tower',
  briefcase: 'clock',
  flask: 'molecule',
  camera: 'reel',
  books: 'lamp',
  globe: 'plane',
  cup: 'record',
  envelope: 'postbox',
}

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
  const lathe = (pts, seg = 14) => wire(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg))
  const segs = (arr) => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3))
    return new THREE.LineSegments(geo, mat)
  }
  switch (kind) {
    case 'press': {
      add(wire(new THREE.CylinderGeometry(55, 55, 360, 18, 1, true)), 0, 60, 0, 0, 0, Math.PI / 2)
      add(wire(new THREE.CylinderGeometry(55, 55, 360, 18, 1, true)), 0, -60, 0, 0, 0, Math.PI / 2)
      add(edges(new THREE.BoxGeometry(20, 260, 140)), -190, 0, 0)
      add(edges(new THREE.BoxGeometry(20, 260, 140)), 190, 0, 0)
      add(edges(new THREE.BoxGeometry(300, 4, 220)), 0, -150, 40, -0.25, 0, 0)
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
      add(lathe([[0, -140], [95, -130], [105, -110], [90, -40], [40, 30], [32, 120], [42, 140]]))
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
      add(lathe([[0, -80], [70, -80], [82, 70], [86, 80]], 16))
      add(wire(new THREE.TorusGeometry(34, 9, 6, 14, Math.PI * 1.2)), 86, 0, 0, 0, 0, -Math.PI * 0.6)
      add(wire(new THREE.CylinderGeometry(130, 130, 6, 20, 1)), 0, -86, 0)
      break
    }
    case 'envelope': {
      add(edges(new THREE.BoxGeometry(280, 180, 8)))
      g.add(segs([-140, 90, 4, 0, 0, 4, 0, 0, 4, 140, 90, 4, -140, -90, 4, -40, 10, 4, 140, -90, 4, 40, 10, 4]))
      break
    }
    case 'bundle': {
      // A tied bundle of newspapers
      for (let i = 0; i < 6; i++) add(edges(new THREE.BoxGeometry(240, 14, 170)), (i % 2) * 6, -40 + i * 16, 0, 0, (i % 3) * 0.04, 0)
      add(edges(new THREE.BoxGeometry(250, 100, 6)), 0, 0, 0, 0, 0, 0)
      add(edges(new THREE.BoxGeometry(6, 100, 180)), 0, 0, 0)
      break
    }
    case 'inkpot': {
      add(lathe([[0, -60], [80, -60], [86, -20], [60, 30], [30, 40], [30, 70], [38, 74]], 12))
      break
    }
    case 'tower': {
      add(wire(new THREE.ConeGeometry(90, 420, 4, 6, true)))
      add(wire(new THREE.SphereGeometry(16, 6, 4)), 0, 230, 0)
      add(wire(new THREE.TorusGeometry(60, 2, 3, 24)), 0, 230, 0, Math.PI / 2, 0, 0)
      add(wire(new THREE.TorusGeometry(100, 2, 3, 28)), 0, 230, 0, Math.PI / 2, 0, 0)
      break
    }
    case 'clock': {
      add(wire(new THREE.TorusGeometry(120, 6, 4, 36)))
      const arr = []
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2
        arr.push(Math.cos(a) * 96, Math.sin(a) * 96, 0, Math.cos(a) * 110, Math.sin(a) * 110, 0)
      }
      arr.push(0, 0, 0, 0, 80, 0, 0, 0, 0, 56, -20, 0)
      g.add(segs(arr))
      break
    }
    case 'molecule': {
      const nodes = [[0, 0, 0], [110, 60, 20], [-100, 70, -30], [20, -120, 40], [-60, -60, 90], [90, -50, -80]]
      const arr = []
      for (const [x, y, z] of nodes) add(wire(new THREE.SphereGeometry(24, 8, 6)), x, y, z)
      for (let i = 1; i < nodes.length; i++) arr.push(...nodes[0], ...nodes[i])
      g.add(segs(arr))
      break
    }
    case 'reel': {
      add(wire(new THREE.CylinderGeometry(120, 120, 24, 24, 1, true)), 0, 0, 0, Math.PI / 2, 0, 0)
      add(wire(new THREE.CylinderGeometry(30, 30, 26, 10, 1)), 0, 0, 0, Math.PI / 2, 0, 0)
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2
        add(wire(new THREE.CircleGeometry(26, 10)), Math.cos(a) * 72, Math.sin(a) * 72, 12)
      }
      add(edges(new THREE.BoxGeometry(260, 60, 2)), 160, -100, 0, 0, 0, -0.5)
      break
    }
    case 'lamp': {
      add(wire(new THREE.ConeGeometry(80, 90, 14, 1, true)), 0, 150, 0)
      g.add(segs([0, 105, 0, 60, 0, 0, 60, 0, 0, -10, -110, 0]))
      add(wire(new THREE.CylinderGeometry(80, 90, 14, 16, 1)), -10, -118, 0)
      break
    }
    case 'plane': {
      // Paper plane
      g.add(segs([0, 0, 160, -120, 0, -120, 0, 0, 160, 120, 0, -120, -120, 0, -120, 0, 0, -60, 120, 0, -120, 0, 0, -60, 0, 0, 160, 0, -50, -80, 0, -50, -80, 0, 0, -60]))
      break
    }
    case 'record': {
      add(wire(new THREE.RingGeometry(20, 150, 30, 4)))
      add(wire(new THREE.CircleGeometry(46, 16)), 0, 0, 1)
      g.add(segs([150, 120, 0, 60, -40, 0, 150, 120, 0, 190, 140, 0]))
      break
    }
    case 'postbox': {
      add(wire(new THREE.CylinderGeometry(70, 70, 220, 14, 2)))
      add(wire(new THREE.SphereGeometry(70, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2)), 0, 110, 0)
      add(edges(new THREE.BoxGeometry(80, 12, 4)), 0, 50, 72)
      break
    }
    default: {
      add(wire(new THREE.TorusKnotGeometry(80, 18, 64, 6)))
    }
  }
  return g
}

/** A long wireframe skyline: the City Desk along one side of the bed. */
function buildSkyline(THREE, mat, y0, y1, x, calm) {
  const arr = []
  let rnd = 7
  const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647)
  const box = (cx, cy, w, d, h) => {
    const [x0, x1, y0b, y1b] = [cx - w / 2, cx + w / 2, cy - d / 2, cy + d / 2]
    const corners = [
      [x0, y0b], [x1, y0b], [x1, y1b], [x0, y1b],
    ]
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = corners[i]
      const [bx, by] = corners[(i + 1) % 4]
      arr.push(ax, -ay, 0, bx, -by, 0, ax, -ay, h, bx, -by, h, ax, -ay, 0, ax, -ay, h)
    }
    // window floors
    for (let z = 60; z < h - 20; z += calm ? 120 : 60) arr.push(x0, -y0b, z, x1, -y0b, z)
  }
  const step = calm ? 260 : 170
  for (let y = y0; y < y1; y += step + rand() * 80) {
    const w = 80 + rand() * 120
    const d = 80 + rand() * 90
    const h = 120 + rand() * (calm ? 260 : 520)
    box(x + rand() * 160, y, w, d, h)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3))
  return new THREE.LineSegments(geo, mat)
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
    vel: 0,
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
    pulse: 0,
    sections: [],
    raf: 0,
    t0: performance.now(),
    last: performance.now(),
    fps: 60,
    lastTilt: '',
    lastTf: '',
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

  /* ── Measure sections ────────────────────────────────────── */
  function measure() {
    state.vw = window.innerWidth
    state.vh = window.innerHeight
    state.calm = state.vw < 760
    state.tiltMax = state.calm ? 26 : 46
    state.pullMax = state.calm ? 110 : 260
    state.P = Math.max(state.calm ? 700 : 900, state.vh * (state.calm ? 1.1 : 1.3))
    const W = state.calm ? Math.round(state.vw * 0.86) : Math.round(Math.min(1200, state.vw * 0.8))
    root.style.setProperty('--fly-w', W + 'px')
    stage.style.perspective = state.P + 'px'
    state.W = W
    state.H = sheet.offsetHeight
    glow.style.height = state.H + 'px'
    spacer.style.height = state.H + 'px'
    state.sections = [...sheet.querySelectorAll('[data-fly-section]')].map((node, i) => {
      const sec = {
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
        lift: -1,
        targets: [],
      }
      // Wire targets: headings, quotes and pictures inside the section
      const cands = [...node.querySelectorAll('h1, h2, h3, blockquote, img, [class*="drop-cap"]')]
        .map((n) => offsetIn(n, sheet))
        .filter((r) => r.w > 20 && r.y < sec.top + Math.min(sec.height, 1500))
      cands.sort((a, b) => a.y - b.y)
      const max = state.calm ? 3 : 7
      const pick = []
      const stepPick = Math.max(1, Math.floor(cands.length / max))
      for (let k = 0; k < cands.length && pick.length < max; k += stepPick) pick.push(cands[k])
      if (!pick.length) pick.push({ x: W * 0.3, y: sec.top + 40, w: W * 0.4, h: 20 })
      sec.targets = pick.map((r) => ({
        x: sec.side === 'left' ? r.x + Math.min(24, r.w * 0.1) : r.x + r.w - Math.min(24, r.w * 0.1),
        y: r.y + Math.min(18, r.h / 2),
      }))
      return sec
    })
  }

  /* ── Bed (flat on the plate) and the air layer ───────────── */
  const LABEL_Z = 230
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
    sections.forEach((sec) => {
      const left = sec.side === 'left'
      // Page number printed on the bed
      if (!calm) {
        const pg = el('div', 'fly-page', bed, sec.kicker.split('·')[0].trim())
        pg.style.cssText = `left:${left ? -420 : W + 110}px;top:${sec.top - 10}px;width:310px;text-align:${left ? 'right' : 'left'};--c:${sec.accent}`
      }
      // Floating label in the air beside the section; wires start at its inner edge
      const labelW = calm ? 0 : Math.min(320, W * 0.3)
      if (calm) {
        sec.anchor = { x: left ? -16 : W + 16, y: sec.top + 60 }
      } else {
        const lx = left ? -labelW - 170 : W + 170
        const ly = sec.top + 150
        const lab = el('div', 'fly-label', typeLayer)
        lab.style.cssText = `left:${lx}px;top:${ly}px;width:${labelW}px;--c:${sec.accent};--ox:${left ? '100%' : '0%'};text-align:${left ? 'right' : 'left'}`
        lab.innerHTML = `<span class="fly-label-k">${sec.kicker}</span><span class="fly-label-t">${sec.title}</span><span class="fly-label-d">${sec.dek}</span>`
        sec.labelEl = lab
        sec.anchor = { x: left ? lx + labelW + 14 : lx - 14, y: ly }
      }
      // Movable type: the section title, lying on the page until the section arrives
      if (sec.title && sec.i > 0) {
        const t = el('div', 'fly-title', typeLayer)
        const x = left ? W * 0.05 : W * 0.95
        t.style.cssText = `left:${x}px;top:${sec.top - 6}px;--c:${sec.accent};--ax:${left ? '0%' : '-100%'};--lift:0`
        const layers = calm ? 4 : 10
        let inner = ''
        for (let k = layers; k >= 0; k--) {
          inner += `<span class="fly-title-l${k === 0 ? ' fly-title-face' : ''}" style="--k:${k}">${sec.title}</span>`
        }
        t.innerHTML = `<div class="fly-title-shadow">${sec.title}</div><div class="fly-title-3d">${inner}</div>`
        sec.titleEl = t
      }
    })
  }

  /* ── Three.js world ──────────────────────────────────────── */
  // Wires cross the opaque sheet, so they draw on a clear canvas above the stage
  const wireCanvas = el('canvas', 'fly-wires')
  wireCanvas.setAttribute('aria-hidden', 'true')
  root.insertBefore(wireCanvas, stage.nextSibling)
  let wireRenderer = null
  let renderer, scene, camera, rollG, outer, mid, inner, gridMinor, gridMajor
  let props = []
  let wires = []
  let dust = null
  let pages = []
  const bg = new THREE.Color(INK)
  const tint = new THREE.Color(SEPIA)
  const WIRE_PTS = 44

  function disposeTree(o) {
    o.traverse?.((c) => {
      c.geometry?.dispose()
    })
  }

  function buildWorld() {
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ canvas: worldCanvas, antialias: window.devicePixelRatio < 2, alpha: false, powerPreference: 'high-performance' })
      scene = new THREE.Scene()
      camera = new THREE.PerspectiveCamera(50, 1, 10, 30000)
      rollG = new THREE.Group()
      outer = new THREE.Group()
      mid = new THREE.Group()
      inner = new THREE.Group()
      rollG.add(outer)
      outer.add(mid)
      mid.add(inner)
      scene.add(rollG)
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, state.calm ? 1.5 : 1.75))
    renderer.setSize(state.vw, state.vh, false)
    if (!wireRenderer) {
      try {
        wireRenderer = new THREE.WebGLRenderer({ canvas: wireCanvas, antialias: true, alpha: true, premultipliedAlpha: true })
        wireRenderer.setClearColor(0x000000, 0)
      } catch (err) {
        console.warn('[flyover] wire layer unavailable', err)
      }
    }
    wireRenderer?.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    wireRenderer?.setSize(state.vw, state.vh, false)
    camera.fov = (2 * Math.atan(state.vh / 2 / state.P) * 180) / Math.PI
    camera.aspect = state.vw / state.vh
    camera.position.set(0, 0, state.P)
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    scene.background = bg
    scene.fog = new THREE.Fog(bg.clone(), state.P * 1.05, state.P * 3.0)

    while (inner.children.length) disposeTree(inner.children.pop())
    props = []
    wires = []
    pages = []
    const { W, H, calm } = state

    // Grid bed
    const step = calm ? 80 : 100
    const x0 = -W * (calm ? 0.8 : 2.4)
    const x1 = W * (calm ? 1.8 : 3.4)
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
      l.userData.base = opacity
      inner.add(l)
      return l
    }
    gridMinor = mk(minor, 0.15)
    gridMajor = mk(major, 0.32)

    const creamMat = (op = 0.55) => new THREE.LineBasicMaterial({ color: new THREE.Color(CREAM), transparent: true, opacity: op, fog: true })

    // City desk skyline on the right, newspaper bundles on the left
    inner.add(buildSkyline(THREE, creamMat(0.28), -1200, H + 1200, calm ? W * 1.15 : W * 2.15, calm))
    if (!calm) inner.add(buildSkyline(THREE, creamMat(0.16), -1200, H + 1200, -W * 1.55, calm))

    // Props: a main prop and a companion for every section, on both sides
    state.sections.forEach((sec, i) => {
      if (!sec.object) return
      const accent = new THREE.Color(sec.accent).lerp(new THREE.Color(CREAM), 0.5)
      const left = sec.side !== 'left'
      const place = (kind, x, y, z, s, op) => {
        const m = creamMat(op)
        m.color = accent.clone()
        const p = buildProp(THREE, kind, m)
        p.scale.setScalar(s)
        p.position.set(x, -y, z)
        p.userData = { z, phase: i * 1.7 + x * 0.001, spin: 0.16 + ((i + (x > 0 ? 1 : 0)) % 3) * 0.07 }
        inner.add(p)
        props.push(p)
      }
      if (calm) {
        place(sec.object, left ? -W * 0.3 : W * 1.3, sec.top + 260, 130, 0.42, 0.6)
        place(COMPANION[sec.object] || 'plane', left ? W * 1.32 : -W * 0.32, sec.top + 700, 160, 0.36, 0.45)
      } else {
        place(sec.object, left ? -W * 0.58 : W * 1.58, sec.top + 280, 220, 1, 0.65)
        place(COMPANION[sec.object] || 'plane', left ? W * 1.62 : -W * 0.62, sec.top + 820, 300, 0.8, 0.5)
      }
    })

    // Wires: white spider-web lines from each label in the air down into its section
    const wireMat = new THREE.LineBasicMaterial({ color: new THREE.Color(CREAM), transparent: true, opacity: 0.78, fog: true })
    const dotMat = new THREE.PointsMaterial({ color: new THREE.Color(CREAM), size: calm ? 5 : 7, sizeAttenuation: false, transparent: true, opacity: 0.9, fog: true })
    state.sections.forEach((sec) => {
      if (!sec.anchor) return
      const group = new THREE.Group()
      const lines = sec.targets.map(() => {
        const geo = new THREE.BufferGeometry()
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(WIRE_PTS * 3), 3))
        geo.setDrawRange(0, 0)
        const ln = new THREE.Line(geo, wireMat)
        ln.frustumCulled = false
        ln.layers.set(1)
        group.add(ln)
        return ln
      })
      const dotGeo = new THREE.BufferGeometry()
      dotGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((sec.targets.length + 1) * 3), 3))
      const dots = new THREE.Points(dotGeo, dotMat)
      dots.frustumCulled = false
      dots.layers.set(1)
      group.add(dots)
      group.visible = false
      inner.add(group)
      wires.push({ sec, group, lines, dots })
    })

    // Drifting newspaper pages and ink dust, recycled around the camera
    const pageMat = creamMat(0.35)
    const pageGeo = new THREE.EdgesGeometry(new THREE.PlaneGeometry(150, 200, 1, 1))
    const foldGeo = new THREE.BufferGeometry()
    foldGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 100, 0, 0, -100, 0, -60, 70, 0, 60, 70, 0, -60, 50, 0, 40, 50, 0, -60, 30, 0, 50, 30, 0], 3))
    const nPages = calm ? 6 : 14
    for (let i = 0; i < nPages; i++) {
      const g = new THREE.Group()
      g.add(new THREE.LineSegments(pageGeo, pageMat))
      g.add(new THREE.LineSegments(foldGeo, pageMat))
      g.userData = {
        x: (i % 2 ? -1 : 1) * (W * (0.75 + Math.random() * 1.1)) + (i % 2 ? 0 : W),
        y: Math.random() * 4000 - 1500,
        z: 260 + Math.random() * 520,
        sp: 0.4 + Math.random() * 0.8,
        ph: Math.random() * 10,
      }
      inner.add(g)
      pages.push(g)
    }
    const nDust = calm ? 260 : 700
    const dpos = new Float32Array(nDust * 3)
    for (let i = 0; i < nDust; i++) {
      dpos[i * 3] = -W * 1.5 + Math.random() * W * 4
      dpos[i * 3 + 1] = -(Math.random() * 3600 - 1600)
      dpos[i * 3 + 2] = 40 + Math.random() * 900
    }
    const dgeo = new THREE.BufferGeometry()
    dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3))
    dust = new THREE.Points(dgeo, new THREE.PointsMaterial({ color: new THREE.Color(CREAM), size: calm ? 1.6 : 2.2, sizeAttenuation: false, transparent: true, opacity: 0.45, fog: true }))
    dust.frustumCulled = false
    dust.userData.base = new Float32Array(dpos)
    inner.add(dust)
  }

  /* ── Frame ───────────────────────────────────────────────── */
  function geometry() {
    const { s, vh, W, H } = state
    const intro = vh * 0.9
    const outro = vh * 0.9
    const maxS = Math.max(1, H - vh)
    const on = state.enabled3d && !state.still
    const f = on ? ease(clamp(s / intro, 0, 1)) * ease(clamp((maxS - s) / outro, 0, 1)) : 0
    state.tiltF = f
    // Speed adds lean and a little roll; the camera drifts side to side as it flies
    const v = state.vel
    const lean = clamp(v * 0.0035, -5, 7)
    state.tilt = (state.tiltMax + lean) * f
    const pull = (state.pullMax + Math.min(160, Math.abs(v) * 0.08)) * f
    const roll = (Math.sin(s / 2600) * (state.calm ? 1 : 2.2) + clamp(v * 0.0007, -1.4, 1.4)) * f
    const dx = Math.sin(s / 3400 + 0.6) * W * (state.calm ? 0.04 : 0.09) * f
    const R = vh / 2
    return { tilt: state.tilt, pull, roll, dx, R, W }
  }

  function applyCss(g) {
    const { s } = state
    plate.style.transform = `rotateZ(${g.roll}deg) translate3d(${-g.W / 2 + g.dx}px,0,${-g.pull}px) rotateX(${g.tilt}deg) translate3d(0,${-(s + g.R)}px,0)`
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

  /** How far a section's title and label have risen (0 on the page, 1 in the air). */
  function liftFor(sec) {
    const d = sec.top - (state.s + state.vh * 0.5)
    const vh = state.vh
    const rise = smooth((vh * 0.95 - d) / (vh * 0.6))
    const settle = smooth((-d - sec.height - vh * 0.4) / (vh * 0.9))
    return rise * (1 - settle)
  }

  function updateLifts() {
    for (const sec of state.sections) {
      const l = state.tiltF > 0.001 ? liftFor(sec) : 0
      sec.liftNow = l
      if (Math.abs(l - sec.lift) < 0.003) continue
      sec.lift = l
      const v = l.toFixed(3)
      sec.titleEl?.style.setProperty('--lift', v)
      sec.labelEl?.style.setProperty('--lift', v)
    }
  }

  const P0 = new THREE.Vector3()
  const P1 = new THREE.Vector3()
  const P2 = new THREE.Vector3()
  const P3 = new THREE.Vector3()
  function updateWires(t) {
    const v = state.vel
    for (const w of wires) {
      const lift = (w.sec.liftNow || 0) * state.tiltF
      const visible = lift > 0.01 && Math.abs(w.sec.top - state.s) < state.vh * 4 + w.sec.height
      w.group.visible = visible
      if (!visible) continue
      const { anchor } = w.sec
      const left = w.sec.side === 'left'
      const dir = left ? 1 : -1
      const az = (state.calm ? 120 : LABEL_Z) * lift
      P0.set(anchor.x, -anchor.y, az)
      const dpos = w.dots.geometry.attributes.position.array
      dpos[0] = P0.x
      dpos[1] = P0.y
      dpos[2] = P0.z
      w.lines.forEach((ln, i) => {
        const tg = w.sec.targets[i]
        const p = clamp(lift * 1.5 - i * 0.07, 0, 1)
        const pos = ln.geometry.attributes.position.array
        // Sway grows with scroll speed, like loose wires in a draught
        const sway = Math.sin(t * 0.9 + i * 1.3) * 14 + clamp(v * 0.05, -60, 60) * Math.sin(i * 2.1 + 0.5)
        P3.set(tg.x, -tg.y, 1)
        P1.set(P0.x + dir * (90 + i * 26), P0.y - 30 * i + sway, P0.z + 40 + sway * 0.4)
        P2.set(P3.x - dir * 30, P3.y + 40 - sway * 0.6, 120 + 180 * lift + i * 14)
        for (let k = 0; k < WIRE_PTS; k++) {
          const u = k / (WIRE_PTS - 1)
          const a = (1 - u) ** 3
          const b = 3 * (1 - u) ** 2 * u
          const c = 3 * (1 - u) * u * u
          const d = u * u * u
          pos[k * 3] = a * P0.x + b * P1.x + c * P2.x + d * P3.x
          pos[k * 3 + 1] = a * P0.y + b * P1.y + c * P2.y + d * P3.y
          pos[k * 3 + 2] = a * P0.z + b * P1.z + c * P2.z + d * P3.z
        }
        ln.geometry.attributes.position.needsUpdate = true
        ln.geometry.setDrawRange(0, Math.floor(p * WIRE_PTS))
        const j = (i + 1) * 3
        // The end dot sits on the anchor until its wire lands
        const on = p > 0.98
        dpos[j] = on ? P3.x : P0.x
        dpos[j + 1] = on ? P3.y : P0.y
        dpos[j + 2] = on ? 2 : P0.z
      })
      w.dots.geometry.attributes.position.needsUpdate = true
    }
  }

  function applyThree(g, t, dt) {
    if (!renderer) return
    rollG.rotation.z = (-g.roll * Math.PI) / 180
    outer.position.set(-g.W / 2 + g.dx, 0, -g.pull)
    mid.rotation.x = (-g.tilt * Math.PI) / 180
    inner.position.y = state.s + g.R
    const still = state.still
    for (const p of props) {
      const u = p.userData
      if (!still) {
        p.rotation.y = t * u.spin + u.phase
        p.rotation.x = Math.sin(t * 0.3 + u.phase) * 0.25
        p.position.z = u.z + Math.sin(t * 0.8 + u.phase) * 16
      }
    }
    // Pages drift past and get recycled ahead of the camera
    const sy = state.s + g.R
    for (const pg of pages) {
      const u = pg.userData
      if (!still) u.y -= dt * 40 * u.sp
      if (u.y < sy - 2600) u.y += 4400
      if (u.y > sy + 1800) u.y -= 4400
      pg.position.set(u.x + Math.sin(t * 0.3 + u.ph) * 60, -u.y, u.z + Math.sin(t * 0.5 + u.ph) * 40)
      pg.rotation.set(Math.sin(t * 0.4 + u.ph) * 0.8, t * 0.2 * u.sp + u.ph, Math.cos(t * 0.3 + u.ph) * 0.5)
    }
    // Dust wraps around the camera window and streams with scroll speed
    if (dust) {
      const pos = dust.geometry.attributes.position.array
      const base = dust.userData.base
      const n = pos.length / 3
      for (let i = 0; i < n; i++) {
        let y = -base[i * 3 + 1] + (still ? 0 : t * 12 * ((i % 5) + 1) * 0.3)
        // wrap into [sy-2400, sy+1200]
        const span = 3600
        y = ((((y - (sy - 2400)) % span) + span) % span) + sy - 2400
        pos[i * 3 + 1] = -y
      }
      dust.geometry.attributes.position.needsUpdate = true
    }
    updateWires(t)
    camera.layers.set(0)
    renderer.render(scene, camera)
    if (wireRenderer) {
      const sceneBg = scene.background
      scene.background = null
      camera.layers.set(1)
      wireRenderer.render(scene, camera)
      camera.layers.set(0)
      scene.background = sceneBg
    }
  }

  const chapterTarget = new THREE.Color(SEPIA)
  const bgTarget = new THREE.Color()
  function updateSection() {
    const y = state.s + state.vh * 0.5
    let idx = 0
    for (const sec of state.sections) if (sec.top <= y) idx = sec.i
    if (idx !== state.active && state.sections[idx]) {
      if (state.active !== -1) state.pulse = 1
      state.active = idx
      const sec = state.sections[idx]
      hudSection.textContent = sec.title || 'Front page'
      root.style.setProperty('--chapter', sec.accent)
      const [r, gg, b] = hexToRgb(sec.accent.startsWith('#') ? sec.accent : SEPIA)
      root.style.setProperty('--chapter-rgb', `${r},${gg},${b}`)
      chapterTarget.set(sec.accent.startsWith('#') ? sec.accent : SEPIA)
    }
  }

  function frame(now) {
    state.raf = requestAnimationFrame(frame)
    const dt = Math.min(0.1, (now - state.last) / 1000)
    state.last = now
    state.fps = lerp(state.fps, 1 / Math.max(dt, 1e-3), 0.05)
    state.target = window.scrollY
    const k = state.still ? 1 : 1 - Math.pow(0.0009, dt)
    const prev = state.s
    state.s = lerp(state.s, state.target, k)
    if (Math.abs(state.s - state.target) < 0.05) state.s = state.target
    state.vel = lerp(state.vel, (state.s - prev) / Math.max(dt, 1e-3), 0.12)
    const g = geometry()
    applyCss(g)
    updateSection()
    updateLifts()
    // Chapter colour drift, with a brief flash on the grid at each new section
    state.pulse = Math.max(0, state.pulse - dt * 1.2)
    tint.lerp(chapterTarget, 0.04)
    bgTarget.set(INK).lerp(chapterTarget, 0.09 + state.pulse * 0.06)
    bg.lerp(bgTarget, 0.06)
    if (scene && scene.fog) scene.fog.color.copy(bg)
    if (gridMinor) {
      gridMinor.material.color.copy(tint)
      gridMajor.material.color.copy(tint)
      gridMinor.material.opacity = gridMinor.userData.base + state.pulse * 0.2
      gridMajor.material.opacity = gridMajor.userData.base + state.pulse * 0.35
    }
    applyThree(g, (now - state.t0) / 1000, dt)
    if (state.curl) curlFrame(g)
    hudDepth.textContent = String(Math.round(state.s)).padStart(4, '0')
    progress.style.transform = `scaleX(${clamp(state.s / Math.max(1, state.H - state.vh), 0, 1)})`
  }

  /* ── Keyboard + anchors: keep focus in view ──────────────── */
  function scrollToSheetY(y, smoothScroll = true) {
    window.scrollTo({ top: clamp(y, 0, state.H), behavior: smoothScroll && !state.still ? 'smooth' : 'auto' })
  }
  function onFocusIn(e) {
    const t = e.target
    if (!sheet.contains(t)) return
    stage.scrollTop = 0
    stage.scrollLeft = 0
    const { y } = offsetIn(t, sheet)
    if (y < state.s + 80 || y > state.s + state.vh - 120) scrollToSheetY(y - state.vh * 0.4, false)
  }
  function onClick(e) {
    const a = e.target.closest && e.target.closest('a[href^="#"]')
    if (!a || !sheet.contains(a)) return
    const target = sheet.querySelector(a.getAttribute('href'))
    if (!target) return
    e.preventDefault()
    scrollToSheetY(offsetIn(target, sheet).y - 40)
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
        uniform float uW, uL, uTop, uPivot, uTilt, uBend, uRad, uMaxBend, uPull, uP, uVW, uVH, uDx, uRoll;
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
          float wx0 = x - uW * 0.5 + uDx;
          float rc = cos(uRoll), rs = sin(uRoll);
          float wx = wx0 * rc - wy * rs;
          wy = wx0 * rs + wy * rc;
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
      for (const n of ['uW', 'uL', 'uTop', 'uPivot', 'uTilt', 'uBend', 'uRad', 'uMaxBend', 'uPull', 'uP', 'uVW', 'uVH', 'uDx', 'uRoll', 'uTex'])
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
      gl.uniform1f(U.uDx, g.dx)
      gl.uniform1f(U.uRoll, (g.roll * Math.PI) / 180)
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
      wireRenderer?.dispose()
      wireCanvas.remove()
      root.classList.remove('fly-ready')
    },
    get fps() {
      return state.fps
    },
  }
}
