// 海，两页。头一页：点一下有声音，再点一下是快门。翻过去，这张退成墙上的最后一格。
// 墙上两千零四十三格：相机编号从 01340 到 03382。十二格有原片，时间是真的；其余按前后两张估。

import { paint, photos, load, cover, view, table, canvas as stage } from '../stage.js'
import { words, ring, writer, fit } from '../pencil.js'
import * as sound from '../sound.js'
import { $, clamp, span, ease, mix, show, tell, want, cut, keep, still } from '../app.js'

const FIRST = 1340, TOTAL = 2043, ASPECT = 2400 / 1601
const at = (d, h, m, s) => (d - 1) * 24 + h + m / 60 + s / 3600
// 编号，时间，留没留，点开看哪张，拍的是什么
const KNOWN = [
  [1340, at(1, 17, 3, 7), 1, 'ladder', '下坡的路上，一位老人扛着木梯子走过来'],
  [1789, at(2, 12, 28, 41), 1, 'roof', '屋檐角上的瓦像，后头是蓝天和云'],
  [1813, at(2, 12, 39, 36), 1, 'valve', '石墙前面的一个铁阀门，叶子搭在上头'],
  [1840, at(7, 5, 0, 52), 0],
  [2046, at(7, 5, 26, 42), 1, 'rock', '海里的一块黑石头，浪围着它'],
  [2822, at(7, 11, 20, 0), 0],
  [2826, at(7, 11, 21, 50), 0],
  [2853, at(7, 15, 39, 48), 0],
  [2862, at(7, 15, 47, 57), 1, 'water', '一整片海面，从绿走到蓝'],
  [3030, at(7, 16, 24, 7), 0],
  [3036, at(7, 16, 24, 12), 1, 'cove-b', '俯拍的小海湾，两边是黑崖，一道浪正冲上石滩'],
  [3382, at(8, 17, 34, 35), 1, 'sea', '傍晚的海，一个人站在桨板上'],
]
// 放的时候每一段用几秒：编号到这里为止、几秒、快慢怎么分
const PACE = [[1813, 3.4, f => Math.pow(f, .42)], [1840, 3.6], [2046, 2.2], [3036, 3], [3382, 2.6, f => 1 - Math.pow(1 - f, .42)]]
const LONG = PACE.reduce((s, p) => s + p[1], 0)

const when = new Float64Array(TOTAL), birth = new Float32Array(TOTAL)
{
  const awake = h => { h = ((h % 24) + 24) % 24; return h > 6 && h < 21 ? 1 : h > 4.9 && h <= 6 ? .6 : .015 }     // 夜里总要睡觉
  for (let k = 0; k < KNOWN.length - 1; k++) {
    const [n0, t0] = KNOWN[k], [n1, t1] = KNOWN[k + 1], steps = 400, sum = [0]
    for (let i = 0; i < steps; i++) sum.push(sum[i] + awake(t0 + (t1 - t0) * (i + .5) / steps))
    for (let n = n0, i = 0; n <= n1; n++) { const goal = sum[steps] * (n - n0) / (n1 - n0); while (i < steps - 1 && sum[i + 1] < goal) i++; when[n - FIRST] = t0 + (t1 - t0) * (i + clamp((goal - sum[i]) / (sum[i + 1] - sum[i] || 1))) / steps }
  }
  let from = FIRST, start = .4, seed = 5
  for (const [to, sec, way = f => f] of PACE) { for (let n = from; n <= to; n++) { seed = (seed * 16807) % 2147483647; birth[n - FIRST] = start + sec * way(clamp((n - from + (n < to ? seed / 2147483647 * .8 : 0)) / (to - from))) } from = to + 1; start += sec }
}

export default el => {
  const hold = $('.hold', el), hint = $('[data-hint]', el), hello = $('.hello', el), wallSay = $('.wall-say', el), told = $('[data-told]', el), day = $('[data-day]', el), no = $('[data-no]', el)
  const ink = document.getElementById('ink'), pen = writer(ink), marks = document.createElement('canvas'), pen2 = writer(marks, { seed: 5 })
  marks.className = 'marks'; hold.insertBefore(marks, hint)
  let T = 2, live = 0, frozen = false, black = 0, wrote = -1, wroteAt = 0, shots = 0, clock = -1, dim = 0, circled = -1, rush = false, geo, births, buttons = [], pressed = 0, mixed = false

  function measure() {
    const { w, h } = view, small = w < 760, top = h * (small ? .10 : .085), area = [w * (small ? .92 : 1) - (small ? 0 : 2 * Math.max(w * .06, 22)), Math.min(h * (small ? .60 : .685), wallSay.offsetTop - 12 - top)]          // 底下的字在哪儿，墙就到哪儿
    const cols = Math.round(Math.sqrt(TOTAL * area[0] / area[1] / 1.5)), rows = Math.ceil(TOTAL / cols), s1 = Math.min(area[0] / cols, area[1] / rows * 1.5)
    const r0 = cover(ASPECT, .527, .47), last = TOTAL - 1, cx = last % cols + .045, cy = (last / cols | 0) * 2 / 3 + .03, s0 = r0[2] / .91
    const c0 = [cx + (w / 2 - r0[0]) / s0, cy + (h / 2 - r0[1]) / s0], c1 = [cols / 2, rows / 3 - (top + area[1] / 2 - h / 2) / s1], k = s0 / s1
    geo = { w, h, cols, rows, s0, s1, c0, cx, cy, r0, f: [0, 1].map(i => (c1[i] - k * c0[i]) / (1 - k)) }
    fit(ink, w, h); fit(marks, w, h)
    const man = [r0[0] + r0[2] * .5265, r0[1] + r0[3] * .492], size = Math.min(w * .17, h * .155, 150), rx = Math.max(r0[2] * .078, 58), tall = w / h < .8
    pen.set([...ring(man[0], man[1], rx, rx * .72, { width: Math.max(4, size * .04), seed: 4 }), ...words('就这张', tall ? w / 2 - size * 1.04 : man[0] + rx * 1.35 + size * .5, tall ? man[1] - rx * .72 - size * 1.15 : man[1] - rx * .55, size, { seed: 7 })])
    wrote = -1; circled = -1; place()
  }
  const camera = e => { const { s0, s1, c0, f } = geo, s = Math.exp(mix(Math.log(s0), Math.log(s1), e)); return [f[0] + (c0[0] - f[0]) * s0 / s, f[1] + (c0[1] - f[1]) * s0 / s, s] }
  const cellAt = (n, cam) => { const i = n - FIRST, x = i % geo.cols + .045, y = (i / geo.cols | 0) * 2 / 3 + .03; return [geo.w / 2 + (x - cam[0]) * cam[2], geo.h / 2 + (y - cam[1]) * cam[2], .91 * cam[2], .6067 * cam[2]] }

  function place() {      // 点得开的几格
    for (const b of buttons) { const [x, y, w, h] = cellAt(b.n, camera(1)), g = Math.max(0, 40 - w) / 2, v = Math.max(0, 34 - h) / 2; Object.assign(b.el.style, { left: x - g + 'px', top: y - v + 'px', width: w + g * 2 + 'px', height: h + v * 2 + 'px' }) }
  }
  const look = document.getElementById('look')
  look.addEventListener('click', () => look.close())
  for (const [n, , , file, what] of KNOWN) if (file) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cell'; b.hidden = true; b.ariaLabel = `看这张：${what}`
    b.addEventListener('click', e => { e.stopPropagation(); const p = $('img', look); p.src = new URL(`../photos/${file}.webp`, import.meta.url); p.alt = what; look.showModal(); sound.shutter(1 / 200, { level: .35 }) })
    hold.append(b); buttons.push({ n, el: b })
  }
  const stamp = t => { const d = Math.floor(t / 24) + 1, h = Math.floor(t % 24), m = Math.floor(t * 60 % 60); return `9 月 ${d} 日 ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` }

  const file = () => { const p = new Image(); p.onload = () => { const c = document.createElement('canvas'); c.width = 1500; c.height = 1000; c.getContext('2d').drawImage(p, 510, 251, 1500, 1000, 0, 0, 1500, 1000); keep('sea', c) }; p.src = new URL('../photos/sea.webp', import.meta.url) }      // 翻得太快、画面已经退远了，就从原片上取
  function press(quiet) {
    frozen = true; shots++; pressed = performance.now(); black = quiet ? 0 : 1; cut.now = true; wroteAt = performance.now() + (quiet ? 0 : 520); wrote = 0
    if (!quiet) sound.shutter(1 / 200)
    pen.clear()
  }
  let y = 0, part = 0
  el.addEventListener('click', async () => {
    if (y > .02) return
    if (!sound.state.on && sound.state.wanted) { await sound.wake(); return }
    if (frozen && performance.now() - pressed > 700) { frozen = false; wrote = -1; pen.clear(); return }
    if (!frozen) press()
  })
  addEventListener('sound', () => { if (sound.state.on && !mixed) { mixed = true; setTimeout(() => sound.mixBurst(birth, LONG + .6), 900) } })

  return {
    pages: [
      { el, done: () => frozen && part >= 1, finish: () => frozen ? wroteAt = -1e9 : press(), act: () => !frozen && (el.click(), true) },
      { el, y: 1, ms: 2300, slow: true, done: () => circled >= 1, finish: () => { rush = true; sound.stopBurst(.6) } },
    ],
    async ready() { await load('sea', 'sea-m'); live = 0 },
    more: () => load('thumbs'),
    resize: measure,
    frame({ t, dt, y: now, seen, first }) {
      y = now
      if (!geo) measure()
      const early = performance.now() - first
      if (!frozen) { live = Math.min(1, live + dt / (still ? 1e9 : 2.2) * (early > 700 ? 1 : 0)); T += dt * live }
      if (!frozen && y > .02) press(true)            // 没按就走了，也替你按一下
      const z = span(y, .03, .98), cam = camera(z), r = z ? cellAt(3382, cam) : geo.r0

      // 先画墙，再把海那张贴在最后一格上
      if (z > 0 && photos.thumbs) {
        births ??= (() => { const d = new Float32Array(64 * 32 * 4); for (let i = 0; i < TOTAL; i++) d.set([birth[i], when[i] % 24, 0, 0], i * 4); KNOWN.forEach(([n, , kept], k) => { d[(n - FIRST) * 4 + 2] = k + 1; d[(n - FIRST) * 4 + 3] = kept }); return table(64, 32, d) })()
        if (clock < 0 && z > .97) { clock = still ? LONG : 0; if (!still) sound.playBurst(0) }
        if (clock >= 0) {
          clock += dt * (rush && clock < LONG ? 17 : 1)          // 想等就等它放完；不想等，再翻一下就快进
        }
        if (seen) paint('wall', { births, thumbs: photos.thumbs, cam, grid: [geo.cols, geo.rows], clock: clock < 0 ? -1 : clock, dim, total: TOTAL, time: t })
      }
      if (seen) paint('sea', { photo: photos.sea, mask: photos['sea-m'], rect: r, time: T, live: still ? 0 : 1, dusk: 1 - z }, z ? r : null)
      if (black > 0) { if (black === 1) z ? file() : keep('sea', stage, geo.r0[0] + geo.r0[2] * .5265, geo.r0[1] + geo.r0[3] * .47); black -= dt / .085; if (black > .15) paint('flat', { tone: [.01, .01, .012] }) }

      // 红蜡笔
      part = wrote < 0 ? 0 : Math.max(clamp((performance.now() - wroteAt) / 1900), span(y, .02, .08))
      if (part > wrote && wrote >= 0) { pen.draw(part); sound.chalkAt(part < 1 ? pen.speed(part) * .13 : 0); wrote = part }
      const k = r[2] / geo.r0[2]
      ink.style.transform = `matrix(${k},0,0,${k},${r[0] - geo.r0[0] * k},${r[1] - geo.r0[1] * k})`; ink.style.opacity = seen && wrote > 0 ? 1 - span(z, .55, .9) : 0

      show(hello, frozen ? part : 0, .5, .95); if (y > .02) hello.style.opacity = 1 - span(y, .02, .2), hello._v = -1
      tell(hint, y > .02 || (first && early < 1900) || (frozen && view.w < 1000) ? '' : !sound.state.on && sound.state.wanted ? '点一下，有声音' : !frozen ? (shots ? '再按一张也行' : '再点一下，按快门') : part >= 1 && early > 0 && performance.now() - pressed > 5200 ? '往下翻' : '')

      // 墙边上的话
      show(wallSay, z, .9, 1, 9, 9); wallSay.style.opacity = Math.min(span(z, .9, 1), 1 - span(y, 1.02, 1.24))
      if (clock >= 0) {
        let n = 0, hi = TOTAL - 1; while (n < hi) { const m = (n + hi + 1) >> 1; birth[m] <= clock ? n = m : hi = m - 1 }
        const line = clock < .3 ? 0 : n + FIRST < 1813 ? 1 : n + FIRST < 1840 ? 2 : n + FIRST < 2060 ? 3 : n < TOTAL - 1 ? 4 : 5
        const v = clock < .4 ? '' : '0' + (n + FIRST); if (no.textContent !== v) { no.textContent = v; day.textContent = v && stamp(when[n]) }
        tell(told, ['', '那八天，相机的编号从 01340 走到 03382。', '中间有四天多，只按了 27 下。', '9 月 7 号早上五点，天还黑着。二十六分钟，按了 206 下。', '那天一直按到下午。', '两千零四十三下。进了作品集、还对得上编号的，七张。圈着的都点得开。'][line])
        if (line === 5) {
          dim = Math.min(1, dim + dt / (rush ? .5 : 1.1))
          if (circled < 0 && dim >= 1) { const c = camera(1); pen2.clear(); pen2.set(KNOWN.filter(k => k[2]).flatMap(([n], i) => { const [x, y, w, h] = cellAt(n, c); return ring(x + w / 2, y + h / 2, Math.max(13, w * .86), Math.max(10, h * .92), { seed: i * 7 + 3, width: Math.max(2, w * .1) }) })); circled = 0 }
          if (circled >= 0 && circled < 1) { circled = Math.min(1, circled + dt / (rush ? 1.3 : 2.6)); pen2.draw(circled); sound.chalkAt(circled < 1 && seen ? pen2.speed(circled) * .1 : 0); if (circled >= 1) { buttons.forEach(b => { b.el.hidden = false }) } }
        }
      }
      marks.style.opacity = Math.min(z > .98 ? 1 : 0, 1 - span(y, 1.02, 1.2))

      if (seen) { want.sea = Math.max(want.sea || 0, sound.state.on ? (y < .9 ? (frozen ? 0 : .95) : clock > 9.2 ? span(clock, 9.2, 12.5) * .5 * (1 - span(y, 1.02, 1.3)) : 0) : 0) }
      if (!seen && clock >= 0 && clock < LONG) { sound.stopBurst(.4); clock = LONG + 1 }
    },
  }
}
