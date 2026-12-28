import { useRef, type CSSProperties } from 'react'
import { gsap, ScrollTrigger, SplitText, prefersReducedMotion, useGSAP } from '../lib/gsap'
import type { CaseData, CaseLayer } from '../data/cases'
import type { Project } from '../data/projects'
import { useLang } from '../i18n/context'

/* A case study built the way the Holo MD page is, from the Figma deck:
     the laptop → À propos (the paragraph and the photo, the three goals floating over it) → the three objective
     slides (or more, one per topic), rebuilt layer by layer, as cards that stack.
   Everything comes from src/data/cases.ts (itself built from the deck: each module of each slide is its own image,
   placed where the deck puts it). Same grid, type scale and holo.css as the Holo MD page. */

const base = import.meta.env.BASE_URL

function Pic({ data, f, iw, ih, alt = '', lazy = false, className, style }: { data?: CaseData; f: string; iw: number; ih: number; alt?: string; lazy?: boolean; className?: string; style?: CSSProperties }) {
  // the real size is always given, so the browser reserves the space before the file arrives
  const src = data ? `${base}${data.base}${f}` : `${base}${f}`
  return <img className={className} style={style} src={src} width={iw} height={ih} alt={alt} loading={lazy ? 'lazy' : undefined} decoding="async" draggable={false} />
}

// a silent film of the same view, laid over its picture: the picture stays underneath (it is what shows while the film
// loads, and for anyone who asked for less motion). Nothing is fetched until the slide is in front: see "films" below.
function Film({ data, v, className = 'hl__v', style }: { data: CaseData; v: string; className?: string; style?: CSSProperties }) {
  return <video className={className} style={style} src={`${base}${data.base}${v}`} muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} onPlaying={(e) => e.currentTarget.classList.add('is-on')} />
}
const onPhone = ([x, y, w, h, r]: [number, number, number, number, number]): CSSProperties => ({ inset: 'auto', left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, borderRadius: `${r}% / ${(r * w) / h / 2.09}%` })

const place = (l: Pick<CaseLayer, 'x' | 'y' | 'w'>): CSSProperties => ({ left: `${l.x}%`, top: `${l.y}%`, width: `${l.w}%` })
// where a module runs off the slide its edge stays square (the deck crops it there); everywhere else it is rounded.
// A module that starts left of its panel crosses onto the cream copy panel: on a wide screen that edge is a real one (ov-l → rounded again)
const cuts = (l: CaseLayer) => (l.cut ? ' ' + [...l.cut].map((c) => `cut-${c}`).join(' ') : '') + (l.x < 0 ? ' ov-l' : '')
const crossesOver = (layers: CaseLayer[]) => layers.some((l) => l.kind !== 'bg' && l.x < 0)

// the laptop of every hero slide: same image, same spot (x, y, w in % of the slide)
const LAPTOP = { f: 'cases/_shared/laptop.webp', iw: 2400, ih: 1500, x: 11.7, y: 7.4, w: 76.7 }

export default function CaseStudy({ project, data }: { project: Project; data: CaseData }) {
  const { t } = useLang()
  const root = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      if (prefersReducedMotion()) return // static: everything simply sits there

      const el = root.current!
      const scroller = el.closest<HTMLElement>('.pv__scroll')
      if (!scroller) return

      const q = <T extends Element>(sel: string) => el.querySelector<T>(sel)!
      const all = <T extends Element>(sel: string, from: ParentNode = el) => gsap.utils.toArray<T>(sel, from)
      // Plays when the trigger scrolls into view from EITHER direction and rewinds when it leaves,
      // so the animation can be watched again on the way back up. Sticky triggers (the stacking cards) stay on screen
      // while "scrolled past", so they only rewind when you go back above their start.
      const view = (trigger: Element, start = 'top 85%', sticky = false) => ({
        trigger,
        scroller,
        start,
        end: 'bottom top',
        toggleActions: sticky ? 'play none none reverse' : 'play reverse play reverse',
      })
      const rise = (targets: gsap.TweenTarget, trigger: Element, start?: string, extra: gsap.TweenVars = {}, sticky = false) =>
        gsap.from(targets, { y: 28, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08, scrollTrigger: view(trigger, start, sticky), ...extra })
      const phone = window.matchMedia('(max-width: 800px)').matches

      /* À propos: the paragraph reads in line by line, the photo opens, the goals settle over it and drift at their own pace */
      SplitText.create('.hc-lead', {
        type: 'lines',
        mask: 'lines',
        autoSplit: true,
        onSplit: (self) => gsap.from(self.lines, { yPercent: 110, duration: 1, stagger: 0.08, ease: 'expo.out', scrollTrigger: view(q('.hc-intro'), 'top 78%') }),
      })
      gsap.fromTo(
        q('.hc-photo__frame'),
        { clipPath: 'inset(0 0 100% 0)' },
        { clipPath: 'inset(0 0 0% 0)', duration: 1.2, ease: 'expo.out', scrollTrigger: view(q('.hc-photo'), 'top 88%') },
      )
      const chips = all<HTMLElement>('.hl--chip')
      gsap.from(chips, { opacity: 0, y: 26, scale: 0.94, duration: 1.1, ease: 'expo.out', stagger: 0.14, delay: 0.25, scrollTrigger: view(q('.hc-photo'), 'top 78%') })
      chips.forEach((c) => {
        const d = Number(c.dataset.depth)
        const amp = phone ? 12 : 22
        gsap.fromTo(c.querySelector('.hl__s'), { y: d * amp }, { y: -d * amp, ease: 'none', scrollTrigger: { trigger: q('.hc-intro'), scroller, start: 'top bottom', end: 'bottom top', scrub: true } })
      })

      /* The three objective slides are the stacking cards: each one is sticky, the next slides over it while the
         covered slide steps back (scale + a shade towards the page's own ground). Each one parks centred in the window. */
      const stack = all<HTMLElement>('.hc-slide--card')
      // Every card parks vertically centred in the window, whatever its size (a card taller than the window parks at 12px from the
      // top instead). A sticky offset is measured inside the scroller's own top padding, so that padding is taken off.
      const park = () => {
        const pad = parseFloat(getComputedStyle(scroller).paddingTop) || 0
        stack.forEach((li) => li.style.setProperty('top', `${Math.max(12, (scroller.clientHeight - li.offsetHeight) / 2) - pad}px`))
      }
      park()
      ScrollTrigger.addEventListener('refreshInit', park)
      stack.forEach((li, i) => {
        const next = stack[i + 1]
        if (!next) return
        const cover = { trigger: next, scroller, start: 'top bottom', end: () => `top ${parseFloat(next.style.top) || 0}px`, scrub: true, invalidateOnRefresh: true }
        gsap.to(li, { scale: 0.93, ease: 'none', scrollTrigger: cover })
        gsap.to(li.querySelector('.hc-slide__shade'), { opacity: 0.66, ease: 'none', scrollTrigger: cover })
      })

      /* films: a card's films play while it is the one in front, and stop as soon as the next card has covered it */
      const films = (box: Element, trigger: Element, next?: HTMLElement) => {
        const vids = all<HTMLVideoElement>('video', box)
        if (!vids.length) return
        ScrollTrigger.create({
          trigger,
          scroller,
          start: 'top bottom',
          endTrigger: next ?? trigger,
          end: next ? () => `top ${(parseFloat(next.style.top) || 0) + (parseFloat(getComputedStyle(scroller).paddingTop) || 0) + 60}px` : 'bottom top',
          onToggle: (self) => vids.forEach((v) => (self.isActive ? void v.play().catch(() => {}) : v.pause())),
        })
      }
      films(q('.hc-slide--hero'), q('.hc-slide--hero'))
      films(q('.hc-intro'), q('.hc-intro'))
      stack.forEach((li, i) => films(li, li, stack[i + 1]))

      /* The slides (the laptop first, then the three objective slides).
         Three independent channels per layer so the effects never fight each other:
           .hl     → entrance (opacity, scale) + pointer parallax (x, y)
           .hl__s  → scroll parallax (y)
           img     → hover lift (CSS)
         The full-panel grounds (.hl--bg) stay put: they are what the modules float over. */
      const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches
      const cleanups: Array<() => void> = []

      all<HTMLElement>('.hc-slide').forEach((slide) => {
        const stage = slide.querySelector<HTMLElement>('.hc-slide__stage')!
        const layers = all<HTMLElement>('.hl:not(.hl--bg)', stage)
        const copy = slide.querySelector('.hc-slide__copy')
        const sticky = slide.classList.contains('hc-slide--card') // a parked card is still on screen once "scrolled past"

        if (copy) rise(copy.children, slide, 'top 78%', {}, sticky)

        // entrance: the layers settle in one after another, back to front
        gsap.from(layers, {
          opacity: 0,
          scale: 0.92,
          duration: 1.2,
          ease: 'expo.out',
          stagger: 0.09,
          scrollTrigger: view(slide, 'top 72%', sticky),
        })

        // scroll parallax: the deeper the layer, the further it travels
        const amp = phone ? 22 : 38
        layers.forEach((l) => {
          const d = Number(l.dataset.depth)
          gsap.fromTo(
            l.querySelector('.hl__s'),
            { y: d * amp },
            { y: -d * amp, ease: 'none', scrollTrigger: { trigger: slide, scroller, start: 'top bottom', end: 'bottom top', scrub: true } },
          )
        })

        // pointer parallax + a soft spotlight that follows the cursor (mouse only)
        if (fine) {
          const movers = layers.map((l) => ({
            d: Number(l.dataset.depth),
            x: gsap.quickTo(l, 'x', { duration: 0.9, ease: 'power3.out' }),
            y: gsap.quickTo(l, 'y', { duration: 0.9, ease: 'power3.out' }),
          }))
          let raf = 0
          const onMove = (e: PointerEvent) => {
            const r = stage.getBoundingClientRect()
            const nx = (e.clientX - r.left) / r.width - 0.5
            const ny = (e.clientY - r.top) / r.height - 0.5
            movers.forEach((m) => {
              m.x(-nx * m.d * 26)
              m.y(-ny * m.d * 26)
            })
            if (!raf)
              raf = requestAnimationFrame(() => {
                raf = 0
                stage.style.setProperty('--mx', `${(nx + 0.5) * 100}%`)
                stage.style.setProperty('--my', `${(ny + 0.5) * 100}%`)
              })
          }
          const onLeave = () => {
            movers.forEach((m) => (m.x(0), m.y(0)))
          }
          stage.addEventListener('pointermove', onMove)
          stage.addEventListener('pointerleave', onLeave)
          cleanups.push(() => {
            stage.removeEventListener('pointermove', onMove)
            stage.removeEventListener('pointerleave', onLeave)
            cancelAnimationFrame(raf)
          })
        }
      })

      // The context photo is the one picture in the page's flow (every other picture sits in a box of known size):
      // once it is decoded — and the fonts are in, since text can re-wrap — measure every trigger once more.
      let alive = true
      Promise.all([...el.querySelectorAll('.hc-photo img')].map((img) => (img as HTMLImageElement).decode().catch(() => {})).concat(document.fonts?.ready.then(() => {}) ?? [])).then(
        () => alive && ScrollTrigger.refresh(),
      )
      return () => {
        alive = false
        ScrollTrigger.removeEventListener('refreshInit', park)
        cleanups.forEach((fn) => fn())
      }
    },
    { scope: root },
  )

  const { hero, intro } = data

  return (
    <div className="hc hc--x" ref={root}>
      {/* the laptop: the project's screen inside the deck's MacBook, on the same cream */}
      <section className="hc-slide hc-slide--hero" aria-label={t.mainMockup(project.name)}>
        <div className="hc-slide__stage" style={{ ['--stage' as string]: '#f7f6f2' }}>
          <div className="hl hl--device" data-depth={0.9} style={place(LAPTOP)}>
            <div className="hl__s">
              <div className="dev">
                <Pic data={data} f={hero.f} iw={hero.iw} ih={hero.ih} alt={hero.alt} className="dev__screen" style={{ left: `${hero.x}%`, top: `${hero.y}%`, width: `${hero.w}%` }} />
                {hero.v && <Film data={data} v={hero.v} className="dev__screen hl__v" style={{ inset: 'auto', left: `${hero.x}%`, top: `${hero.y}%`, width: `${hero.w}%`, height: 'auto', aspectRatio: `${hero.iw} / ${hero.ih}` }} />}
                <Pic f={LAPTOP.f} iw={LAPTOP.iw} ih={LAPTOP.ih} className="dev__laptop" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* À propos, as on the Holo MD page: the paragraph and the photo — and the three goals floating over the photo, as on the deck */}
      <section className="hc-intro" aria-label={t.contextAria}>
        <div>
          <span className="hc-eyebrow">{t.aboutEyebrow}</span>
          <p className="hc-lead">{intro.lead}</p>
        </div>
        <figure className="hc-photo" style={{ ['--chip' as string]: project.bg }}>
          <div className="hc-photo__frame">
            <Pic data={data} f={intro.photo.f} iw={intro.photo.iw} ih={intro.photo.ih} alt={intro.photo.alt} />
            {intro.photo.v && <Film data={data} v={intro.photo.v} />}
          </div>
          <ol className="chips" aria-label={t.goalsAria}>
            {intro.chips.map((c, i) => (
              <li className="hl hl--chip" key={c.n} data-depth={1 + i * 0.35} style={{ top: `${c.y}%`, width: `${c.w}%`, zIndex: 3 + i, ['--x' as string]: c.x, ['--h' as string]: c.h }}>
                <div className="hl__s">
                  <div className="chip">
                    <span className="chip__n" aria-hidden="true">
                      {c.n}
                    </span>
                    <span className="chip__t">{c.text}</span>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </figure>
      </section>

      {/* 01 · 02 · 03 — the three objective slides, rebuilt; they are the cards that stack */}
      <div className="hc-stack" style={{ ['--shade' as string]: project.bg }}>
        {data.slides.map((s, si) => (
          <section className={`hc-slide hc-slide--card${s.bleed || crossesOver(s.layers) ? ' hc-slide--bleed' : ''}`} key={s.n} aria-labelledby={`hc-s${si}-title`}>
            <div className="hc-slide__copy">
              <span className="hc-slide__n">{s.n}</span>
              <div>
                <h3 id={`hc-s${si}-title`}>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </div>
            <div className="hc-slide__stage" style={{ ['--stage' as string]: s.stage }}>
              {s.layers.map((l) => (
                <div
                  className={`hl hl--${l.kind}${cuts(l)}`}
                  key={l.f}
                  data-depth={l.d}
                  style={l.kind === 'bg' ? { zIndex: 0 } : { ...place(l), zIndex: l.z, ...(l.px !== undefined && { ['--px' as string]: l.px }) }}
                  aria-hidden={l.alt ? undefined : true}
                >
                  <div className="hl__s">
                    <Pic data={data} f={l.f} iw={l.iw} ih={l.ih} alt={l.alt} lazy />
                    {l.v && <Film data={data} v={l.v} style={l.vb && onPhone(l.vb)} />}
                  </div>
                </div>
              ))}
            </div>
            <i className="hc-slide__shade" />
          </section>
        ))}
      </div>
    </div>
  )
}
