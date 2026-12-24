// 夜里那本流水。自己一行一行敲出来，中间有一回被退了稿。

import { ring, writer, fit } from '../pencil.js'
import * as sound from '../sound.js'
import { $, clamp, span, ease, mix, pause, want, still, measured } from '../app.js'

const LOG = [
  ['23:00', '定时', '到点，开工。'],
  ['23:01', '选题', '写明晚的月亮。前三天没人发过。'],
  ['23:04', '找料', '找到三份。一份没出处，扔了。'],
  ['23:09', '写稿', '“月亮<em>每天同一个时间</em>升起来。”'],
  ['23:10', '核对', '不对。剩下两份都写着，平均每天晚五十分钟左右。退回去。'],
  ['23:12', '写稿', '“月亮一天比一天升得晚，平均每天晚五十分钟左右。”'],
  ['23:13', '核对', '跟资料对上了。过。'],
  ['07:30', '发布', '到点，发了。'],
]
const minutes = s => { const [h, m] = s.split(':').map(Number); return (h < 12 ? h + 24 : h) * 60 + m }
const FROM = minutes('23:00'), TO = minutes('07:30')

export default el => {
  const list = $('.log', el), canvas = $('.ink', el), pen = writer(canvas, { seed: 12 })
  const rows = LOG.map(([time, who, text]) => { const li = document.createElement('li'); li.innerHTML = `<time></time><i></i><span aria-label="${text.replace(/<[^>]+>/g, '')}"></span>`; list.append(li); return { li, time, who, text } })
  const moon = $('.path', el)
  // 每行占多高，先量好留着，字敲出来的时候才不会往下挤
  function reserve() {
    const now = rows.map(r => r.li.children[2].innerHTML)
    rows.forEach(({ li, text }) => { li.style.minHeight = ''; li.children[2].innerHTML = text }); const tall = rows.map(r => r.li.offsetHeight)
    rows.forEach(({ li }, i) => { li.style.minHeight = tall[i] + 'px'; if (li.children[2].innerHTML !== now[i]) li.children[2].innerHTML = now[i] })
  }
  reserve()
  const stay = $('.stay', el); measured(stay); let rush = 0, begun = false, done = false, here = false, circled = false, clock = FROM, shown = FROM, asleep = null

  // 等一等；要是人已经在往下翻了，就不等了
  const late = () => still || rush > 0
  async function rest(ms) { const t0 = performance.now(); while (performance.now() - t0 < ms && !late()) await pause(16) }
  async function type(node, html, side) {
    const parts = html.split(/(<em>|<\/em>)/); let into = node
    for (const p of parts) {
      if (p === '<em>') { into = document.createElement('em'); node.append(into); continue }
      if (p === '</em>') { into = node; continue }
      for (const ch of p) { into.append(ch); if (here) sound.key(side, .22); await pause(late() ? 0 : 34 + Math.random() * 46) }
    }
  }
  function mark(u) {
    const e = $('em', list), o = canvas.getBoundingClientRect(), all = [...e.getClientRects()], r = all[0]; if (!r) return
    const right = Math.max(...all.map(q => q.right)), left = Math.min(...all.map(q => q.left)), bottom = all.at(-1).bottom
    pen.set(ring((left + right) / 2 - o.left, (r.top + bottom) / 2 - o.top, (right - left) / 2 + 13, (bottom - r.top) / 2 + 5, { seed: 8, width: 3.8 })); pen.draw(u); return pen
  }
  async function run() {
    const side = { 定时: 0, 选题: -.6, 找料: .5, 写稿: -.2, 核对: .75, 发布: .1 }
    for (const [i, { li, time, who, text }] of rows.entries()) {
      if (i === 7) {           // 从半夜到早上，没人看的这一段，钟自己走
        await rest(900); const a = minutes('23:13'), t0 = performance.now(), long = still ? 1 : 5200
        await new Promise(ok => { asleep = () => { const u = ease(Math.max(clamp((performance.now() - t0) / long), rush ? clamp((performance.now() - Math.max(rush, t0)) / 900) : 0)); clock = a + (TO - a) * u; const m = Math.floor(clock) % 1440; li.children[0].textContent = `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; if (u >= 1) { asleep = null; ok() } } })
        await rest(350)
      } else clock = minutes(time)
      li.children[0].textContent = time; li.children[1].textContent = who
      if (i === 4) {
        await rest(700); fit(canvas); if (here) sound.knock(96, .55, .5); const t0 = performance.now()
        await new Promise(ok => { const go = () => { const u = still ? 1 : clamp((performance.now() - t0) / 620); mark(1); pen.clear(); mark(u); if (here) sound.chalkAt(u < 1 ? .12 : 0); u < 1 ? requestAnimationFrame(go) : ok() }; go() }); circled = true
        await rest(250)
      }
      await type(li.children[2], text, side[who])
      if (here && (i === 6 || i === 7)) sound.shutter(1 / 200, { level: .25, side: side[who] })
      await rest([500, 650, 800, 900, 900, 500, 500, 700][i])
    }
    done = true
  }
  return {
    pages: [{ el: stay, done: () => done, finish: () => { rush = performance.now() } }],
    resize() { if (!begun || done) reserve(); if (circled) { fit(canvas); pen.clear(); mark(1) } },
    frame({ seen, r, dt }) {
      here = seen; asleep?.()
      if (seen) {              // 月亮落山的那条弧
        shown += (clock - shown) * Math.min(1, dt * 3); const u = clamp((shown - FROM) / (TO - FROM)), w = r.width, small = w < 760, h = moon.parentNode.offsetHeight
        moon.style.transform = `translate(${w * (small ? .925 : mix(.735, .93, Math.sin(u * 1.5708)))}px,${h * mix(small ? .145 : .17, small ? .90 : .84, 1 - Math.cos(u * 1.5708))}px)`; const low = ease(clamp((u - .45) / .5)); moon.style.opacity = (small ? .5 : .95) * (1 - .35 * low) * span(r.top, h, h * .88); moon.style.filter = `sepia(${.9 * low}) saturate(${1 + 1.5 * low}) hue-rotate(${-14 * low}deg) brightness(${1.12 - .22 * low})`     // 越往下越黄
      }
      const at = list.getBoundingClientRect().top
      if (!begun && seen && at < innerHeight * .74) { begun = true; run() }
      if (seen) want.night = Math.max(want.night || 0, 1.05 * clamp(1.2 - r.top / innerHeight))
    },
  }
}
