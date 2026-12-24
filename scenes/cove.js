// 两张隔了五秒的海湾。你先挑，我再说我挑的哪张。
// 一直没挑，或者直接往下翻，就我先说。头一张按石头对齐过，能严丝合缝地落回第二张里：那就是往后退了的那一步。

import { ring, words, writer, fit } from '../pencil.js'
import * as sound from '../sound.js'
import { $, clamp, ease, span, want, keep, pause, measured } from '../app.js'

const H = [[.75676, -.00406, .07492], [.02675, .75205, .06121], [.02433, .0042, 1]]     // 第一张上的点落在第二张的哪里
const CLICKS = [0, .16, .3, .45, .62, .8, 1]

export default el => {
  const pair = $('.pair', el), [a, b] = el.querySelectorAll('.print'), canvas = $('.ink', el), pen = writer(canvas, { seed: 3 }), why = $('.why', el), same = $('[data-same]', el)
  const stay = $('.stay', el); let picked = null, moving = null, sea = 0, idle = 0, hurry = false
  measured(stay)
  const rest = async ms => { const t0 = performance.now(); while (performance.now() - t0 < ms && !hurry) await pause(16) }

  const box = (n, o = canvas.getBoundingClientRect()) => { const r = n.getBoundingClientRect(); return [r.left - o.left, r.top - o.top, r.width, r.height] }
  async function write(strokes, ms) {
    pen.set(strokes); const t0 = performance.now()
    await new Promise(done => { const go = () => { const u = hurry ? 1 : clamp((performance.now() - t0) / ms); pen.draw(u); sound.chalkAt(u < 1 ? pen.speed(u) * .1 : 0); u < 1 ? requestAnimationFrame(go) : done() }; go() })
  }
  const circle = (n, who, seed, big) => { const [x, y, w, h] = box(n), s = Math.max(30, w * .075); return [...ring(x + w / 2, y + h / 2, w * big, h * (big + .012), { seed, width: Math.max(3.4, w * .0085) }), ...words(who, x + w * (who === '你' ? .07 : .93), y + h * .11, s, { seed })] }

  // 第一张飞回第二张里：从自己的位置，走到对齐的位置
  function fly(u) {
    const r = pair.getBoundingClientRect(), w = a.offsetWidth, h = a.offsetHeight, dx = b.offsetLeft - a.offsetLeft, dy = b.offsetTop - a.offsetTop
    const to = [[H[0][0], H[0][1] * w / h, H[0][2] * w + dx], [H[1][0] * h / w, H[1][1], H[1][2] * h + dy], [H[2][0] / w, H[2][1] / h, 1]]
    // 最后一行的透视要乘回平移里
    to[0] = [to[0][0] + dx * to[2][0], to[0][1] + dx * to[2][1], to[0][2]]; to[1] = [to[1][0] + dy * to[2][0], to[1][1] + dy * to[2][1], to[1][2]]
    const m = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((row, i) => row.map((v, j) => v + (to[i][j] - v) * u))
    a.style.transform = `matrix3d(${m[0][0]},${m[1][0]},0,${m[2][0]},${m[0][1]},${m[1][1]},0,${m[2][1]},0,0,1,0,${m[0][2]},${m[1][2]},0,${m[2][2]})`
  }

  async function pick(n) {
    if (picked) return
    picked = n || el; pair.classList.add('done')
    fit(canvas)
    if (n) {
      if (!sound.state.on && sound.state.wanted) sound.wake()
      sound.shutter(n === a ? 1 / 80 : 1 / 60)
      const im = $('img', n); im.decode().catch(() => {}).then(() => im.naturalWidth && keep('cove', im))
      await write(circle(n, '你', 5, .47), 900)
      await rest(650)
    }
    await write(circle(b, '我', 14, n === b ? .5 : .47), n ? 900 : 650)
    await rest(n ? 900 : 350)
    same.textContent = n === b ? '我留的也是这张。' : n ? '我留的是另一张。' : '你没挑，那我先说：我留的是这张。'
    canvas.style.transition = 'opacity .5s'; canvas.style.opacity = 0
    moving = performance.now(); sea = 1
    CLICKS.forEach(t => sound.shutter(1 / 60, { at: t * 1.9, level: .5 }))
  }
  a.addEventListener('click', () => pick(a)); b.addEventListener('click', () => pick(b))

  return {
    pages: [{ el: stay, ms: 1400, done: () => !!moving && performance.now() - moving > 2500, finish: () => picked ? hurry = true : pick(null) }],
    resize() { if (picked && !moving) fit(canvas); if (moving) fly(1) },
    frame({ seen, dt, r }) {
      if (!picked && seen && r.top < innerHeight * .2 && (idle += dt) > 12) pick(null)
      if (moving) {
        const s = (performance.now() - moving) / 1000
        if (s < 7) { fly(ease(clamp(s / 1.9))); a.style.opacity = 1 - ease(span(s, 2.3, 4.6)); why.classList.toggle('on', s > 2.2) }
      }
      if (seen && sea) want.cove = .8
    },
  }
}
