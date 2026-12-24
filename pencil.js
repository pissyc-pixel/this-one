// 红蜡笔。看小样的人拿它在片子上圈：就这张。
// 字是一笔一笔写的坐标，格子 100 × 100；一行是一笔，点连成线。

const CHARS = {
  就: `27 3 30 7 35 14|2 27 28 21 54 16|13 34 14 43 17 53|13 35 28 31 43 28 43 37 39 49 28 50 17 51|29 51 30 70 29 90 25 91 15 80|18 62 13 71 3 82|38 60 45 66 52 76
       |55 41 74 36 100 30|73 2 73 28 67 57 56 80 39 99|77 38 75 58 74 76 78 88 88 90 99 87 101 70|85 9 90 14 96 23`,
  这: `57 0 61 6 66 13|36 26 62 20 93 15 80 34 62 56 36 76|46 33 58 46 72 59 89 69|11 8 17 14 24 23|3 43 14 39 25 36 21 46 13 58 23 65 23 71 13 82 5 88 18 82 34 86 60 94 82 95 104 89`,
  你: `31 5 24 24 6 48|22 34 23 60 21 95|58 3 50 20 38 38|50 21 70 18 97 14 93 24 84 36|70 36 71 60 70 90 66 91 55 80|53 50 47 64 37 79|84 48 91 60 101 76`,
  '✓': `12 50 24 60 40 84 58 50 80 20 104 2`,
  '×': `16 20 50 50 86 84|84 14 54 48 18 88`,
  我: `44 3 32 11 10 21|2 39 40 34 98 27|28 17 30 50 29 88 25 90 14 79|3 70 24 63 48 52|57 3 60 34 69 64 85 90 95 93 97 86 98 72|90 42 74 66 50 92|78 8 85 13 91 21`,
  张: `6 14 22 10 40 7 39 17 35 29 24 31 12 34 10 43 7 53 24 48 41 45 40 62 35 84 30 90 17 78|87 4 78 17 68 27 54 36|44 51 70 44 103 37|62 5 62 40 61 68 61 88 68 85 80 72|68 46 78 64 90 78 106 88`,
}

export const random = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647

function smooth(v, tight = .5) {        // 点连成顺的线，每一小步差不多一个单位
  const p = [], out = []
  for (let i = 0; i < v.length; i += 2) p.push([v[i], v[i + 1]])
  const at = i => p[Math.max(0, Math.min(p.length - 1, i))]
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], n = Math.max(3, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1])))
    for (let k = 0; k < n; k++) {
      const t = k / n
      out.push([0, 1].map(j => { const m = (c[j] - a[j]) * tight, w = (d[j] - b[j]) * tight; return b[j] + t * (m + t * (3 * (c[j] - b[j]) - 2 * m - w + t * (2 * (b[j] - c[j]) + m + w))) }))
    }
  }
  out.push(p.at(-1))
  return out
}
const WRITTEN = Object.fromEntries(Object.entries(CHARS).map(([k, v]) => [k, v.split('|').map(s => smooth(s.trim().split(/\s+/).map(Number)))]))

// 一幅画 = 几笔；每笔是一串点（单位是 CSS 像素），带一个粗细
export function words(text, x, y, size, { lean = -.05, gap = 1.04, seed = 7 } = {}) {
  const rnd = random(seed), all = []
  ;[...text].forEach((c, i) => {
    const s = size * (.95 + rnd() * .12), ox = x + i * size * gap, oy = y + (rnd() - .5) * size * .07 + i * size * gap * lean, tilt = lean + (rnd() - .5) * .05
    for (const stroke of WRITTEN[c]) all.push({ width: Math.max(2.6, size * .062 + 1.1), points: stroke.map(([a, b]) => { const v = (b - 50) / 100 * s, u = (a - 50) / 100 * s - v * .1; return [ox + u - v * tilt * .5, oy + v + u * tilt] }) })
  })
  return all
}

// 顺手圈一圈：起笔在左上，绕过头一点才停
export function ring(x, y, rx, ry, { seed = 3, width = 3.4, from = -2.35, turns = 1.13 } = {}) {
  const rnd = random(seed), a = rnd() * 6, b = rnd() * 6, points = [], n = Math.ceil((rx + ry) * 1.7)
  for (let i = 0; i <= n; i++) {
    const u = i / n, t = from + u * turns * Math.PI * 2, r = 1.045 - u * .09 + .022 * Math.sin(t * 2 + a) + .014 * Math.sin(t * 3 + b)
    points.push([x + Math.cos(t - .08) * rx * r, y + Math.sin(t) * ry * r])
  }
  return [{ width, points }]
}

const RED = [232, 62, 38]

// 在一张画布上，把几笔从头写到 part（0 到 1）。只补新写出来的那一截，所以很省。
export function writer(canvas, { color = RED, alpha = 1, seed = 11 } = {}) {
  let done = 0, total = 0, list = [], rnd = random(seed), g = canvas.getContext('2d')
  const pen = {
    set(strokes) { list = []; total = 0; done = 0; rnd = random(seed)
      for (const s of strokes) { list.push({ ...s, at: total }); total += s.points.length + 9 } },
    clear() { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.restore(); done = 0; rnd = random(seed) },
    get length() { return total },
    // 笔尖现在走多快（0 就是抬着），拿去配沙沙声
    speed(part) { const at = part * total; for (const s of list) if (at >= s.at && at < s.at + s.points.length - 1) { const [a, b] = [s.points[at - s.at | 0], s.points[Math.min(s.points.length - 1, (at - s.at | 0) + 1)]]; return Math.hypot(a[0] - b[0], a[1] - b[1]) } return 0 },
    draw(part) {
      const end = Math.min(1, part) * total
      if (end < done) pen.clear()
      for (const s of list) {
        const n = s.points.length
        for (let i = Math.max(0, Math.ceil(done - s.at)); i < n && s.at + i < end; i++) {
          const [x, y] = s.points[i], [x2, y2] = s.points[Math.min(n - 1, i + 1)], step = Math.hypot(x2 - x, y2 - y) || .5
          const u = i / n, press = .86 + .2 * Math.sin(i * .11 + s.at) - .22 * Math.exp(-(n - i) / 5) + .08 * Math.exp(-i / 6), r = s.width / 2 * press
          for (let k = 0, m = Math.max(3, Math.ceil(step * r * 3)); k < m; k++) {       // 蜡是一粒一粒蹭上去的，中间实，边上糙
            const t = rnd(), a = rnd() * 6.283, q = r * Math.pow(rnd(), .7), size = .5 + rnd() * r * .5 * (1.15 - q / r)
            g.fillStyle = `rgba(${color[0] + (rnd() - .5) * 26 | 0},${color[1] + (rnd() - .5) * 26 | 0},${color[2]},${alpha * (.35 + rnd() * .6)})`
            g.fillRect(x + (x2 - x) * t + Math.cos(a) * q - size / 2, y + (y2 - y) * t + Math.sin(a) * q - size / 2, size, size)
          }
        }
      }
      done = Math.max(done, end)
    },
  }
  return pen
}

// 让画布跟着自己占的地方走，按屏幕的清楚程度来
export function fit(canvas, w = canvas.clientWidth, h = canvas.clientHeight, max = 2) {
  const d = Math.min(max, devicePixelRatio || 1), W = Math.round(w * d), H = Math.round(h * d)
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H }
  canvas.getContext('2d').setTransform(d, 0, 0, d, 0, 0)
  return [w, h]
}
