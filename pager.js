// 一下翻一页。滚轮、触控板、手指、方向键都一样：不管多重，只走一页。
// 这一页还没演完，先让它演完，再来一下才走。

import { clamp, mix, still } from './app.js'

// 一页：el 在哪个盒子里，y 从盒子顶上再往下几屏，ms 从上一页过来走多久，slow 慢慢起步；done 演完了没有，finish 替它演完，act 空格键干什么
export function pager(pages, tall, blocked) {
  const arrow = document.getElementById('next'), last = pages.length - 1
  let at = 0, trip = null, helped = false, landed = 0, stray = 0, mine = 0

  const place = i => pages[i].el.getBoundingClientRect().top + scrollY + (pages[i].y || 0) * tall()
  const nearest = () => { let best = 0, d = 1e9; for (let i = 0; i <= last; i++) { const e = Math.abs(place(i) - scrollY); if (e < d) [best, d] = [i, e] } return best }
  const move = y => { mine = performance.now(); scrollTo(0, y) }
  const land = i => { at = i; trip = null; helped = false; landed = performance.now() }

  function go(i, ms = pages[Math.max(i, at)].ms ?? 1150, d = Math.sign(i - at)) { trip = { i, d, from: scrollY, then: 0, u: 0, speed: 1, ms: still ? 1 : i > at ? ms : Math.min(1500, ms * .8), bend: pages[Math.max(i, at)].slow ? 1.2 : 1.7 } }
  function turn(d) {
    if (trip) {          // 正翻着又来一下：往回的就退回去；往前的翻快一点，已经快翻到了的，翻到了接着来
      if (trip.d !== d) go(at, 700, d); else if (trip.u > .6) trip.then = d; else trip.speed = 2.4
      return
    }
    const p = pages[at]
    if (d > 0 && !helped && p.done && !p.done()) { helped = true; p.finish(); return }
    if (at + d >= 0 && at + d <= last) go(at + d)
  }

  // 放不下一屏的那几页，自己先滚
  const room = d => { const b = pages[at].el; return !trip && b.classList.contains('tall') && (d > 0 ? b.scrollTop + b.clientHeight < b.scrollHeight - 2 : b.scrollTop > 2) }
  const inch = d => pages[at].el.scrollBy({ top: d * innerHeight * .7, behavior: still ? 'auto' : 'smooth' })

  // —— 滚轮和触控板。松了手触控板还会自己溜一阵，那都算同一下；停过一会儿，或者已经慢下来又使劲，才算新的一下。
  // 看的是快慢：页面一卡，浏览器会把好几格并成一大格，光看一格多大会认错
  let heard = -1e9, dir = 0, run = 0, near = 0, sum = 0, least = 0, spent = false, inside = false
  const pace = {}, bulk = {}          // 快慢、一格多大，各记三样：现在、最高、从最高落下来以后的最低
  const start = d => { dir = d; run = sum = 0; least = 1e9; spent = false; inside = room(d); for (const m of [pace, bulk]) m.now = m.top = m.low = 0 }
  const track = (m, v, k) => { m.now += (v - m.now) * k; if (m.now >= m.top) m.top = m.low = m.now; else m.low = Math.min(m.low, m.now) }
  addEventListener('wheel', e => {
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
    if (blocked()) { e.preventDefault(); return }
    const dy = e.deltaY * (e.deltaMode ? 30 : 1), d = Math.sign(dy), size = Math.abs(dy), now = performance.now(), when = Math.abs(now - e.timeStamp) < 3000 ? e.timeStamp : now, gap = when - heard; if (!d) return
    heard = when; near = gap < 40 ? near + 1 : 0
    if (d !== dir || gap > 900 || size / gap < pace.now * .2 && gap > (pace.now > .3 ? 55 : 220)) start(d)          // 还溜得挺快，一下停住了，是手指又搭上来了
    track(pace, size / (run ? clamp(gap, 4, 900) : 16), run ? 1 - Math.exp(-gap / 45) : 1); track(bulk, size, run ? .35 : 1)
    if (pace.low < pace.top * .4 && pace.now > pace.low * 2 + .25 && bulk.now > bulk.low * 1.7) start(d)
    run++; sum += size; least = Math.min(least, size)
    if (inside) { if (!pages[at].el.contains(e.target)) { e.preventDefault(); pages[at].el.scrollTop += dy } return }
    e.preventDefault()
    if (spent || sum < (Number.isInteger(dy) ? 8 : 3)) return
    if (near > 1 && least < 40 || !trip && now - landed > 400) { spent = true; turn(d) }          // 手指推的，一格挨一格，从小到大
    else if (trip && (trip.d !== d || trip.u < .6)) turn(d)          // 鼠标一格一格滚的：正翻着就翻快点，刚落下那一会儿不接，免得手没停又翻走一页
  }, { passive: false })

  // —— 手指。竖着划过一小段就翻，一次只翻一页。正捏着那根杆的，要划得又直又长才算
  let touch = null
  const pinched = ({ target, clientX }) => { const b = target.closest('input'); if (!b) return false; const r = b.getBoundingClientRect(); return Math.abs(r.left + (b.value - b.min) / (b.max - b.min) * r.width - clientX) < 32 }
  addEventListener('touchstart', e => { touch = e.touches.length > 1 || blocked() ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY, up: room(-1), down: room(1), firm: pinched(e.touches[0]) } }, { passive: true })
  addEventListener('touchmove', e => {
    if (!touch || e.touches.length > 1) return
    const dx = e.touches[0].clientX - touch.x, dy = e.touches[0].clientY - touch.y
    if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy)) { touch = null; return }          // 横着的，是在拖那根杆
    if (Math.abs(dy) < (touch.firm ? 70 : 26) || touch.firm && Math.abs(dy) < Math.abs(dx) * 2.5) return
    const d = dy < 0 ? 1 : -1; if (!(d > 0 ? touch.down : touch.up)) turn(d)
    touch = null
  }, { passive: true })

  // —— 键盘。停在那根杆上的时候，左右键归它，上下键还是翻页
  const KEYS = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }
  addEventListener('keydown', e => {
    if (blocked() || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input') && /Left|Right|Home|End/.test(e.key)) return
    const space = e.key === ' ', d = space ? (e.shiftKey ? -1 : 1) : KEYS[e.key]
    if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); jump(e.key === 'End' ? last : 0); return }
    if (!d || space && e.target.closest('button, a, canvas')) return
    e.preventDefault()
    if (e.repeat || space && d > 0 && !trip && pages[at].act?.()) return
    room(d) ? inch(d) : turn(d)
  })
  arrow.addEventListener('click', () => room(1) ? inch(1) : turn(1))

  function jump(i) { i = clamp(i, 0, last); at = i; move(place(i)); land(i) }
  // 拖滚动条、页内查找、Tab 跳过去，都不归这儿管；等它停了，就近归到一页上
  addEventListener('scroll', () => { if (!trip && performance.now() - mine > 150) stray = performance.now() }, { passive: true })

  return {
    jump, turn, last,
    get at() { return at },
    get moving() { return !!trip },
    settle() { at = nearest(); move(place(at)); land(at) },
    fix() { if (!trip) move(place(at)) },
    step(dt) {
      const now = performance.now()
      if (trip) {
        trip.u = Math.min(1, trip.u + dt * 1000 / trip.ms * trip.speed)
        const v = 1 - (1 - trip.u) ** trip.bend; move(mix(trip.from, place(trip.i), v * v * (3 - 2 * v)))
        if (trip.u >= 1) { const { i, then } = trip; land(i); if (then) turn(then) }
      } else if (stray && now - stray > 240) { stray = 0; const i = nearest(); if (Math.abs(place(i) - scrollY) > 2) go(i, 500); else if (i !== at) land(i) }
      const p = pages[at]; arrow.classList.toggle('on', !trip && now - landed > 1200 && (room(1) || at < last && (!p.done || p.done())))
    },
  }
}
