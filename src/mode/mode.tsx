import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { gsap, prefersReducedMotion } from '../lib/gsap'
import { track } from '../lib/track'
import { ModeContext, type Mode } from './context'

/* Which skin is showing: ?mode=lab|classic in the address wins (so a link can pick it), then what the visitor chose last time,
   then the classic site. The lab needs WebGL and motion: without either it is never offered. Switching wipes a curtain over
   the page, swaps the tree behind it, and lifts it again. */
const STORAGE = 'site-mode'

const hasWebGL = () => {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

const detect = (canLab: boolean): Mode => {
  if (!canLab) return 'classic'
  try {
    const q = new URLSearchParams(window.location.search).get('mode')
    if (q === 'lab' || q === 'classic') return q
    const saved = localStorage.getItem(STORAGE)
    if (saved === 'lab' || saved === 'classic') return saved
  } catch {
    /* storage can be blocked: fall through */
  }
  return 'classic'
}

export function ModeProvider({ children }: { children: ReactNode }) {
  const [canLab] = useState(() => !prefersReducedMotion() && hasWebGL())
  const [mode, setModeState] = useState<Mode>(() => detect(canLab))
  const curtain = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  const busy = useRef(false)

  const setMode = useCallback(
    (m: Mode) => {
      if (busy.current || (m === 'lab' && !canLab)) return
      busy.current = true
      track('mode-' + m)
      try {
        localStorage.setItem(STORAGE, m)
        const url = new URL(window.location.href)
        url.searchParams.set('mode', m)
        url.hash = ''
        window.history.replaceState(null, '', url)
      } catch {
        /* storage / history can be blocked */
      }
      const el = curtain.current
      if (label.current) label.current.textContent = m === 'lab' ? 'Lab' : 'Classic'
      if (!el) {
        setModeState(m)
        busy.current = false
        return
      }
      gsap
        .timeline({ onComplete: () => void (busy.current = false) })
        .set(el, { visibility: 'visible', transformOrigin: '50% 100%', scaleY: 0 })
        .to(el, { scaleY: 1, duration: 0.65, ease: 'expo.inOut' })
        .add(() => {
          setModeState(m)
          window.scrollTo({ top: 0, behavior: 'instant' })
        })
        .set(el, { transformOrigin: '50% 0%' }, '+=0.25')
        .to(el, { scaleY: 0, duration: 0.8, ease: 'expo.inOut' })
        .set(el, { visibility: 'hidden' })
    },
    [canLab],
  )

  // The page behind takes the skin's ground colour (no flash of paper behind the dark scene, or the other way round)
  useEffect(() => {
    document.documentElement.dataset.mode = mode
  }, [mode])

  const value = useMemo(() => ({ mode, setMode, canLab }), [mode, setMode, canLab])
  return (
    <ModeContext.Provider value={value}>
      {children}
      <div className="mode-curtain" ref={curtain} aria-hidden="true">
        <span ref={label} />
      </div>
    </ModeContext.Provider>
  )
}
