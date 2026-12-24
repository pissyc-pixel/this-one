// 一下翻一页；照着滚到的位置，一段一段地演

import * as stage from './stage.js'
import * as sound from './sound.js'
import { want, cut, still, breakable, measured } from './app.js'
import { pager } from './pager.js'
import shore from './scenes/shore.js'
import cove from './scenes/cove.js'
import poster from './scenes/poster.js'
import mouth from './scenes/mouth.js'
import night from './scenes/night.js'
import school from './scenes/school.js'
import pond from './scenes/pond.js'

const scenes = Object.entries({ shore, cove, poster, mouth, night, school, pond }).map(([id, make]) => { const el = document.getElementById(id); return { id, el, on: el.classList.contains('on-stage'), ...make(el) } })
const button = document.getElementById('sound')
breakable(document.querySelector('main'))
const me = document.querySelector('#me .stay'), look = document.getElementById('look'); measured(me)
const book = pager([...scenes.flatMap(s => s.pages), { el: me, ms: 1300 }], () => stage.view.h, () => look.open)
document.querySelector('nav a').addEventListener('click', e => { e.preventDefault(); book.jump(book.last) })

button.addEventListener('click', () => sound.state.on ? sound.mute() : sound.wake())
addEventListener('sound', () => { button.textContent = sound.state.on ? '关声音' : '开声音'; button.ariaPressed = sound.state.on })

// 快翻到了再去下那一段的照片
const soon = new IntersectionObserver(list => { for (const { target, isIntersecting } of list) if (isIntersecting) { const s = scenes.find(s => s.el === target); soon.unobserve(target); s.more?.() } }, { rootMargin: '250% 0px' })
for (const s of scenes) soon.observe(s.el)

let width = 0, height = 0, page = 0          // 画布多宽多高，一页实际多高
function measure() {
  stage.resize()
  if (stage.view.w === width && stage.view.h === height && me.offsetHeight === page) return
  width = stage.view.w; height = stage.view.h; page = me.offsetHeight
  for (const s of scenes) s.resize?.()
  book.fix()
}
addEventListener('resize', measure)

const heard = {}
let last = 0, first = 0, slow = 0, count = 0
function frame(ms) {
  requestAnimationFrame(frame)
  if (still && ms - last < 160) return
  const real = ms - last, dt = Math.min(still ? .3 : .05, real / 1000), t = ms / 1000; last = ms; first ||= performance.now()
  book.step(dt)
  for (const k in want) want[k] = 0
  cut.now = false
  const h = stage.view.h, low = me.offsetHeight, live = scenes.map(s => { const r = s.el.getBoundingClientRect(); return { s, r, y: -r.top / h, seen: r.bottom > 0 && r.top < low - 1 } })          // 画布比手机上看得见的高一截，藏在地址栏底下的不算看见
  const any = live.some(l => l.seen && l.s.on)
  stage.canvas.style.visibility = any ? 'visible' : 'hidden'
  if (any) stage.begin()
  for (const l of live) l.s.frame?.({ t, dt, first, ...l })
  for (const k of ['sea', 'cove', 'leaves', 'night']) { const v = want[k] || 0; if (Math.abs(v - (heard[k] ?? 0)) > .015 || (v === 0 && heard[k])) { sound.bed(k, v, cut.now ? .012 : 1.1); heard[k] = v } }

  // 机器跟不上，就少画一点像素
  if (any && document.visibilityState === 'visible' && real < 200) { slow += real; if (++count === 50) { const each = slow / count; slow = count = 0; if (each > 22 && stage.view.scale > .5) { stage.view.scale *= .8; stage.resize() } } }
}

measure()
await scenes[0].ready()
book.settle()
requestAnimationFrame(frame)
document.documentElement.classList.add('ready')
