// 半夜的湖。你按过的那几张漂在水上，圈一张。

import { paint, photos, load, cover, view } from '../stage.js'
import { ring, words, writer, fit } from '../pencil.js'
import * as sound from '../sound.js'
import { $, clamp, span, ease, mix, show, want, taken, rollShown, still, follow } from '../app.js'

const ASPECT = 2400 / 1607, EDGE = .6485
const TRACK = [[-1, -1], [0, .6], [.02, 1.4], [.3, 1.62], [1.3, 2.62]]
const BIG = () => view.w < 760 ? 2 : 1.95        // 挑中的那张放大几倍

export default el => {
  const hold = $('.hold', el), water = $('.water', el), ask = $('[data-ask]', el), canvas = $('.ink', el), pen = writer(canvas, { seed: 9 })
  const drops = new Float32Array(48).fill(0); let next = 0, now = 0, rect, prints = [], laid = false, chosen = null, wrote = 0, wroteFrom = 0, drawing = null, lastMove = [0, 0], y = 0, hand = []

  function drop(x, yy, size) {        // 屏幕上的一点，落进水里
    const u = (x - rect[0]) / rect[2], v = (yy - rect[1]) / rect[3]
    if (v < EDGE + .015) return false
    drops.set([u, v, now, size], next * 4); next = (next + 1) % 12; return true
  }
  const spots = n => { const { w, h } = view, small = w < 760, W = small ? Math.min(w * .42, 200) : Math.min(w * .22, w * .72 / n, h * .37, 340), H = W / 1.5 * .62, cols = small ? 2 : n, rows = Math.ceil(n / cols), out = []
    for (let i = 0; i < n; i++) { const row = i / cols | 0, inRow = Math.min(cols, n - row * cols), c = i % cols; out.push([w / 2 + (c - (inRow - 1) / 2) * W * (small ? 1.1 : 1.17), h * (small ? .74 : .80) + (row - (rows - 1) / 2) * H * 1.45 + Math.sin(i * 2.7 + 1) * H * .13, Math.sin(i * 4.1 + 1) * 9, W]) }
    return out }
  function lay() {
    laid = true; const gift = !taken.length, list = gift ? [{ name: 'gift', picture: null }] : taken.slice(-6)
    ask.textContent = gift ? '你一张都没按。那送你一张。' : list.length === 1 ? '就一张，那没得挑了。' : `这${'零一两三四五六'[list.length]}张，你留哪张？`
    const at = spots(list.length)
    prints = list.map((f, i) => {
      const c = document.createElement('canvas'); c.width = 840; c.height = 560; c.tabIndex = 0; c.setAttribute('role', 'button'); c.ariaLabel = `留第 ${i + 1} 张`
      if (f.picture) c.getContext('2d').drawImage(f.picture, 0, 0); else { const im = new Image(); im.onload = () => c.getContext('2d').drawImage(im, 0, 0, im.width, im.width / 1.5, 0, 0, 840, 560); im.src = new URL('../photos/rock.webp', import.meta.url) }
      water.append(c); const p = { c, at: at[i], born: performance.now() + i * 260, big: 0 }
      c.addEventListener('click', e => { e.stopPropagation(); choose(p) }); c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(p) } })
      return p
    })
    if (list.length === 1) setTimeout(() => choose(prints[0]), 2600)
  }
  function choose(p, mine = true) {
    if (chosen || !p) return
    chosen = p; p.since = performance.now(); sound.drop(.8); sound.shutter(1 / 60, { level: .4 })
    for (const q of prints) if (q !== p) q.c.style.opacity = .16
    drop(p.at[0], Math.max(p.at[1], rect[1] + rect[3] * (EDGE + .03)), 1.3); hand = []; pen.clear(); wrote = 0; wroteFrom = performance.now() + 1250
    ask.textContent = mine ? '行，就这张。' : '你没挑，那我替你挑：就这张。'
  }

  // 鼠标能真的画一圈；手指直接点
  hold.addEventListener('pointerdown', e => { if (!rect) return; if (drop(e.clientX, e.clientY, 1)) sound.drop(.3 + Math.random() * .6, (e.clientX / view.w - .5) * 1.4); if (e.pointerType === 'mouse' && !chosen && laid) { drawing = [[e.clientX, e.clientY]]; hand = []; pen.clear() } })
  hold.addEventListener('pointermove', e => {
    if (!rect || y < .1) return
    if (drawing) { const [a, b] = drawing.at(-1), d = Math.hypot(e.clientX - a, e.clientY - b); if (d > 2) { for (let i = 1, n = Math.ceil(d / 1.4); i <= n; i++) drawing.push([a + (e.clientX - a) * i / n, b + (e.clientY - b) * i / n]); pen.set([{ width: 4.6, points: drawing }]); pen.clear(); pen.draw(.999); sound.chalkAt(Math.min(.14, d * .012)) } return }
    if (Math.hypot(e.clientX - lastMove[0], e.clientY - lastMove[1]) > 90) { lastMove = [e.clientX, e.clientY]; drop(e.clientX, e.clientY, .4) }
  })
  addEventListener('pointerup', () => {
    if (!drawing) return
    const d = drawing; drawing = null; sound.chalkAt(0)
    if (d.length < 40) { pen.clear(); return }
    const xs = d.map(p => p[0]), ys = d.map(p => p[1]), c = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
    const near = prints.map(p => [Math.hypot(p.at[0] - c[0], p.at[1] - c[1]), p]).sort((a, b) => a[0] - b[0])[0]
    if (near && near[0] < near[1].at[3] * .6) choose(near[1]); else pen.clear()
  })

  return {
    pages: [{ el, ms: 2000, slow: true, done: () => wrote >= 1, finish: () => chosen ? wroteFrom = -1e9 : choose(prints.at(-1), prints.length < 2) }],
    more: () => load('pond'),
    resize() { fit(canvas, view.w, view.h); if (laid) { const at = spots(prints.length); prints.forEach((p, i) => { p.at = at[i] }) } pen.clear(); if (chosen) { wrote = 0; wroteFrom = performance.now() } },
    frame({ t, dt, y: at, seen }) {
      y = follow(TRACK, at); now = t
      rollShown(y < -.2)
      if (!seen) return
      rect = cover(ASPECT, .60, .80, 1, .5, .8)
      const dim = chosen ? ease(clamp((performance.now() - chosen.since) / 1500)) : 0
      paint('pond', { photo: photos.pond, rect, drops, time: t, glow: -1.75 * dim, alpha: span(y, -.55, .1) })
      if (!laid && y > .12) lay()
      const ms = performance.now()
      for (const p of prints) {
        const [x, yy, tilt, W] = p.at, u = ease(clamp((ms - p.born) / 1500)), big = p === chosen ? ease(clamp((ms - p.since) / 1300)) : 0, i = p.at[0] * .01
        let lift = 0; for (let k = 0; k < 12; k++) { const age = t - drops[k * 4 + 2], size = drops[k * 4 + 3]; if (!size || age < 0 || age > 5) continue; const px = rect[0] + drops[k * 4] * rect[2], py = rect[1] + drops[k * 4 + 1] * rect[3], dist = Math.hypot(px - x, (py - yy) * 2) / rect[3], q = dist - age * .115; lift += Math.exp(-q * q * 260) * size * Math.exp(-age * .5) * 7 }
        const cx = mix(x, view.w / 2, big), cy = mix(yy + Math.sin(t * .8 + i) * 2.4 - lift, view.h * .47, big), s = W / 840 * mix(1, BIG(), big), a = (tilt + Math.sin(t * .5 + i * 2) * 1.6 + lift * .22) * (1 - big * .86), lay = (54 + Math.sin(t * .9 + i * 3) * 1.6 - lift * .9) * (1 - big)
        p.c.style.transform = `translate(${cx}px,${cy}px) perspective(${view.h * 1.5}px) rotateX(${lay}deg) rotateZ(${a}deg) scale(${s * (.93 + .07 * u)}) translate(-50%,-50%)`; const lum = (.12 + .72 * u) + .16 * big; p.c.style.filter = u < 1 ? `brightness(${lum}) blur(${(1 - u) * 9}px)` : `brightness(${lum})`; if (p !== chosen && !chosen) p.c.style.opacity = u; if (p === chosen) p.c.style.zIndex = 3
      }
      if (chosen && ms > wroteFrom) {
        const W = chosen.at[3] * BIG(), H = W / 1.5, cy = view.h * .47, s = clamp(W * .17, 46, 112)
        if (!wrote) { pen.clear(); pen.set([...ring(view.w / 2, cy, W * .47, H * .47, { seed: 23, width: Math.max(4, W * .009) }), ...words('就这张', view.w / 2 + W / 2 - s * 2.75, cy + H / 2 + W * .02 + s * .82, s, { seed: 7 })]) }
        const u = clamp((ms - wroteFrom) / 2100); if (u > wrote) { pen.draw(u); sound.chalkAt(u < 1 ? pen.speed(u) * .12 : 0); wrote = u }
      }
      show(ask, y, .06, .3, 1.45, 1.6); const fade = 1 - span(y, 1.45, 1.6); water.style.opacity = fade; canvas.style.opacity = fade; water.style.pointerEvents = fade > .5 ? '' : 'none'
      if (!still && Math.random() < dt * .16) drop(Math.random() * view.w, view.h * (.72 + Math.random() * .2), .35)
      want.night = Math.max(want.night || 0, 1.25)
    },
  }
}
