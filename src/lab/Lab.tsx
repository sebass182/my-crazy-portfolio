import { useEffect, useRef, useState } from 'react'
import { gsap, SplitText, useGSAP } from '../lib/gsap'
import { magnetic } from '../lib/magnetic'
import { track } from '../lib/track'
import { useLang } from '../i18n/context'
import { useProjects } from '../i18n/data'
import { aboutEn } from '../i18n/content.en'
import { bio, columns, experience } from '../data/about'
import { others } from '../data/others'
import type { Project } from '../data/projects'
import { useMode } from '../mode/context'
import { createEngine, type Engine } from './engine'
import { Z, galaxyZ, hexRgb, initialState, planeZ, portraitZ, ringZ, times } from './layout'
import { labCopy } from './copy'
import './lab.css'

/* The lab: the same portfolio as one WebGL scene, flown through by the scroll. The page is a tall empty spacer; everything
   you see is pinned to the screen. Each frame the scroll position (eased) becomes a time on one master timeline, which
   moves the camera, morphs the particles and brings the words in and out. */

const base = import.meta.env.BASE_URL
const isLow = () => window.innerWidth < 800 || ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4

export default function Lab({ onOpen, paused }: { onOpen: (p: Project) => void; paused: boolean }) {
  const { lang, setLang, t } = useLang()
  const { setMode } = useMode()
  const projects = useProjects()
  const c = labCopy[lang]
  const about = lang === 'en' ? aboutEn : { bio, columns, experience }
  const other = lang === 'fr' ? 'en' : 'fr'
  const n = projects.length
  const tm = times(n)

  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLElement>(null)
  const pausedRef = useRef(paused)
  const jump = useRef<(time: number) => void>(() => {})
  const hoverRef = useRef<(on: boolean) => void>(() => {})
  const [pct, setPct] = useState(0)
  const [chapter, setChapter] = useState(0)

  useEffect(() => {
    pausedRef.current = paused
  }, [paused])

  useGSAP(
    (_, contextSafe) => {
      const el = root.current!
      const q = <T extends Element>(sel: string) => el.querySelector<T>(sel)!
      const qa = <T extends Element>(sel: string) => gsap.utils.toArray<T>(sel, el)
      const S = initialState()
      let engine: Engine | null = null
      let alive = true

      try {
        engine = createEngine({
          host: stage.current!,
          screens: projects.map((p) => `${base}cards/${p.slug}/screen.webp`),
          portrait: `${base}about/selfie.webp`,
          others: others.map((o) => ({ src: `${base}others/${o.f}`, w: o.w, h: o.h })),
          low: isLow(),
          onProgress: (a, b) => alive && setPct(Math.round((a / b) * 100)),
        })
      } catch {
        setMode('classic') // no WebGL after all: the classic site is the same content
        return
      }
      const eng = engine

      // ── The words, cut into letters / words once
      const heroChars = SplitText.create(qa('.lab-hero__title .ln'), { type: 'chars' }).chars
      const bioWords = SplitText.create(q('.lab-about__bio p'), { type: 'words' }).words
      const othersWords = SplitText.create(q('.lab-others__title'), { type: 'words' }).words
      const contactChars = SplitText.create(qa('.lab-contact__title .ln'), { type: 'chars' }).chars
      const flipIn = { yPercent: 70, rotateX: -80, opacity: 0, transformPerspective: 700 }
      const flipOut = { yPercent: -70, rotateX: 80, opacity: 0, transformPerspective: 700 }

      // ── The score. 1 unit of time = one screen of scroll (see layout.ts for the beats)
      const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } })
      const show = (target: Element, from: number, to?: number) => {
        tl.set(target, { visibility: 'visible' }, from)
        if (to !== undefined) tl.set(target, { visibility: 'hidden' }, to)
      }
      const colour = (bg: [number, number, number], ac: [number, number, number], at: number, duration = 0.4) =>
        tl.to(S, { bgR: bg[0], bgG: bg[1], bgB: bg[2], acR: ac[0], acG: ac[1], acB: ac[2], duration }, at)

      // camera: it eases in and out of every stop, so each one holds for a moment without any snapping
      const camAt = (i: number) => planeZ(i) + Z.focus
      tl.to(S, { camZ: camAt(0), duration: tm.focus(0) - 0.15, ease: 'power2.inOut' }, 0.15)
      for (let i = 1; i < n; i++) tl.to(S, { camZ: camAt(i), duration: tm.per, ease: 'power2.inOut' }, tm.focus(i - 1))
      tl.to(S, { camZ: portraitZ(n) + Z.aboutCam, duration: tm.bio + 0.2 - tm.focus(n - 1), ease: 'power2.inOut' }, tm.focus(n - 1))
      tl.to(S, { camZ: ringZ(n) + Z.ringCam, camY: 0.95, pitch: -0.09, duration: 0.8, ease: 'power2.inOut' }, tm.others - 0.2)
      tl.to(S, { camZ: galaxyZ(n) + Z.galaxyCam, camY: 0, pitch: 0, duration: 1.05, ease: 'power2.inOut' }, tm.contact - 0.45)

      // particles: blob → dust tunnel → portrait → dust → galaxy
      tl.to(S, { blob: 0, tunnel: 1, duration: 0.8 }, 0.25)
      tl.to(S, { tunnel: 0, portrait: 1, duration: 0.9, ease: 'power1.inOut' }, tm.about - 0.3)
      tl.to(S, { portraitRot: 0.28, duration: tm.others - tm.about }, tm.about)
      tl.to(S, { portraitDim: 0.13, duration: 0.3 }, tm.xp - 0.2)
      tl.to(S, { portrait: 0, tunnel: 1, duration: 0.6 }, tm.others - 0.3)
      tl.to(S, { ring: 1, duration: 0.5 }, tm.others + 0.05)
      tl.to(S, { ringRot: -Math.PI * 2 * 0.92, duration: tm.contact - tm.others + 0.3 }, tm.others - 0.15)
      tl.to(S, { ring: 0, duration: 0.4 }, tm.contact - 0.45)
      tl.to(S, { tunnel: 0, galaxy: 1, duration: 0.95 }, tm.contact - 0.5)

      // ground and glow colour: each project's own, darkened a little so its screen stays the brightest thing
      projects.forEach((p, i) => {
        const bg = hexRgb(p.bg).map((v) => v * 0.82) as [number, number, number]
        colour(bg, hexRgb(p.accent), i === 0 ? 0.55 : tm.focus(i) - tm.per * 0.55)
      })
      colour([0.035, 0.035, 0.05], [0.83, 0.78, 1], tm.about - 0.15)
      colour([0.03, 0.03, 0.045], [0.56, 0.96, 1], tm.others - 0.1)
      colour([0.045, 0.03, 0.075], [1, 0.8, 0.74], tm.contact - 0.35)

      // hero: the two lines slide apart and the letters fall out (the title blends with the scene: only its children animate)
      tl.to('.lab-hero__title .ln--a', { xPercent: -14, duration: 0.7 }, 0.04)
      tl.to('.lab-hero__title .ln--b', { xPercent: 14, duration: 0.7 }, 0.04)
      tl.to(heroChars, { ...flipOut, duration: 0.22, stagger: { amount: 0.2, from: 'center' }, ease: 'power2.in' }, 0.1)
      tl.to('.lab-hero__fade', { opacity: 0, y: -30, duration: 0.22 }, 0.05)
      tl.set('.lab-hero', { visibility: 'hidden' }, 0.6)

      // "Travaux sélectionnés" rushes past the camera
      const intro = q<HTMLElement>('.lab-works__intro')
      tl.fromTo(intro, { autoAlpha: 0, scale: 0.7 }, { autoAlpha: 1, scale: 1.1, duration: 0.32, ease: 'power1.out' }, 0.6)
      tl.to(intro, { autoAlpha: 0, scale: 2.6, duration: 0.3, ease: 'power2.in' }, 0.97)

      // projects
      qa<HTMLElement>('.lab-proj').forEach((a, i) => {
        const f = tm.focus(i)
        const chars = SplitText.create(a.querySelector('.lab-proj__name')!, { type: 'words,chars' }).chars
        const fx = a.querySelectorAll('.lab-proj__fx')
        show(a, f - 0.4, f + 0.5)
        tl.fromTo(chars, flipIn, { yPercent: 0, rotateX: 0, opacity: 1, duration: 0.2, stagger: { amount: 0.1 }, ease: 'power2.out' }, f - 0.4)
        tl.fromTo(fx, { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 0.16, stagger: 0.03, ease: 'power2.out' }, f - 0.3)
        tl.to(chars, { ...flipOut, duration: 0.17, stagger: { amount: 0.09 }, ease: 'power2.in' }, f + 0.22)
        tl.to(fx, { y: -26, opacity: 0, duration: 0.14, stagger: 0.02, ease: 'power2.in' }, f + 0.22)
      })

      // about, three beats: the bio lights up word by word, then the experience, then the toolkit
      const beat = (sel: string, from: number, to: number, build: (el: HTMLElement) => void) => {
        const b = q<HTMLElement>(sel)
        show(b, from - 0.1, to + 0.05)
        build(b)
        tl.to(b.querySelectorAll('.lab-fx'), { opacity: 0, y: -30, duration: 0.18, stagger: 0.01, ease: 'power2.in' }, to - 0.18)
      }
      beat('.lab-about__bio', tm.bio, tm.xp - 0.12, (b) => {
        tl.fromTo(b.querySelector('.lab-label'), { opacity: 0 }, { opacity: 1, duration: 0.15 }, tm.bio - 0.08)
        tl.fromTo(bioWords, { opacity: 0.1 }, { opacity: 1, duration: 0.12, stagger: { amount: 0.62 } }, tm.bio)
      })
      beat('.lab-about__xp', tm.xp, tm.kit - 0.12, (b) => {
        tl.fromTo(b.querySelectorAll('.lab-fx'), { opacity: 0, y: 34 }, { opacity: 1, y: 0, duration: 0.2, stagger: 0.045, ease: 'power2.out' }, tm.xp)
      })
      beat('.lab-about__kit', tm.kit, tm.others - 0.2, (b) => {
        tl.fromTo(b.querySelectorAll('.lab-fx'), { opacity: 0, y: 34 }, { opacity: 1, y: 0, duration: 0.2, stagger: 0.02, ease: 'power2.out' }, tm.kit)
      })

      // archive carousel
      const arch = q<HTMLElement>('.lab-others')
      show(arch, tm.others + 0.1, tm.contact - 0.3)
      tl.fromTo(othersWords, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.2, stagger: { amount: 0.25 }, ease: 'power2.out' }, tm.others + 0.12)
      tl.fromTo('.lab-others .lab-fx', { opacity: 0 }, { opacity: 1, duration: 0.2 }, tm.others + 0.3)
      tl.to([othersWords, '.lab-others .lab-fx'], { opacity: 0, duration: 0.16 }, tm.contact - 0.48)

      // contact
      const contact = q<HTMLElement>('.lab-contact')
      show(contact, tm.contact - 0.02)
      tl.fromTo(contactChars, flipIn, { yPercent: 0, rotateX: 0, opacity: 1, duration: 0.28, stagger: { amount: 0.24 }, ease: 'power2.out' }, tm.contact)
      tl.fromTo('.lab-contact .lab-fx', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.2, stagger: 0.05, ease: 'power2.out' }, tm.contact + 0.3)
      tl.to({}, { duration: 0.001 }, tm.total - 0.001) // the timeline is exactly as long as the scroll

      // ── Intro (plays once, on its own clock): loader lifts, the blob blooms, the name falls in
      gsap.set(heroChars, flipIn)
      gsap.set('.lab-hero__fade', { opacity: 0, y: 20 })
      gsap.set('.lab__bar', { autoAlpha: 0, y: -16 })
      eng.ready.then(() => {
        if (!alive) return
        gsap
          .timeline()
          .to('.lab__loader', { yPercent: -100, duration: 0.9, ease: 'expo.inOut' }, 0.15)
          .set('.lab__loader', { display: 'none' })
          .to(S, { intro: 1, duration: 2.6, ease: 'expo.out' }, 0.45)
          .to(heroChars, { yPercent: 0, rotateX: 0, opacity: 1, duration: 1.1, stagger: 0.035, ease: 'expo.out' }, 0.75)
          .to('.lab-hero__fade', { opacity: 1, y: 0, duration: 0.9, stagger: 0.1, ease: 'power3.out' }, 1.25)
          .to('.lab__bar', { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out' }, 1.1)
      })

      // ── The loop: scroll → eased time → timeline + scene
      const range = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      let cur = window.scrollY / range()
      let vel = 0
      let lastChapter = -1
      let lastFront = -1
      let held = false // dev: a seek() froze the loop on one moment
      const stops = [0, tm.works - 0.45, tm.about, tm.others, tm.contact - 0.25]
      const rail = q<HTMLElement>('.lab__rail')
      const stageEl = stage.current!
      const count = q<HTMLElement>('.lab__count')
      const frontName = q<HTMLElement>('.lab-others__name')

      const tick = (time: number, deltaMs: number) => {
        if (pausedRef.current || held) return
        const dt = Math.min(0.05, Math.max(0.001, deltaMs / 1000))
        const goal = window.scrollY / range()
        const prev = cur
        cur += (goal - cur) * (1 - Math.exp(-dt * 5.5))
        if (Math.abs(goal - cur) < 0.00002) cur = goal
        vel += (((cur - prev) * tm.total) / dt - vel) * (1 - Math.exp(-dt * 9))
        tl.progress(Math.min(0.99999, Math.max(0, cur)))
        eng.frame(time, dt, vel, S)

        rail.style.transform = `scaleX(${cur.toFixed(4)})`
        stageEl.style.setProperty('--v', (Math.max(-1.5, Math.min(1.5, vel)) * -4).toFixed(2) + 'deg') // the big titles lean with the scroll
        count.textContent = String(Math.round(cur * 100)).padStart(3, '0')
        const now = cur * tm.total
        let ch = 0
        for (let i = 0; i < stops.length; i++) if (now >= stops[i] - 0.05) ch = i
        if (ch !== lastChapter) setChapter((lastChapter = ch))
        const front = eng.front()
        if (front !== lastFront) frontName.textContent = others[(lastFront = front)].name
      }
      gsap.ticker.add(tick)

      // dev only: draw one exact moment of the score without waiting for frames (the preview pane throttles them)
      if (import.meta.env.DEV) {
        ;(window as unknown as { __lab?: unknown }).__lab = {
          tm,
          S,
          // run the real loop by hand: n frames of ms each, from wherever the page is scrolled to
          step: (frames = 90, ms = 16) => {
            gsap.globalTimeline.getChildren(false, false, true).forEach((t) => t !== tl && t.progress(1))
            S.intro = 1
            held = false
            for (let i = 0; i < frames; i++) tick(performance.now() / 1000 + (i * ms) / 1000, ms)
            return { cur, vel }
          },
          seek: (time: number, v = 0) => {
            gsap.globalTimeline.getChildren(false, false, true).forEach((t) => t !== tl && t.progress(1))
            S.intro = 1
            held = true
            cur = time / tm.total
            tl.progress(Math.min(0.99999, cur))
            eng.frame(performance.now() / 1000, 0.016, v, S)
            const front = eng.front()
            frontName.textContent = others[front].name
          },
        }
      }

      const onResize = () => eng.resize()
      window.addEventListener('resize', onResize)
      hoverRef.current = (on) => {
        eng.hover(on)
        el.classList.toggle('is-peek', on) // the name fades so the screen under the pointer can be seen
      }
      jump.current = (time) => window.scrollTo({ top: (time / tm.total) * range(), behavior: 'smooth' })
      const unMagnet = magnetic(qa<HTMLElement>('.lab-magnetic'), contextSafe!, 0.3)

      return () => {
        alive = false
        gsap.ticker.remove(tick)
        window.removeEventListener('resize', onResize)
        unMagnet()
        eng.dispose()
      }
    },
    { scope: root, dependencies: [] },
  )

  const stops = [0, tm.focus(0), tm.bio + 0.7, tm.others + 0.9, tm.total]
  const open = (p: Project) => {
    track('lab-open-' + p.slug)
    onOpen(p)
  }

  return (
    <div className="lab" ref={root}>
      <header className="lab__bar">
        <button className="lab__brand" type="button" onClick={() => jump.current(0)} aria-label={t.homeAria}>
          <b>SL</b>
          <span>Sébastien Lemyre</span>
        </button>
        <span className="lab__progress" aria-hidden="true">
          <span className="lab__count">000</span> / 100
        </span>
        <span className="lab__tools">
          <button className="lab-pill lab-pill--mode" type="button" aria-label={c.toClassicAria} onClick={() => setMode('classic')}>
            <i aria-hidden="true" />
            {c.toClassic}
          </button>
          <button className="lab-pill" type="button" lang={other} aria-label={t.switchAria} onClick={() => setLang(other)}>
            {other}
          </button>
        </span>
      </header>

      <main className="lab__stage" ref={stage}>
        <section className="lab-hero">
          <p className="lab-label lab-hero__kicker lab-hero__fade">{c.kicker}</p>
          <h1 className="lab-hero__title" aria-label="Sébastien Lemyre">
            <span className="ln ln--a" aria-hidden="true">
              Sébastien
            </span>
            <span className="ln ln--b" aria-hidden="true">
              Lemyre
            </span>
          </h1>
          <div className="lab-hero__meta">
            <p className="lab-hero__lede lab-hero__fade">
              <strong>{t.heroLedeStrong}</strong>
              {t.heroLede}
            </p>
            <span className="lab-label lab-hero__cue lab-hero__fade" aria-hidden="true">
              {c.scroll}
              <i />
            </span>
          </div>
        </section>

        <section className="lab-works" aria-label={c.chapters[1]}>
          <p className="lab-works__intro" aria-hidden="true">
            <span>{c.workA}</span>
            <em>{c.workB}</em>
            <small className="lab-label">
              {String(n).padStart(2, '0')} {c.projects}
            </small>
          </p>
          {projects.map((p) => (
            <article className="lab-proj" key={p.slug} style={{ ['--accent' as string]: p.accent }}>
              <p className="lab-proj__top lab-proj__fx">
                <em>{p.n}</em>
                <span className="lab-label">/ {String(n).padStart(2, '0')}</span>
              </p>
              <h2 className={p.name.length > 12 ? 'lab-proj__name is-long' : 'lab-proj__name'}>{p.name}</h2>
              <div className="lab-proj__foot">
                <div>
                  <p className="lab-label lab-proj__tags lab-proj__fx">{p.tags}</p>
                  <p className="lab-proj__sum lab-proj__fx">{p.summary}</p>
                </div>
                <button className="lab-pill lab-pill--cta lab-proj__fx" type="button" onClick={() => open(p)} aria-label={t.cardAria(p.name)}>
                  {c.viewCase} <span aria-hidden="true">→</span>
                </button>
              </div>
              <button className="lab-proj__hit" type="button" tabIndex={-1} aria-hidden="true" data-cursor={t.cardCursor} onClick={() => open(p)} onPointerEnter={() => hoverRef.current(true)} onPointerLeave={() => hoverRef.current(false)} />
            </article>
          ))}
        </section>

        <section className="lab-about" aria-label={c.chapters[2]}>
          <div className="lab-about__bio">
            <span className="lab-label lab-fx">{c.aboutLabel}</span>
            <p className="lab-fx">{about.bio}</p>
          </div>
          <div className="lab-about__xp">
            <span className="lab-label lab-fx">{c.xpLabel}</span>
            <ul>
              {about.experience.map((e) => (
                <li className="lab-fx" key={e.years}>
                  <span className="lab-label">{e.years}</span>
                  <b>{e.company}</b>
                  <span>{e.role}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="lab-about__kit">
            <span className="lab-label lab-fx">{c.kitLabel}</span>
            <div className="lab-about__cols">
              {about.columns.map((col) => (
                <div key={col.title}>
                  <h3 className="lab-fx">{col.title}</h3>
                  <ul>
                    {col.items.map((it) => (
                      <li className="lab-fx" key={it}>
                        {it}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="lab-others" aria-label={c.chapters[3]}>
          <h2 className="lab-others__title">{t.othersTitle}</h2>
          <p className="lab-others__meta lab-fx">
            <span className="lab-label">
              {c.archiveLabel} — {others.length} {c.projects}
            </span>
            <span className="lab-others__name" aria-hidden="true" />
          </p>
        </section>

        <section className="lab-contact" aria-label={c.chapters[4]}>
          <h2 className="lab-contact__title" aria-label={`${c.contactA} ${c.contactB}`}>
            <span className="ln ln--a" aria-hidden="true">
              {c.contactA}
            </span>
            <span className="ln ln--b" aria-hidden="true">
              {c.contactB}
            </span>
          </h2>
          <p className="lab-fx">
            <a className="lab-contact__mail lab-magnetic" href="mailto:sebasslemyre@gmail.com">
              sebasslemyre@gmail.com
            </a>
          </p>
          <div className="lab-contact__links lab-fx">
            <a className="lab-pill lab-pill--cta lab-magnetic" href="https://www.linkedin.com/in/sebastien-lemyre/" target="_blank" rel="noopener noreferrer" aria-label={t.linkedinAria}>
              LinkedIn
            </a>
            <a className="lab-pill lab-pill--cta lab-magnetic" href={t.cvHref} onClick={() => track('click-cv')}>
              {t.cvLabel}
            </a>
            <a className="lab-pill lab-pill--cta lab-magnetic" href={t.charlevoixHref} target="_blank" rel="noopener" aria-label={t.charlevoixAria}>
              Tout Charlevoix
            </a>
          </div>
          <p className="lab-label lab-contact__foot lab-fx">
            <span>{t.footerLabel}</span>
            <span>{t.location}</span>
            <span>{c.made}</span>
          </p>
        </section>
      </main>

      <nav className="lab__chapters" aria-label={c.chaptersAria}>
        {c.chapters.map((name, i) => (
          <button key={name} type="button" className={i === chapter ? 'is-on' : undefined} aria-current={i === chapter ? 'step' : undefined} onClick={() => jump.current(stops[i])}>
            <span>{name}</span>
            <i aria-hidden="true" />
          </button>
        ))}
      </nav>
      <div className="lab__rail" aria-hidden="true" />

      <div className="lab__loader" role="status" aria-label={c.loader}>
        <span className="lab-label">{c.loader}</span>
        <b>{String(pct).padStart(3, '0')}</b>
      </div>

      <div className="lab__spacer" style={{ height: `${(tm.total + 1) * 100}vh` }} aria-hidden="true" />
    </div>
  )
}
