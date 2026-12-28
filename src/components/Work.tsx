import { useRef } from 'react'
import { gsap, ScrollTrigger, prefersReducedMotion, useGSAP } from '../lib/gsap'
import type { Project } from '../data/projects'
import { useProjects } from '../i18n/data'
import { useLang } from '../i18n/context'
import { jumpTo } from '../lib/jump'
import Scene from './Scenes'

const INK = '#0a0a0f'

// How small and how dim a card gets when it is far from the centre of the screen (the centred one is 1 / 1)
const FOCUS = { scale: 0.78, opacity: 0.7 }

// Keep in sync with the desktop block in index.css: only there does the section pin and slide sideways.
const DESKTOP = '(min-width: 801px) and (prefers-reduced-motion: no-preference)'
const STACKED = '(max-width: 800px), (prefers-reduced-motion: reduce)'

export default function Work({ onOpen, paused }: { onOpen: (p: Project) => void; paused: boolean }) {
  const projects = useProjects()
  const { t } = useLang()
  const root = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const section = root.current!
      const q = <T extends Element>(sel: string) => section.querySelector<T>(sel)!
      const cards = gsap.utils.toArray<HTMLElement>('.card', section)
      const total = String(projects.length).padStart(2, '0')

      // The section background takes on the colour of the project on screen
      const paintTo = (duration: number) => (color: string) =>
        gsap.to(section, { backgroundColor: color, duration, ease: 'power2.out', overwrite: 'auto' })

      const mm = gsap.matchMedia()

      // ── Desktop: pinned horizontal slider, one colour per client ──────────────────────────────
      mm.add(DESKTOP, () => {
        const track = q<HTMLElement>('.work__track')
        const counter = q('.work__count')
        const setBar = gsap.quickSetter(q('.work__bar'), 'scaleX') as (v: number) => void
        const paint = paintTo(0.7)
        const distance = () => track.scrollWidth - window.innerWidth

        const scroll = gsap.to(track, {
          x: () => -distance(),
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            pin: true,
            scrub: 1,
            start: 'top top',
            end: () => `+=${distance()}`,
            invalidateOnRefresh: true,
            onUpdate: (self) => setBar(self.progress),
          },
        })

        const stops: [Element, string][] = [
          [q('.work__intro'), INK],
          ...cards.map((c, i): [Element, string] => [c, projects[i].bg]),
        ]
        stops.forEach(([el, color], i) =>
          ScrollTrigger.create({
            trigger: el,
            containerAnimation: scroll,
            start: 'left 65%',
            end: 'right 35%',
            onToggle: (self) => {
              if (!self.isActive) return
              paint(color)
              counter.textContent = `${String(i).padStart(2, '0')} / ${total}`
            },
          }),
        )

        cards.forEach((card) => {
          // Caption slides up as each card arrives
          gsap.from(card.querySelectorAll('.card__meta > *'), {
            y: 40,
            opacity: 0,
            stagger: 0.08,
            ease: 'power3.out',
            scrollTrigger: { trigger: card, containerAnimation: scroll, start: 'left 85%', end: 'right left', toggleActions: 'play reverse play reverse' },
          })

          // Focus: the card in the middle of the screen is the biggest and brightest, the ones either side shrink and dim.
          // Scrubbed along the slider itself, from the card entering on the right to leaving on the left — its midpoint is
          // exactly "centred" — so it swells in, peaks softly (sine ease, no kink) and fades back out as it goes.
          gsap
            .timeline({
              scrollTrigger: { trigger: card, containerAnimation: scroll, start: 'left right', end: 'right left', scrub: true },
            })
            .fromTo(card, { scale: FOCUS.scale, opacity: FOCUS.opacity }, { scale: 1, opacity: 1, ease: 'sine.out' })
            .to(card, { scale: FOCUS.scale, opacity: FOCUS.opacity, ease: 'sine.in' })
        })
      })

      // ── Phones, tablets, reduced motion: stacked cards, colour follows the scroll ──────────────
      mm.add(STACKED, () => {
        const reduce = prefersReducedMotion()
        const paint = paintTo(reduce ? 0 : 0.7)

        ScrollTrigger.create({
          trigger: q('.work__intro'),
          start: 'top 60%',
          end: 'bottom 40%',
          onToggle: (self) => self.isActive && paint(INK),
        })

        cards.forEach((card, i) => {
          ScrollTrigger.create({
            trigger: card,
            start: 'top 55%',
            end: 'bottom 45%',
            onToggle: (self) => self.isActive && paint(projects[i].bg),
          })

          if (reduce) return // content stays put; only the background colour changes

          // Frame wipes open, caption slides up (the picture itself stays at its true size — no zoom)
          gsap.fromTo(
            card.querySelector('.card__frame'),
            { clipPath: 'inset(0 0 100% 0)' },
            {
              clipPath: 'inset(0 0 0% 0)',
              duration: 1.2,
              ease: 'expo.out',
              scrollTrigger: { trigger: card, start: 'top 88%', end: 'bottom top', toggleActions: 'play reverse play reverse' },
            },
          )
          gsap.from(card.querySelectorAll('.card__meta > *'), {
            y: 40,
            opacity: 0,
            duration: 0.9,
            stagger: 0.08,
            ease: 'power3.out',
            scrollTrigger: { trigger: card, start: 'top 75%', end: 'bottom top', toggleActions: 'play reverse play reverse' },
          })
        })

        if (reduce) return
        gsap.from(q('.work__intro').children, {
          y: 50,
          opacity: 0,
          duration: 1,
          stagger: 0.12,
          ease: 'power3.out',
          scrollTrigger: { trigger: q('.work__intro'), start: 'top 85%', end: 'bottom top', toggleActions: 'play reverse play reverse' },
        })
      })

      return () => mm.revert()
    },
    { scope: root },
  )

  return (
    <section className="work" ref={root} id="work" data-nav="dark" aria-labelledby="work-title">
      <div className="work__hud">
        <span className="work__count" aria-hidden="true">
          00 / {String(projects.length).padStart(2, '0')}
        </span>
        <span className="work__side">
          {/* the slider is ~9 screens of scroll: a way out, first in tab order, that skips straight to À propos */}
          <a
            className="work__skip"
            href="#about"
            onClick={(e) => {
              e.preventDefault()
              jumpTo('#about')
            }}
          >
            {t.skip}
          </a>
        </span>
      </div>
      <div className="work__bar" aria-hidden="true" />

      <div className="work__track">
        <div className="work__intro">
          <div>
            <span className="label">{t.workLabel}</span>
            <h2 id="work-title">
              {t.workTitleA}
              <br />
              {t.workTitleB}
            </h2>
          </div>
          <p>{String(projects.length).padStart(2, '0')} {t.projects}</p>
        </div>

        <div className="work__grid">
          {projects.map((p) => (
            <article className="card" key={p.slug}>
              <button
                className="card__open"
                onClick={() => onOpen(p)}
                aria-label={t.cardAria(p.name)}
                data-cursor={t.cardCursor}
                style={{ ['--accent' as string]: p.accent }}
              >
                <div className="card__frame">
                  <Scene p={p} paused={paused} />
                </div>
              </button>
              {/* the caption opens the project too (a mouse / touch target only: the frame's button is the keyboard one),
                  and focus goes to that button first so closing the case study lands back on the card */}
              <div
                className="card__meta"
                data-cursor={t.cardCursor}
                onClick={(e) => {
                  e.currentTarget.parentElement?.querySelector<HTMLElement>('.card__open')?.focus({ preventScroll: true })
                  onOpen(p)
                }}
              >
                <span className="card__n" style={{ color: p.accent }}>
                  {p.n}
                </span>
                <h3>{p.name}</h3>
                <p>{p.tags}</p>
                <div className="card__links" style={{ color: p.accent }}>
                  <span className="card__cta" aria-hidden="true">
                    {t.cardCta} <span className="card__arrow">→</span>
                  </span>
                  {/* the live site, reachable without opening the project (search engines never click) */}
                  {p.url && (
                    <a className="card__site" href={p.url} target="_blank" rel="noopener" onClick={(e) => e.stopPropagation()}>
                      {new URL(p.url).host} <span aria-hidden="true">↗</span>
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>

        <div className="work__outro">
          <span className="label">{t.end}</span>
          <a href="#contact">{t.workTogether}</a>
        </div>
      </div>
    </section>
  )
}
