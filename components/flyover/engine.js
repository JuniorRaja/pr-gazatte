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

// Each desk gets a hub prop (its strings come from it) and a companion on the other side,
// both picked to match what the section is about.
const COMPANION = {
  press: 'bundle', // front page: printing press + bundled papers
  quill: 'inkpot', // op-ed: the writer's desk
  chart: 'chip', // tech desk "stack report": a market chart + a chip
  terminal: 'chip', // tech desk: a terminal window + the chip it runs on
  rack: 'minipc', // lab report: the server rack + a mini PC and router (the homelab)
  briefcase: 'stairs', // career: six roles, six steps
  office: 'stairs', // career: a pixel office tower + six steps up
  coins: 'perfume', // off-duty: the collector + the nose
  tower: 'rack',
  flask: 'molecule',
  camera: 'reel',
  books: 'lamp',
  globe: 'plane',
  airliner: 'plane', // travel: the flight, with a big paper plane riding alongside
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
  // Pixel style: every block drawn as its own little cube, the way voxel sketches look
  const voxels = (cells, size) => {
    const arr = []
    const h = size / 2
    const key = new Set(cells.map(([i, j, k]) => `${i},${j},${k}`))
    for (const [i, j, k] of cells) {
      // Skip blocks buried inside: only cubes with an open face get drawn
      if ([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].every(([a, b, c]) => key.has(`${i + a},${j + b},${k + c}`))) continue
      const x = i * size
      const y = j * size
      const z = k * size
      const c = [[-h, -h, -h], [h, -h, -h], [h, h, -h], [-h, h, -h], [-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h]].map(([a, b, d]) => [x + a, y + b, z + d])
      for (const [p, q] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]) arr.push(...c[p], ...c[q])
    }
    return segs(arr)
  }
  switch (kind) {
    case 'office': {
      // Pixel office tower with a setback crown and a lower wing, like a city-desk sketch
      const cells = []
      const block = (x0, x1, y0, y1, z0, z1) => {
        for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) for (let k = z0; k <= z1; k++) cells.push([i, j, k])
      }
      block(-2, 1, -7, 1, -1, 1)
      block(-1, 1, 2, 4, -1, 0)
      block(0, 0, 5, 6, -1, -1)
      block(2, 3, -7, -3, 0, 1)
      g.add(voxels(cells, 30))
      g.add(segs([0, 195, -30, 0, 260, -30]))
      add(wire(new THREE.SphereGeometry(8, 6, 4)), 0, 262, -30)
      break
    }
    case 'terminal': {
      // A terminal window: title bar with three dots, a few lines of output and a cursor
      add(edges(new THREE.BoxGeometry(320, 220, 12)))
      g.add(segs([-160, 80, 7, 160, 80, 7]))
      for (let i = 0; i < 3; i++) add(wire(new THREE.CircleGeometry(7, 10)), -138 + i * 22, 95, 7)
      const lines = [[0.55, 1], [0.8, 0], [0.42, 0], [0.66, 1], [0.3, 0]]
      const arr = []
      lines.forEach(([len, prompt], i) => {
        const y = 52 - i * 28
        let x0 = -136
        if (prompt) {
          arr.push(x0, y + 7, 7, x0 + 10, y, 7, x0 + 10, y, 7, x0, y - 7, 7)
          x0 += 22
        }
        arr.push(x0, y, 7, x0 + 260 * len, y, 7)
      })
      arr.push(-136, -95, 7, -126, -88, 7, -126, -88, 7, -136, -81, 7)
      g.add(segs(arr))
      add(edges(new THREE.BoxGeometry(14, 22, 2)), -104, -88, 8)
      // Stand, so it reads as a screen floating on the desk
      g.add(segs([0, -110, 0, 0, -150, 0, -60, -150, 0, 60, -150, 0]))
      break
    }
    case 'minipc': {
      // A mini PC with vents and ports, and a router with two antennas on top of it
      add(edges(new THREE.BoxGeometry(170, 50, 170)), 0, -70, 0)
      const v = []
      for (let k = -3; k <= 3; k++) v.push(-50, -44, k * 18, 50, -44, k * 18)
      v.push(-60, -80, 86, -40, -80, 86, 20, -80, 86, 60, -80, 86)
      g.add(segs(v))
      add(edges(new THREE.BoxGeometry(16, 10, 2)), -20, -60, 86)
      add(wire(new THREE.CircleGeometry(6, 8)), 60, -60, 86)
      add(edges(new THREE.BoxGeometry(190, 26, 120)), 0, -32, 0)
      for (let k = -2; k <= 2; k++) add(wire(new THREE.CircleGeometry(4, 6)), k * 20, -32, 61)
      g.add(segs([-70, -19, -40, -100, 110, -40, 70, -19, -40, 100, 110, -40]))
      break
    }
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
    case 'airliner': {
      // Passenger jet: fuselage, nose and tail cones, swept wings, fin, stabilisers, two engines
      const poly = (pts) => {
        const a = []
        pts.forEach((p, i) => a.push(...p, ...pts[(i + 1) % pts.length]))
        return segs(a)
      }
      add(wire(new THREE.CylinderGeometry(30, 30, 330, 14, 5)), 0, 0, 0, 0, 0, Math.PI / 2)
      add(wire(new THREE.ConeGeometry(30, 80, 14, 2)), 205, 0, 0, 0, 0, -Math.PI / 2)
      add(wire(new THREE.ConeGeometry(30, 60, 14, 1)), -195, 6, 0, 0, 0, Math.PI / 2)
      for (const k of [1, -1]) {
        g.add(poly([[50, -4, 28 * k], [-40, -4, 250 * k], [-80, -4, 250 * k], [-30, -4, 28 * k]]))
        g.add(poly([[-150, 4, 24 * k], [-200, 4, 100 * k], [-222, 4, 100 * k], [-205, 4, 24 * k]]))
        add(wire(new THREE.CylinderGeometry(15, 17, 64, 10, 1)), 10, -30, 105 * k, 0, 0, Math.PI / 2)
      }
      g.add(poly([[-140, 26, 0], [-200, 120, 0], [-228, 120, 0], [-210, 26, 0]]))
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
    case 'chart': {
      // Candlestick chart for the Stack Report: wicks, bodies and a trend line
      const xs = [-150, -100, -50, 0, 50, 100, 150]
      const hs = [60, 110, 80, 150, 120, 190, 230]
      xs.forEach((x, i) => {
        const h = hs[i]
        add(edges(new THREE.BoxGeometry(26, h, 26)), x, h / 2 - 100, 0)
        g.add(segs([x, h - 100, 0, x, h - 60 + (i % 2) * 20, 0]))
      })
      g.add(segs([-180, -100, 0, 190, -100, 0, -180, -100, 0, -180, 170, 0]))
      const tr = []
      xs.forEach((x, i) => i && tr.push(xs[i - 1], hs[i - 1] - 70, 30, x, hs[i] - 70, 30))
      g.add(segs(tr))
      g.add(segs([150, 160, 30, 175, 150, 30, 150, 160, 30, 158, 135, 30]))
      break
    }
    case 'chip': {
      add(edges(new THREE.BoxGeometry(170, 22, 170)))
      add(edges(new THREE.BoxGeometry(80, 26, 80)), 0, 4, 0)
      const pins = []
      for (let k = -3; k <= 3; k++) {
        const o = k * 22
        pins.push(o, 0, 85, o, -20, 120, o, 0, -85, o, -20, -120, 85, 0, o, 120, -20, o, -85, 0, o, -120, -20, o)
      }
      g.add(segs(pins))
      break
    }
    case 'stairs': {
      // Six steps up, a flag on the top one
      for (let k = 0; k < 6; k++) add(edges(new THREE.BoxGeometry(60, 34 + k * 34, 110)), -150 + k * 60, -120 + (34 + k * 34) / 2, 0)
      g.add(segs([150, 84, 0, 150, 190, 0, 150, 190, 0, 210, 170, 0, 210, 170, 0, 150, 150, 0]))
      break
    }
    case 'perfume': {
      add(lathe([[0, -110], [80, -110], [92, -80], [92, 20], [60, 50], [26, 60], [26, 90], [0, 90]], 12))
      add(wire(new THREE.CylinderGeometry(34, 34, 50, 10, 1)), 0, 115, 0)
      add(wire(new THREE.SphereGeometry(40, 10, 8)), 120, 30, 0)
      g.add(segs([92, 30, 0, 84, 30, 0]))
      break
    }
    case 'coins': {
      // A stack of coins and one standing up
      for (let k = 0; k < 6; k++) add(wire(new THREE.CylinderGeometry(70, 70, 14, 22, 1)), (k % 2) * 6, -90 + k * 16, 0)
      add(wire(new THREE.CylinderGeometry(70, 70, 14, 22, 1)), 160, -20, 0, Math.PI / 2, 0, 0.3)
      add(wire(new THREE.RingGeometry(40, 52, 22, 1)), 160, -20, 9, 0, 0, 0.3)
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
 * @param {string} [opts.homeHref]  unused, kept so older callers still work
 * @param {Function} [opts.sfx]     createUISFX from the uisfx package; no sound button without it
 */
export function createFlyover({ root, THREE, homeHref = '/', sfx = null }) {
  const stage = root.querySelector('.fly-stage')
  const plate = root.querySelector('.fly-plate')
  const sheet = root.querySelector('.fly-sheet')
  const bed = root.querySelector('.fly-bed')
  const typeLayer = root.querySelector('.fly-type')
  const spacer = root.querySelector('.fly-spacer')
  const worldCanvas = root.querySelector('.fly-world')

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const store = {
    get(k) {
      try {
        return localStorage.getItem(k)
      } catch {
        return null
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, v)
      } catch {}
    },
  }
  function viewPref() {
    try {
      return sessionStorage.getItem('prg-view')
    } catch {
      return null
    }
  }
  // The reader's own choice wins over the system setting, either way
  let motionPref = store.get('prg-motion')
  const motionStill = () => (motionPref === 'off' ? true : motionPref === 'on' ? false : reduced.matches)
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
    still: motionStill(),
    // Every visit opens in 3D. A Flat pick holds for this tab only, so it never hides the 3D next time
    enabled3d: viewPref() !== 'flat',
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
  void homeHref
  // One small row: where you are, and a 3D / Flat switch the browser remembers
  hud.innerHTML = `
    <span class="fly-hud-depth" aria-live="off"><i>Front page</i><b>0000</b></span>
    <span class="fly-view" role="group" aria-label="View">
      <button type="button" data-view="3d">3D</button><button type="button" data-view="flat">Flat</button>
    </span>
    <span class="fly-hud-note" hidden></span>`
  const hudDepth = hud.querySelector('.fly-hud-depth b')
  const hudSection = hud.querySelector('.fly-hud-depth i')
  const btn3d = hud.querySelector('[data-view="3d"]')
  const btnFlat = hud.querySelector('[data-view="flat"]')
  // The Chrome-only curl lab has no button any more; its code stays dormant
  const btnCurl = null
  const hudNote = hud.querySelector('.fly-hud-note')
  function paintView() {
    btn3d.setAttribute('aria-pressed', String(state.enabled3d))
    btnFlat.setAttribute('aria-pressed', String(!state.enabled3d))
  }
  const progress = el('div', 'fly-progress', root)

  /* ── Motion and sound switches, in the site footer ────────── */
  // Footer.tsx leaves an empty [data-fly-switches] slot; without it they sit in the corner
  const slot = sheet.querySelector('[data-fly-switches]')
  const a11y = el('div', slot ? 'fly-a11y fly-a11y-foot' : 'fly-a11y', slot || root)
  a11y.setAttribute('role', 'group')
  a11y.setAttribute('aria-label', 'Motion and sound')
  a11y.innerHTML = `<button type="button" data-act="motion"></button><button type="button" data-act="sound"></button>`
  const btnMotion = a11y.querySelector('[data-act="motion"]')
  const btnSound = a11y.querySelector('[data-act="sound"]')
  let soundOn = store.get('prg-sound') === 'on'
  let player = null
  if (!sfx) btnSound.hidden = true
  function paintA11y() {
    btnMotion.setAttribute('aria-pressed', String(!state.still))
    btnMotion.innerHTML = `<i aria-hidden="true"></i>Motion ${state.still ? 'off' : 'on'}`
    btnMotion.title = state.still ? 'Turn the 3D flight and moving strings back on' : 'Stop the 3D flight and all movement'
    btnSound.setAttribute('aria-pressed', String(soundOn))
    btnSound.innerHTML = `<i aria-hidden="true"></i>Sound ${soundOn ? 'on' : 'off'}`
    btnSound.title = soundOn ? 'Mute the page sounds' : 'Quiet paper sounds as you scroll and touch the strings'
  }
  function getPlayer() {
    if (!player && sfx) {
      try {
        // Glass pack: bright, clear pings with sparkle. The zen pack's low pure tones sounded muffled
        player = sfx({ pack: 'glass', volume: 1, enabled: true, maxVoices: 6, cooldownMs: 40, preferences: { key: 'prg-sfx-glass' } })
      } catch (err) {
        console.warn('[flyover] sound unavailable', err)
        player = null
      }
    }
    return player
  }
  // Cue volumes sit near uisfx's own full level: the zen sounds are soft to begin with
  function play(cue, opts) {
    if (!soundOn || !player) return
    try {
      player.play(cue, opts)
    } catch {}
  }
  // Browsers only start audio after a tap or key press
  const unlockOnce = () => {
    if (soundOn) getPlayer()?.unlock()
  }
  window.addEventListener('pointerdown', unlockOnce, { once: true })
  window.addEventListener('keydown', unlockOnce, { once: true })
  const hicApi = htmlInCanvasSupport()

  const note = (msg) => {
    hudNote.textContent = msg
    hudNote.hidden = !msg
  }

  /* ── Measure sections ────────────────────────────────────── */
  function measure() {
    state.vw = window.innerWidth
    state.vh = window.innerHeight
    state.calm = state.vw < 760
    // Desktop: a gentler tilt with the paper close to the camera, so it fills the view
    // and the top of the page doesn't shrink into empty corners
    state.tiltMax = state.calm ? 26 : 30
    state.pullMax = state.calm ? 110 : 140
    state.P = Math.max(state.calm ? 700 : 1000, state.vh * (state.calm ? 1.1 : 1.6))
    const W = state.calm ? Math.round(state.vw * 0.86) : Math.round(Math.min(1320, Math.max(1000, state.vw * 0.74)))
    root.style.setProperty('--fly-w', W + 'px')
    stage.style.perspective = state.P + 'px'
    state.W = W
    // Free margin beside the paper, in paper px, at height z above it (at the middle of the view)
    state.margin = (z) => Math.max(120, (state.vw / 2) * (state.P + state.pullMax - z) / state.P - W / 2)
    state.H = sheet.offsetHeight
    glow.style.height = state.H + 'px'
    spacer.style.height = state.H + 'px'
    const nums = sheet.querySelectorAll('[data-fly-section]').length
    state.sections = [...sheet.querySelectorAll('[data-fly-section]')].map((node, i) => {
      const kicker = node.dataset.kicker || ''
      const sec = {
        node,
        i,
        top: node.offsetTop,
        height: node.offsetHeight,
        title: node.dataset.title || '',
        kicker,
        dek: node.dataset.dek || '',
        object: node.dataset.object || '',
        accent: node.dataset.accent || '#C1272D',
        side: i % 2 === 0 ? 'left' : 'right',
        page: (kicker.match(/P\.(\d+)/) || [, String(i + 1)])[1],
        lift: -1,
        items: [],
        targets: [],
      }
      // Sub-items: the section's own headings and bold names (articles, projects, books, places)
      const seen = new Set()
      const cands = []
      for (const n of node.querySelectorAll('h1, h2, h3, h4, strong, b, [style*="font-weight:700"], [style*="font-weight:800"], [style*="font-weight:900"]')) {
        const text = (n.textContent || '').replace(/\s+/g, ' ').trim()
        if (text.length < 3 || text.length > 40 || seen.has(text.toLowerCase())) continue
        if (/·|page \d/i.test(text) || /^the$/i.test(text)) continue
        if (!n.offsetParent) continue
        const r = offsetIn(n, sheet)
        if (r.w < 12 || r.h < 6 || r.y > sec.top + sec.height - 20) continue
        seen.add(text.toLowerCase())
        cands.push({ ...r, text })
      }
      cands.sort((a, b) => a.y - b.y)
      const gap = state.calm ? 260 : 120
      for (const c of cands) {
        const last = sec.items[sec.items.length - 1]
        if (last && c.y - last.y < gap) continue
        sec.items.push(c)
        if (sec.items.length >= (state.calm ? 4 : 12)) break
      }
      if (!sec.items.length) sec.items.push({ x: W * 0.3, y: sec.top + 40, w: W * 0.4, h: 20, text: sec.title })
      // Strings land on the near edge of up to 7 of those items, spread through the section
      const maxT = state.calm ? 3 : 7
      const stepT = Math.max(1, sec.items.length / maxT)
      for (let k = 0; k < sec.items.length && sec.targets.length < maxT; k += stepT) {
        const r = sec.items[Math.floor(k)]
        sec.targets.push({
          x: sec.side === 'left' ? r.x - 6 : r.x + r.w + 6,
          y: r.y + Math.min(14, r.h / 2),
        })
      }
      sec.nums = nums
      return sec
    })
  }

  /* ── Bed (flat on the plate) and the air layer ───────────── */
  const LABEL_Z = 170
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  function buildBed() {
    const { W, H, sections, calm } = state
    bed.innerHTML = ''
    typeLayer.innerHTML = ''
    // Rulers on both edges; the numbers are the section's own contents (3.04 · Sapiens)
    const rulers = {}
    for (const side of ['left', 'right']) {
      const r = el('div', `fly-ruler fly-ruler-${side}`, bed)
      r.style.height = H + 'px'
      r.style.left = (side === 'left' ? -64 : W + 16) + 'px'
      rulers[side] = r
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
      // Contents run down the ruler on the side away from the strings
      const idxSide = left ? 'right' : 'left'
      const secHead = el('span', 'fly-ruler-sec', rulers[idxSide], '')
      secHead.style.cssText = `top:${sec.top}px;--c:${sec.accent}`
      const headTxt = (sec.node.querySelector('h2, h1')?.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase()
      sec.items.filter((it) => !headTxt || !(headTxt.includes(it.text.toLowerCase()) || it.text.toLowerCase().includes(headTxt))).forEach((it, k) => {
        const n = el('span', 'fly-ruler-num', rulers[idxSide], `<i>${esc(sec.page)}.${String(k + 1).padStart(2, '0')}</i> ${esc(it.text)}`)
        n.style.top = it.y + Math.min(12, it.h / 2) + 'px'
      })
      // Floating label in the air beside the section; its leader string starts at the inner edge
      const labelW = calm ? 0 : Math.round(Math.max(130, Math.min(240, state.margin(LABEL_Z) * 0.9 - 30)))
      if (calm) {
        sec.anchor = { x: left ? -16 : W + 16, y: sec.top + 60 }
      } else {
        const lx = left ? -labelW - 24 : W + 24
        const ly = sec.top + 170
        const lab = el('div', 'fly-label', typeLayer)
        lab.style.cssText = `left:${lx}px;top:${ly}px;width:${labelW}px;--lt:${labelW >= 200 ? 34 : 26}px;--c:${sec.accent};--ox:${left ? '100%' : '0%'};text-align:${left ? 'right' : 'left'}`
        // The label names one item from the section (not the headline, which lifts on its own)
        const headText = (sec.node.querySelector('h2, h1')?.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase()
        const item = sec.items.find((it) => !headText.includes(it.text.toLowerCase()) && !it.text.toLowerCase().includes(headText || '\u0000'))
        if (item) sec.labelTarget = { x: left ? item.x - 6 : item.x + item.w + 6, y: item.y + Math.min(14, item.h / 2) }
        lab.innerHTML = `<span class="fly-label-k">${esc((sec.kicker.split('·')[1] || sec.kicker).trim())}</span>${item ? `<span class="fly-label-t">${esc(item.text)}</span>` : ''}<span class="fly-label-d">${esc(sec.dek)}</span>`
        // Shrink the label's title until its longest word fits, so no word splits mid-way
        const tEl = lab.querySelector('.fly-label-t')
        if (tEl) {
          let size = labelW >= 200 ? 34 : 26
          while (size > 18 && tEl.scrollWidth > tEl.clientWidth + 1) { size -= 2; tEl.style.fontSize = size + 'px' }
          if (tEl.scrollWidth > tEl.clientWidth + 1) tEl.style.overflowWrap = 'anywhere'
        }
        sec.labelEl = lab
        sec.labelLeft = left
        sec.nx = 0
        sec.anchor = { x: left ? lx + labelW + 12 : lx - 12, y: ly }
        sec.anchorX0 = sec.anchor.x
      }
      // The section's own headline lifts off the page: a copy takes its exact place, the original
      // fades out underneath, and the copy stands up into the air. Only one headline shows at a time.
      const head = sec.i > 0 ? sec.node.querySelector('h2, h1') : null
      if (head && head.offsetParent) {
        const r = offsetIn(head, sheet)
        const pad = calm ? 8 : 14
        const t = el('div', 'fly-title', typeLayer)
        // Light headline type (set on a dark band) gets dark paper so it stays readable
        const rgb = (getComputedStyle(head).color.match(/\d+(\.\d+)?/g) || [0, 0, 0]).map(Number)
        const light = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255 > 0.6
        t.style.cssText = `left:${r.x - pad}px;top:${r.y - pad}px;width:${r.w + pad * 2}px;--pad:${pad}px;--c:${sec.accent};--lift:0${light ? ';--paper:#0e0e0c' : ''}`
        const layers = calm ? 2 : 4
        let edgesHtml = ''
        for (let k = layers; k >= 1; k--) edgesHtml += `<i class="fly-title-edge" style="--k:${k}"></i>`
        t.innerHTML = `<div class="fly-title-shadow"></div><div class="fly-title-lift">${edgesHtml}<div class="fly-title-paper"></div></div>`
        const copy = head.cloneNode(true)
        copy.removeAttribute('id')
        copy.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
        copy.style.margin = '0'
        t.querySelector('.fly-title-paper').appendChild(copy)
        sec.titleEl = t
        sec.titleY = r.y - pad + t.offsetHeight
        sec.headEl = head
      }
      // Photo lift: the section's biggest photo rises off the paper (text blocks stay flat)
      // as each one reaches the middle of the view, then settle back.
      sec.features = []
      if (sec.i > 0) {
        const picked = []
        const imgs = [...sec.node.querySelectorAll('img')]
          .map((img) => {
            const box = img.closest('figure') || (img.parentElement && img.parentElement.offsetWidth <= img.offsetWidth + 24 ? img.parentElement : img)
            return { n: box, r: offsetIn(box, sheet) }
          })
          .filter((c) => c.r.w * c.r.h > 36000 && c.r.w < W * 0.7 && c.r.h < 700)
          .sort((a, b) => b.r.w * b.r.h - a.r.w * a.r.h)
        if (imgs[0]) picked.push({ ...imgs[0], kind: 'photo' })
        for (const f of picked) {
          const wrap = el('div', `fly-feature fly-feature-${f.kind}`, typeLayer)
          wrap.style.cssText = `left:${f.r.x}px;top:${f.r.y}px;width:${f.r.w}px;height:${f.r.h}px;--c:${sec.accent};--lift:0;--sx:${left ? -1 : 1}`
          wrap.innerHTML = '<div class="fly-feature-shadow"></div><div class="fly-feature-lift"></div>'
          const copy = f.n.cloneNode(true)
          copy.removeAttribute('id')
          copy.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
          copy.querySelectorAll('a, button, input, select, textarea, [tabindex]').forEach((n) => n.setAttribute('tabindex', '-1'))
          copy.style.margin = '0'
          copy.style.width = f.r.w + 'px'
          copy.style.height = f.r.h + 'px'
          copy.style.opacity = '1'
          wrap.lastChild.appendChild(copy)
          sec.features.push({ wrap, orig: f.n, y: f.r.y, h: f.r.h, r: f.r, sx: left ? -1 : 1, lift: -1 })
        }
      }
    })
  }

  /* ── Bend: the far part of the paper curls up and toward you ── */
  // Three hinged strips past a bend line above the middle of the view. Each strip is a
  // window onto a copy of the sheet, so the curl shows the real page. The flat sheet
  // carries on underneath and the curl sits in front of it.
  const bendLayer = el('div', 'fly-bend', plate)
  bendLayer.setAttribute('aria-hidden', 'true')
  bendLayer.inert = true
  const SEG_L = [160, 180, 1800]
  const SEG_D = [9, 9, 8]
  const bend = { segs: [], hinges: [], on: false }
  // The top-edge curl; set to false to switch it off
  const CURL_ON = true

  function fade(node, v) {
    node.style.opacity = v
    for (const m of node._flyMirrors || []) m.style.opacity = v
  }

  function buildBend() {
    bendLayer.innerHTML = ''
    bend.segs = []
    bend.on = false
    bendLayer.style.display = 'none'
    // Phones keep the plain tilt: three extra copies of the page cost too much there
    if (state.calm || !CURL_ON || state.glLost) return
    const marks = []
    for (const sec of state.sections) {
      if (sec.headEl) marks.push(sec.headEl)
      for (const f of sec.features || []) marks.push(f.orig)
    }
    marks.forEach((n, i) => n.setAttribute('data-fly-k', String(i)))
    const mirrors = marks.map(() => [])
    for (let k = 0; k < SEG_L.length; k++) {
      const win = el('div', 'fly-bend-seg', bendLayer)
      win.style.height = SEG_L[k] + 'px'
      const copy = sheet.cloneNode(true)
      copy.className = 'fly-sheet fly-bend-sheet'
      copy.removeAttribute('id')
      copy.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
      copy.querySelectorAll('img').forEach((img) => img.setAttribute('loading', 'eager'))
      copy.querySelectorAll('[data-fly-k]').forEach((n) => mirrors[+n.dataset.flyK]?.push(n))
      win.appendChild(copy)
      bend.segs.push({ win, copy, L: SEG_L[k] })
    }
    marks.forEach((n, i) => {
      n.removeAttribute('data-fly-k')
      n._flyMirrors = mirrors[i]
    })
  }

  /** Where a point on the paper (sheet y, height z) ends up once the far part curls. */
  function bendPt(y, z) {
    let yy = y
    let zz = z
    let th = 0
    const H = bend.hinges
    for (let j = H.length - 1; j >= 0; j--) {
      const hj = H[j]
      if (y >= hj.y) continue
      const c = Math.cos(hj.r)
      const sn = Math.sin(hj.r)
      const dy = yy - hj.y
      yy = hj.y + dy * c + zz * sn
      zz = -dy * sn + zz * c
      th += hj.r
    }
    return [yy, zz, th]
  }

  // Lifted headlines and photos ride the curl as rigid pieces, pinned at their bottom edge
  function bendCss(y) {
    if (!bend.hinges.length || y >= bend.hinges[0].y) return 'none'
    const [by, bz, th] = bendPt(y, 0)
    return `translate3d(0,${(by - y).toFixed(1)}px,${bz.toFixed(1)}px) rotateX(${(-th * 180 / Math.PI).toFixed(2)}deg)`
  }

  // A piece on the curl already faces you more, so it stands up by less: its own --tilt drops by the curl
  function setBend(node, rec, key, y) {
    const v = bendCss(y)
    let tilt = ''
    if (v !== 'none') {
      const th = bendPt(y, 0)[2] * 180 / Math.PI
      tilt = Math.max(0, state.tilt - th).toFixed(2) + 'deg'
    }
    const k = v + tilt
    if (k === rec[key]) return
    rec[key] = k
    node.style.setProperty('--bend', v)
    if (tilt) node.style.setProperty('--tilt', tilt)
    else node.style.removeProperty('--tilt')
  }

  function updateBend(g) {
    const on = bend.segs.length > 0 && state.tiltF > 0.02 && !state.curl
    if (on !== bend.on) {
      bendLayer.style.display = on ? '' : 'none'
      bend.on = on
    }
    bend.hinges = []
    if (on) {
      // Bend line: about halfway between the middle of the view and its top edge, on the paper
      const T = g.tilt * Math.PI / 180
      const h = state.vh / 2
      const a = (h * (state.P + g.pull)) / Math.max(1, Math.cos(T) * state.P - h * Math.sin(T))
      let y = state.s + g.R - 0.42 * a
      let tf = ''
      bend.segs.forEach((seg, k) => {
        const d = SEG_D[k] * state.tiltF
        bend.hinges.push({ y, r: d * Math.PI / 180 })
        tf += `translateY(${y.toFixed(1)}px) rotateX(${(-d).toFixed(3)}deg) translateY(${(-y).toFixed(1)}px) `
        const top = y - seg.L
        seg.win.style.transform = `${tf}translate3d(0,${top.toFixed(1)}px,1px)`
        seg.copy.style.transform = `translateY(${(-top).toFixed(1)}px)`
        y = top
      })
    }
    const lo = state.s - state.vh * 3
    const hi = state.s + state.vh
    for (const sec of state.sections) {
      if (sec.top > hi || sec.top + sec.height < lo) {
        if (sec.bendOff) continue
        sec.bendOff = true
      } else sec.bendOff = false
      if (sec.titleEl) setBend(sec.titleEl, sec, 'titleBend', sec.bendOff ? 1e9 : sec.titleY)
      for (const f of sec.features || []) setBend(f.wrap, f, 'bend', sec.bendOff ? 1e9 : f.y + f.h)
    }
  }

  /* ── Three.js world ──────────────────────────────────────── */
  // Wires cross the opaque sheet, so they draw on a clear canvas above the stage
  const wireCanvas = el('canvas', 'fly-wires')
  wireCanvas.setAttribute('aria-hidden', 'true')
  root.insertBefore(wireCanvas, stage.nextSibling)
  // If the browser runs short of graphics memory it drops the 3D canvases, and the objects and
  // strings vanish. The page copies behind the top curl are the heaviest thing on screen, so
  // let them go for this visit; three.js redraws everything once the browser gives the canvas back.
  const onGlLost = () => {
    if (state.glLost) return
    state.glLost = true
    console.warn('[flyover] the browser dropped the 3D canvas; turning the top curl off to free memory')
    buildBend()
  }
  worldCanvas.addEventListener('webglcontextlost', onGlLost)
  wireCanvas.addEventListener('webglcontextlost', onGlLost)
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
    const m0 = state.margin(0)
    inner.add(buildSkyline(THREE, creamMat(0.24), -1200, H + 1200, calm ? W * 1.15 : W + m0 * 0.72, calm))
    if (!calm) inner.add(buildSkyline(THREE, creamMat(0.14), -1200, H + 1200, -m0 * 0.72 - 200, calm))

    // Props: a hub object on the strings' side (it moves and casts the strings) and a companion opposite
    state.sections.forEach((sec, i) => {
      if (!sec.object) return
      const accent = new THREE.Color(sec.accent).lerp(new THREE.Color(CREAM), 0.5)
      const left = sec.side === 'left'
      const place = (kind, x, y, z, s, op) => {
        const m = creamMat(op)
        m.color = accent.clone()
        const p = buildProp(THREE, kind, m)
        p.scale.setScalar(s)
        p.position.set(x, -y, z)
        p.userData = { x, y, z, s, phase: i * 1.7 + x * 0.001, spin: 0.16 + ((i + (x > 0 ? 1 : 0)) % 3) * 0.07 }
        inner.add(p)
        props.push(p)
        return p
      }
      // Close enough to the paper that the object and its strings stay on screen
      const m90 = state.margin(90)
      const hs = Math.max(0.4, Math.min(0.66, m90 / 420))
      const hm = m90 * 0.6
      const hubX = calm ? (left ? -W * 0.3 : W * 1.3) : left ? -hm : W + hm
      const hub = place(sec.object, hubX, sec.top + 600, calm ? 140 : 90, calm ? 0.42 : hs, 0.75)
      hub.userData.hub = sec
      hub.userData.fy = sec.top + 320
      sec.hub = hub
      if (calm) place(COMPANION[sec.object] || 'plane', left ? W * 1.32 : -W * 0.32, sec.top + 700, 160, 0.36, 0.45)
      else {
        const m160 = state.margin(160)
        const cm = m160 * 0.6
        const comp = COMPANION[sec.object] || 'plane'
        // The paper plane beside the jet flies bigger
        const cs = Math.max(0.32, Math.min(0.55, m160 / 500)) * (sec.object === 'airliner' ? 1.6 : 1)
        place(comp, left ? W + cm : -cm, sec.top + 760, 160, cs, 0.5)
      }
    })

    // Strings: one leader from the floating label, and a fan from the hub object, each to a page item.
    // They shoot out and catch when the item reaches the middle of the view, and let go as it leaves.
    const wireMat = new THREE.LineBasicMaterial({ color: new THREE.Color(CREAM), transparent: true, opacity: 0.85, fog: true })
    const dotMat = new THREE.PointsMaterial({ color: new THREE.Color(CREAM), size: calm ? 5 : 7, sizeAttenuation: false, transparent: true, opacity: 0.95, fog: true })
    state.sections.forEach((sec) => {
      if (!sec.anchor || !sec.targets.length) return
      const group = new THREE.Group()
      const defs = [{ from: 'label', t: 0 }]
      sec.targets.forEach((_, k) => defs.push({ from: 'hub', t: k }))
      const strings = defs.map((d, i) => {
        const geo = new THREE.BufferGeometry()
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(WIRE_PTS * 3), 3))
        geo.setDrawRange(0, 0)
        const ln = new THREE.Line(geo, wireMat)
        ln.frustumCulled = false
        ln.layers.set(1)
        group.add(ln)
        // Each string starts from its own point on the object, so the fan spreads
        const a = i * 2.39996
        return { ...d, ln, p: 0, v: 0, on: false, ox: Math.cos(a) * 46, oy: Math.sin(a) * 46, oz: ((i * 37) % 60) - 30, seed: i * 1.37 }
      })
      const dotGeo = new THREE.BufferGeometry()
      dotGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(strings.length * 2 * 3), 3))
      const dots = new THREE.Points(dotGeo, dotMat)
      dots.frustumCulled = false
      dots.layers.set(1)
      group.add(dots)
      group.visible = false
      inner.add(group)
      wires.push({ sec, group, strings, dots })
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
    const dx = Math.sin(s / 3400 + 0.6) * W * (state.calm ? 0.04 : 0.035) * f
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

  /** Lift for one element: rises as it nears the middle of the view, settles after it passes. */
  function liftAt(y, h) {
    const d = y - (state.s + state.vh * 0.5)
    const vh = state.vh
    return smooth((vh * 0.55 - d) / (vh * 0.35)) * (1 - smooth((-d - h - vh * 0.15) / (vh * 0.4)))
  }

  function updateLifts() {
    for (const sec of state.sections) {
      for (const f of sec.features || []) {
        const l = state.tiltF > 0.001 ? liftAt(f.y, f.h) : 0
        if (Math.abs(l - f.lift) < 0.003) continue
        if (state.tiltF > 0.5 && f.lift >= 0) {
          if (f.lift < 0.5 && l >= 0.5) play('drag-start', { volume: 0.5, playbackRate: 1.15 })
          else if (f.lift > 0.5 && l <= 0.5) play('drop', { volume: 0.45, playbackRate: 1.15 })
        }
        f.lift = l
        f.wrap.style.setProperty('--lift', l.toFixed(3))
        fade(f.orig, l > 0.002 ? String(1 - Math.min(1, l * 4) * state.tiltF) : '')
      }
      const l = state.tiltF > 0.001 ? liftFor(sec) : 0
      sec.liftNow = l
      if (Math.abs(l - sec.lift) < 0.003) continue
      if (state.tiltF > 0.5 && sec.lift >= 0 && sec.titleEl) {
        if (sec.lift < 0.5 && l >= 0.5) play('drag-start', { volume: 0.6 })
        else if (sec.lift > 0.5 && l <= 0.5) play('drop', { volume: 0.55 })
      }
      sec.lift = l
      const v = l.toFixed(3)
      sec.titleEl?.style.setProperty('--lift', v)
      if (sec.headEl) fade(sec.headEl, l > 0.002 ? String(1 - Math.min(1, l * 4) * state.tiltF) : '')

      sec.labelEl?.style.setProperty('--lift', v)
    }
  }

  // Side labels hang in the air beyond the sheet's edge; perspective can carry them past the
  // screen edge. Every few frames, slide any lifted label back so it stays fully on screen.
  function keepLabelsOnScreen() {
    const gap = 14
    for (const sec of state.sections) {
      const lab = sec.labelEl
      if (!lab || !(sec.liftNow > 0.15)) continue
      const r = lab.getBoundingClientRect()
      const w = lab.offsetWidth
      if (!w || !r.width) continue
      const k = r.width / w
      let nx = sec.nx
      if (r.right > state.vw - gap) nx -= (r.right - (state.vw - gap)) / k
      else if (r.left < gap) nx += (gap - r.left) / k
      else if (sec.labelLeft ? nx > 0 && r.left > gap + 30 : nx < 0 && r.right < state.vw - gap - 30) nx *= 0.8
      nx = Math.max(-w, Math.min(w, nx))
      if (Math.abs(nx - sec.nx) < 0.5) continue
      sec.nx = nx
      lab.style.setProperty('--nx', nx.toFixed(1) + 'px')
      if (sec.anchor && sec.anchorX0 != null) sec.anchor.x = sec.anchorX0 + nx
    }
  }

  // Strings pass behind photos: cut each photo's on-screen shape out of the string layer
  const HV = new THREE.Vector3()
  let lastClip = ''
  function cutPhotoHoles() {
    const { vw, vh, s } = state
    inner.updateWorldMatrix(true, false)
    camera.updateMatrixWorld()
    const rad = Math.PI / 180
    let path = ''
    for (const sec of state.sections) {
      if (!sec.features || sec.top > s + vh * 3 || sec.top + sec.height < s - vh * 2) continue
      for (const f of sec.features) {
        const r = f.r
        const l = Math.max(0, f.lift)
        const [oy, oz, th] = bendPt(r.y + r.h, 0)
        const a = -0.38 * Math.max(0, state.tilt - th / rad) * l * rad
        const b = (f.sx || 1) * l * 6 * rad
        const pts = []
        let bad = false
        const ct = Math.cos(th)
        const st = Math.sin(th)
        for (const [dx, dy] of [[-r.w / 2, -r.h], [r.w / 2, -r.h], [r.w / 2, 0], [-r.w / 2, 0]]) {
          const x1 = dx * Math.cos(b)
          const z1 = -dx * Math.sin(b)
          const y2 = dy * Math.cos(a) - z1 * Math.sin(a)
          const z2 = dy * Math.sin(a) + z1 * Math.cos(a) + 1 + l * 110
          HV.set(r.x + r.w / 2 + x1, -(oy + y2 * ct + z2 * st), oz - y2 * st + z2 * ct).applyMatrix4(inner.matrixWorld).project(camera)
          if (HV.z > 1 || HV.z < -1) { bad = true; break }
          pts.push([(HV.x + 1) / 2 * vw, (1 - HV.y) / 2 * vh])
        }
        if (bad) continue
        const cx = pts.reduce((q, p) => q + p[0], 0) / 4
        const cy = pts.reduce((q, p) => q + p[1], 0) / 4
        if (Math.max(...pts.map((p) => p[0])) < 0 || Math.min(...pts.map((p) => p[0])) > vw || Math.max(...pts.map((p) => p[1])) < 0 || Math.min(...pts.map((p) => p[1])) > vh) continue
        path += ' M' + pts.map((p) => {
          const d = Math.hypot(p[0] - cx, p[1] - cy) || 1
          return `${(p[0] + (p[0] - cx) / d * 10).toFixed(1)} ${(p[1] + (p[1] - cy) / d * 10).toFixed(1)}`
        }).join(' L') + 'Z'
      }
    }
    const clip = path ? `path(evenodd, "M0 0H${vw}V${vh}H0Z${path}")` : 'none'
    if (clip !== lastClip) {
      wireCanvas.style.clipPath = clip
      lastClip = clip
    }
  }

  const P0 = new THREE.Vector3()
  const P1 = new THREE.Vector3()
  const P2 = new THREE.Vector3()
  const P3 = new THREE.Vector3()
  // Spring for the strings: under-damped, so they overshoot and bounce when they catch or let go
  const SPRING_K = 70
  const SPRING_C = 7.5
  function updateWires(t, dt) {
    const v = state.vel
    const pivot = state.s + state.vh * 0.5
    const vh = state.vh
    const live = state.tiltF > 0.3
    for (const w of wires) {
      const sec = w.sec
      const lift = sec.liftNow || 0
      const near = Math.abs(sec.top - state.s) < vh * 4 + sec.height
      // Decide which strings hold on: an item catches while it sits in the main part of the view
      let any = false
      for (const st of w.strings) {
        const tg = st.from === 'label' && sec.labelTarget ? sec.labelTarget : sec.targets[st.t]
        const dy = tg.y - pivot
        const inside = st.on ? dy > -vh * 0.95 && dy < vh * 0.62 : dy > -vh * 0.78 && dy < vh * 0.5
        const was = st.on
        st.on = live && near && lift > 0.15 && inside
        if (st.on !== was) play(st.on ? 'snap' : 'release', { volume: st.on ? 0.55 : 0.4, playbackRate: 1 + (st.t % 5) * 0.07, retrigger: 'overlap', cooldownMs: 70 })
        // Integrate in small steps so the bounce is the same at any frame rate
        let rem = state.still ? 0 : dt
        if (state.still) {
          st.p = st.on ? 1 : 0
          st.v = 0
        }
        while (rem > 0) {
          const h = Math.min(rem, 1 / 120)
          const a = SPRING_K * ((st.on ? 1 : 0) - st.p) - SPRING_C * st.v
          st.v += a * h
          st.p += st.v * h
          rem -= h
        }
        if (st.p > 0.01 || st.on) any = true
      }
      w.group.visible = any
      if (!any) continue
      const left = sec.side === 'left'
      const dir = left ? 1 : -1
      const hub = sec.hub
      const dpos = w.dots.geometry.attributes.position.array
      w.strings.forEach((st, i) => {
        const tg = st.from === 'label' && sec.labelTarget ? sec.labelTarget : sec.targets[st.t]
        if (st.from === 'label') {
          P0.set(sec.anchor.x, -sec.anchor.y, (state.calm ? 120 : LABEL_Z) * lift)
        } else if (hub) {
          const sc = hub.userData.s
          P0.set(hub.position.x + st.ox * sc, hub.position.y + st.oy * sc, hub.position.z + st.oz * sc)
        } else {
          P0.set(sec.anchor.x, -sec.anchor.y, 120)
        }
        P3.set(tg.x, -tg.y, 1)
        const f = clamp(st.p, 0, 1)
        // Overshoot and speed bend the string, so it whips and settles
        const over = st.p - f
        const bend = clamp(st.v * 22 + over * 320, -220, 220)
        const sway = Math.sin(t * 0.9 + st.seed) * 10 + clamp(v * 0.04, -50, 50) * Math.sin(st.seed * 2.1 + 0.5)
        if (st.from === 'label') {
          // Leader: straight out of the label, then down onto the item like a callout
          P1.set(P0.x + dir * 160, P0.y + sway * 0.3, P0.z * 0.9 + bend * 0.3)
          P2.set(P3.x - dir * 50, P3.y + sway * 0.3, 40 + bend * 0.5)
        } else {
          const span = Math.abs(P3.x - P0.x)
          P1.set(P0.x + dir * span * 0.35, P0.y + (P3.y - P0.y) * 0.15 + sway, P0.z + 60 + bend)
          P2.set(P3.x - dir * Math.min(120, span * 0.25), P3.y + 20 - sway * 0.5 + bend * 0.4, 70 + bend * 0.6)
        }
        // Land on the curl where the paper bends up
        if (bend.hinges.length) {
          const [y3, z3] = bendPt(-P3.y, P3.z)
          const [y2, z2] = bendPt(-P2.y, P2.z)
          P3.set(P3.x, -y3, z3)
          P2.set(P2.x, -y2, z2)
        }
        const pos = st.ln.geometry.attributes.position.array
        const n = Math.max(2, Math.ceil(f * WIRE_PTS))
        // The string grows from its origin: sample only the part that has shot out so far
        for (let k = 0; k < n; k++) {
          const u = (k / (n - 1)) * f
          const a = (1 - u) ** 3
          const b = 3 * (1 - u) ** 2 * u
          const c = 3 * (1 - u) * u * u
          const d = u * u * u
          pos[k * 3] = a * P0.x + b * P1.x + c * P2.x + d * P3.x
          pos[k * 3 + 1] = a * P0.y + b * P1.y + c * P2.y + d * P3.y
          pos[k * 3 + 2] = a * P0.z + b * P1.z + c * P2.z + d * P3.z
        }
        st.ln.geometry.attributes.position.needsUpdate = true
        st.ln.geometry.setDrawRange(0, f > 0.01 ? n : 0)
        // Dots: one where the string leaves, one where it lands (shown once it has caught)
        const j = i * 6
        dpos[j] = P0.x
        dpos[j + 1] = P0.y
        dpos[j + 2] = f > 0.01 ? P0.z : -1e5
        const caught = st.p > 0.9
        dpos[j + 3] = P3.x
        dpos[j + 4] = P3.y
        dpos[j + 5] = caught ? 2 : -1e5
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
      if (u.hub) {
        // The hub object travels alongside its section, staying near the view while the section is read
        const sec = u.hub
        const lo = sec.top + Math.min(560, sec.height * 0.45)
        const want = clamp(state.s + g.R + state.vh * 0.05, lo, Math.max(lo, sec.top + sec.height - 260))
        u.fy = still ? want : lerp(u.fy, want, 1 - Math.exp(-dt * 2.2))
        p.position.y = -u.fy
        if (!still) p.position.x = u.x + Math.sin(t * 0.35 + u.phase) * 40 * u.s
      }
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
    updateWires(t, dt)
    if (wireRenderer) cutPhotoHoles()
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
      if (state.active !== -1) {
        state.pulse = 1
        if (state.tiltF > 0.3) play('open', { volume: 0.8 })
      }
      state.active = idx
      const sec = state.sections[idx]
      hudSection.textContent = sec.title || (idx === 0 ? 'Front page' : 'Colophon')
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
    // A paper rustle when a scroll starts from rest
    const sp = Math.abs(state.vel)
    if (sp < 120) state.rest = (state.rest || 0) + dt
    else if (sp > 700) {
      if ((state.rest || 0) > 0.35) play('swipe', { volume: Math.min(0.9, 0.45 + sp / 8000), playbackRate: state.vel > 0 ? 1.12 : 1 })
      state.rest = 0
    }
    const g = geometry()
    applyCss(g)
    updateBend(g)
    updateSection()
    updateLifts()
    if (!state.calm && (state.lf = (state.lf || 0) + 1) % 8 === 0) keepLabelsOnScreen()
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
      btnCurl?.setAttribute('aria-pressed', 'true')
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
    btnCurl?.setAttribute('aria-pressed', 'false')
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


  /* ── Touch a string: it twangs and, with sound on, plucks ── */
  const HP = new THREE.Vector3()
  let hoverQueued = false
  let px = -1
  let py = -1
  function checkStringHover() {
    hoverQueued = false
    if (!camera || state.still || state.tiltF < 0.3) return
    const { vw, vh } = state
    for (const w of wires) {
      if (!w.group.visible) continue
      w.strings.forEach((st, i) => {
        if (st.p < 0.85) return
        const pos = st.ln.geometry.attributes.position.array
        const n = st.ln.geometry.drawRange.count
        let best = 1e9
        let lx = 0
        let ly = 0
        for (let k = 0; k < n; k += 3) {
          HP.set(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]).applyMatrix4(st.ln.matrixWorld).project(camera)
          const x = (HP.x + 1) / 2 * vw
          const y = (1 - HP.y) / 2 * vh
          if (k > 0) {
            // Distance from the pointer to this piece of the string
            const dx = x - lx
            const dy = y - ly
            const t = clamp(((px - lx) * dx + (py - ly) * dy) / (dx * dx + dy * dy || 1), 0, 1)
            best = Math.min(best, Math.hypot(px - (lx + dx * t), py - (ly + dy * t)))
          }
          lx = x
          ly = y
        }
        if (best < 10 && !st.hover) {
          st.hover = true
          st.v += 5
          play('hover', { volume: 0.85, playbackRate: 1.05 + (i % 6) * 0.08, retrigger: 'overlap', cooldownMs: 30 })
        } else if (best > 26) st.hover = false
      })
    }
  }
  function onPointerMove(e) {
    if (e.pointerType === 'touch') return
    px = e.clientX
    py = e.clientY
    if (!hoverQueued) {
      hoverQueued = true
      requestAnimationFrame(checkStringHover)
    }
  }
  window.addEventListener('pointermove', onPointerMove, { passive: true })

  /* ── Wiring ──────────────────────────────────────────────── */
  function rebuild() {
    measure()
    buildBed()
    buildBend()
    try {
      buildWorld()
    } catch (err) {
      console.warn('[flyover] WebGL world unavailable', err)
      root.classList.add('fly-noworld')
    }
    updateSection()
  }

  function setView(on3d) {
    if (state.enabled3d === on3d) return
    state.enabled3d = on3d
    try {
      sessionStorage.setItem('prg-view', on3d ? '3d' : 'flat')
    } catch {}
    paintView()
    if (!on3d && state.curl) disableCurl()
    play(on3d ? 'toggle-on' : 'toggle-off', { volume: 0.9 })
  }
  btn3d.addEventListener('click', () => setView(true))
  btnFlat.addEventListener('click', () => setView(false))
  btnMotion.addEventListener('click', () => {
    motionPref = state.still ? 'on' : 'off'
    store.set('prg-motion', motionPref)
    state.still = motionStill()
    paintA11y()
    play(state.still ? 'toggle-off' : 'toggle-on', { volume: 0.9 })
  })
  btnSound.addEventListener('click', async () => {
    soundOn = !soundOn
    store.set('prg-sound', soundOn ? 'on' : 'off')
    paintA11y()
    if (soundOn) {
      const pl = getPlayer()
      await pl?.unlock()
      play('toggle-on', { volume: 0.9 })
    } else player?.stopAll()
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
    state.still = motionStill()
    paintA11y()
  }
  reduced.addEventListener?.('change', onReduced)

  rebuild()
  paintA11y()
  paintView()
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
      a11y.remove()
      window.removeEventListener('pointerdown', unlockOnce)
      window.removeEventListener('keydown', unlockOnce)
      window.removeEventListener('pointermove', onPointerMove)
      player?.destroy()
      glow.remove()
      progress.remove()
      bed.innerHTML = ''
      for (const sec of state.sections) {
        if (sec.headEl) {
          sec.headEl.style.opacity = ''
          sec.headEl._flyMirrors = null
        }
        for (const f of sec.features || []) {
          f.orig.style.opacity = ''
          f.orig._flyMirrors = null
        }
      }
      typeLayer.innerHTML = ''
      bendLayer.remove()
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
