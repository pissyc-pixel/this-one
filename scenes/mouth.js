// 一张红蜡笔画的嘴，两页。先说“就这张”，拖那根杆把声音对上去；
// 再说“不怕慢”，声音对上了还是假：b、p、m，嘴唇一次都没碰。

import { random, fit, words, writer } from '../pencil.js'
import { lips, LONG, THIS, SLOW, TOUCH } from '../voice.js'
import * as sound from '../sound.js'
import { $, clamp, ease, still, swap, measured } from '../app.js'

const EVERY = 2.35

export default el => {
  const [one, two] = [...el.querySelectorAll('.face canvas')].map((canvas, i) => ({ canvas, line: [THIS, SLOW][i], name: ['this', 'slow'][i], last: '' }))
  const [hear, touchy] = el.querySelectorAll('.stay'), bar = $('input', el), stop = $('[data-stop]', el), got = $('[data-got]', el), ruler = $('.bar canvas', el)
  measured(hear); measured(touchy)
  const word = [...el.querySelectorAll('.word b')], ticks = $('.word canvas', el), pen = writer(ticks, { seed: 21 }), read = $('[data-read]', el)
  let talking = null, clock = null, spot = 0, answered = false, told = false, wait = 0, before = 0, heard = 0, heardAt = 0
  let stage = 'gap', due = -1, marking = null        // gap：嘴唇没碰；judge：一个一个打叉；touch：碰上了，一个一个打勾

  // 正好对上的地方，每回都换，而且不在正中间；杆子从离它挺远的地方开始
  function shuffle() {
    spot = Math.round((Math.random() < .5 ? -1 : 1) * (90 + Math.random() * 250))
    const ways = [-1, 1].filter(s => Math.abs(spot + s * 270) < 480), s = ways[Math.random() * ways.length | 0], from = spot + s * 270
    bar.value = from + s * Math.random() * Math.min(140, 480 - Math.abs(from))
  }
  const late = () => Math.round(+bar.value - spot)          // 声音比嘴晚了多少毫秒，早就是负的
  shuffle()

  const begin = m => { sound.hushVoice(); clock = sound.say(EVERY, m === one ? late() / 1000 : 0, m.name) ?? null; talking = m; before = 0 }
  const hush = () => { sound.hushVoice(); clock = null; talking = null }

  // —— 对嘴型
  bar.addEventListener('input', () => {
    if (!sound.state.on && sound.state.wanted) sound.wake()
    if (answered) drawRuler(late())
    clearTimeout(wait); wait = setTimeout(() => { if (talking === one) begin(one) }, 140)
  })
  bar.addEventListener('change', () => { clearTimeout(wait); if (talking === one) begin(one) })
  const label = () => { stop.textContent = !sound.state.on ? '点一下，听听' : answered ? '再对一次' : '就这儿' }
  addEventListener('sound', label); label()

  stop.addEventListener('click', async () => {
    if (!sound.state.on) { await sound.wake(); return }
    if (answered) { answered = false; label(); swap($('.swap', hear), 0); ruler.classList.remove('on'); shuffle(); begin(one); return }
    sound.shutter(1 / 125, { level: .6 })
    const v = late(); reveal(v, Math.abs(v) < 8 ? '一点没差。' : `你觉得刚好的时候，声音比嘴${v < 0 ? '早' : '晚'}了\u00a0${Math.abs(v)}\u00a0毫秒。`)
  })
  function reveal(v, text) { answered = true; label(); got.textContent = text; swap($('.swap', hear), 1); ruler.classList.add('on'); drawRuler(v) }
  function solve() {        // 没对就往下翻了，替它对上
    const a = +bar.value, t0 = performance.now(); reveal(null, '对上了是这样。')
    const go = () => { const u = still ? 1 : ease(clamp((performance.now() - t0) / 800)); bar.value = a + (spot - a) * u; if (u < 1) requestAnimationFrame(go); else if (talking === one) begin(one) }; go()
  }

  // 尺子就画在那根杆上：正好的地方在哪儿，早晚多少以内听不出来
  function drawRuler(v) {
    const [w, h] = fit(ruler), g = ruler.getContext('2d'), side = (w - bar.offsetWidth) / 2, x = ms => side + 6 + (spot + ms + 500) / 1000 * (bar.offsetWidth - 12), y = h * .5
    g.clearRect(0, 0, w, h); g.strokeStyle = '#ece8df'; g.lineWidth = 5; g.beginPath(); g.moveTo(x(-45), y); g.lineTo(x(125), y); g.stroke()
    g.fillStyle = 'rgba(236,232,223,.72)'; g.font = '400 13px "Avenir Next",Bahnschrift,"PingFang SC","Microsoft YaHei",sans-serif'; const tight = x(125) - x(-45) < 56
    g.textAlign = tight ? 'right' : 'center'; g.fillText('早 45', x(-45) + (tight ? 9 : 0), y + 35); g.textAlign = tight ? 'left' : 'center'; g.fillText('晚 125', x(125) - (tight ? 9 : 0), y + 35)
    g.fillRect(x(0) - .5, y - 12, 1, 24); g.textAlign = 'center'; if (v === null || Math.abs(x(v) - x(0)) > 32) g.fillText('正好', x(0), y - 21)
    if (v === null) return
    const c = document.createElement('canvas'); c.width = ruler.width; c.height = ruler.height; const p = writer(c, { seed: 6 }); c.getContext('2d').setTransform(ruler.width / w, 0, 0, ruler.width / w, 0, 0)
    p.set(words('你', x(v), y - 34, 25, { seed: 5 })); p.draw(1); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c, 0, 0); g.restore()
  }

  // —— 不怕慢
  read.addEventListener('click', () => {
    if (stage === 'gap') { due = 1; read.disabled = true; told = true; swap($('.swap', touchy), 1) } else { stage = 'gap'; due = 1; pen.clear() }
    if (sound.state.on) sound.shutter(1 / 125, { level: .6 })
  })
  function tick(i) {        // 第 i 个字底下打个勾或者叉
    const [w, h] = fit(ticks), good = stage === 'touch', size = h * .62, t0 = performance.now()
    pen.set(words(good ? '✓' : '×', w * (i + .5) / 3 + (good ? size * .06 : 0), h * .55, size, { seed: 5 + i * 3 })); marking = { t0, ms: good ? 260 : 300 }
  }
  function around() {       // 一句说完，换下一句
    if (due < 0 || --due > 0) return
    if (stage === 'gap') { stage = 'judge'; due = 1 }
    else if (stage === 'judge') { stage = 'touch'; due = 2; pen.clear(); marking = null }
    else { due = -1; read.disabled = false; read.textContent = '再看一遍' }
  }

  // —— 一笔一笔描。线每秒换十来次手，会微微抖；嘴型跟着声音走，不能跟着抖
  function drawMouth(canvas, m, boil) {
    const [w, h] = fit(canvas, undefined, undefined, 1.5), g = canvas.getContext('2d'), rnd = random(900 + boil * 37), k = Math.min(w / 560, h / 330)
    g.clearRect(0, 0, w, h); g.save(); g.translate(w / 2, h * .46); g.scale(k, k)
    const [open, wide, round] = m, shut = clamp(1 - open / .04), W = 70 + wide * 175 - round * 34, up = (34 + round * 16) * (1 - .2 * shut), low = (46 + round * 16) * (1 - .2 * shut), a = open * 62, b = open * 104, j = () => (rnd() - .5) * 2.6
    const curve = (pts, width, alpha = 1, dens = 1) => {      // 过这几个点的一条蜡笔线
      const P = pts.map(([x, y]) => [x + j(), y + j()]), at = i => P[clamp(i, 0, P.length - 1)]
      for (let i = 0; i < P.length - 1; i++) { const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)], n = Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 1.6)
        for (let q = 0; q < n; q++) { const t = q / n, c = z => .5 * (2 * p1[z] + (p2[z] - p0[z]) * t + (2 * p0[z] - 5 * p1[z] + 4 * p2[z] - p3[z]) * t * t + (3 * p1[z] - p0[z] - 3 * p2[z] + p3[z]) * t * t * t), x = c(0), y = c(1)
          for (let e = 0; e < 5 * dens; e++) { const r = width / 2 * Math.sqrt(rnd()), o = rnd() * 6.283, s = .8 + rnd() * width * .28; g.fillStyle = REDS[rnd() * REDS.length | 0]; g.globalAlpha = alpha * (.35 + rnd() * .55); g.fillRect(x + Math.cos(o) * r - s / 2, y + Math.sin(o) * r - s / 2, s, s) } } }
    }
    const top = x => -a - up * (1 - Math.pow(Math.abs(x), 2.3)) * (1 - .22 * Math.exp(-x * x * 60)), inTop = x => -a * (1 - Math.pow(Math.abs(x), 2.2)) - 1, inLow = x => b * (1 - Math.pow(Math.abs(x), 2.4)) + 2, bot = x => (b + low) * (1 - Math.pow(Math.abs(x), 2.1)) + 2
    const line = (f, W2, lift = 0) => [-1, -.8, -.55, -.3, -.12, 0, .12, .3, .55, .8, 1].map(x => [x * W2, f(x) * (Math.abs(x) === 1 ? .1 : 1) + lift])
    for (let i = -8; i <= 8; i++) { const x = i / 9 + .02 * Math.sin(i * 7), t0 = top(x) * .93, t1 = Math.min(inTop(x), t0 + 6); curve([[x * W + 5, t0], [x * W - 3, (t0 + t1) / 2], [x * W - 7, t1]], 6, .42, .55); const l0 = inLow(x), l1 = Math.max(bot(x) * .95, l0 + 4); curve([[x * W + 6, l0], [x * W, (l0 + l1) / 2], [x * W - 6, l1]], 6.5, .42, .55) }
    if (open > .2) { const v = clamp((open - .2) * 3); g.globalAlpha = 1; g.fillStyle = `rgba(236,232,223,${.5 * v})`; for (let i = 0; i < 260 * v; i++) { const x = (rnd() * 2 - 1) * .66, y0 = inTop(x) + 5; g.fillRect(x * W, y0 + rnd() * 17 * v, 2.2, 1.6) } }
    curve(line(top, W), 7); curve(line(bot, W), 7.5); curve(line(inTop, W * .95), 5, .95); curve(line(inLow, W * .95), 5, .95)
    g.restore()
  }

  return {
    pages: [
      { el: hear, done: () => answered, finish: solve },
      { el: touchy, done: () => told, finish: () => read.click() },
    ],
    resize() { one.last = two.last = ''; if (answered) drawRuler(late()); if (stage === 'touch' && due < 0) { pen.clear(); fit(ticks); for (const i of [0, 1, 2]) { tick(i); pen.draw(1) } marking = null } },
    frame({ t, seen }) {
      if (!seen) { if (talking) hush(); return }
      const h = innerHeight, box = [one, two].map(m => m.canvas.getBoundingClientRect()), far = box.map(r => Math.abs(r.top + r.height / 2 - h * .46)), m = far[0] < far[1] ? one : two, near = Math.min(...far) < h * .48
      if (sound.state.on ? near && talking !== m : false) begin(m)
      if (talking && (!near || !sound.state.on)) hush()

      const now = performance.now() / 1000, c = talking && clock ? clock() : null
      if (c !== heard) { heard = c; heardAt = now }
      const run = c !== null && now - heardAt < .6 ? c : now, s = ((run % EVERY) + EVERY) % EVERY, boil = Math.floor(t * (still ? 2 : 11))
      if (m === two && near) {
        if (s < before - 1) around()
        if (stage !== 'gap') for (const [i, at] of TOUCH.entries()) if (before < at + .03 && s >= at + .03 && !(stage === 'touch' && due < 2)) { tick(i); sound.key((i - 1) * .4, .3) }
        for (const [i, b] of word.entries()) b.classList.toggle('on', s >= TOUCH[i] - .03 && s < (TOUCH[i + 1] ?? LONG - .1) - .03)
        if (marking) { const u = clamp((now * 1000 - marking.t0) / marking.ms); pen.draw(u); sound.chalkAt(u < 1 ? pen.speed(u) * .035 : 0); if (u >= 1) marking = null }
        before = s
      }
      const key = `${boil}|${s < LONG ? Math.floor(s * (still ? 4 : 30)) : ''}`; if (m.last === key) return
      m.last = key
      const l = s < LONG ? lips(s, m.line) : [.02, .52, .1]
      drawMouth(m.canvas, m === two && stage !== 'touch' ? [.17 + l[0] * .75, l[1], l[2] * .9] : l, boil)
      for (const [i, o] of [one, two].entries()) if (o !== m && !o.last && box[i].top < h * 1.2) { o.last = '-'; drawMouth(o.canvas, o === two ? [.17, .52, .1] : [.02, .52, .1], 0) }
    },
  }
}
const REDS = Array.from({ length: 48 }, (_, i) => `rgb(${226 + (i * 7) % 18},${54 + (i * 13) % 20},38)`)
