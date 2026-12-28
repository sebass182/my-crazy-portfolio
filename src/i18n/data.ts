import { useMemo } from 'react'
import { projects as projectsFr, type Project } from '../data/projects'
import { cases as casesFr, type CaseData } from '../data/cases'
import { projectsEn, casesEn } from './content.en'
import { useLang } from './context'
import type { Lang } from './ui'

/* The projects and case studies in the visitor's language. French is the data as written; English overlays the words only: names,
   colours, positions and layers are the same objects. Pictures are shared too, except the screenshots marked `loc`,
   which were taken in both languages. */
export const localProject = (p: Project, lang: Lang): Project => {
  if (lang === 'fr') return p
  const e = projectsEn[p.slug]
  if (!e) return p
  return { ...p, tags: e.tags, summary: e.summary, details: e.details, meta: e.meta ?? p.meta, url: e.url ?? p.url, scene: p.scene ? { ...p.scene, alt: e.sceneAlt, ...(p.loc && p.scene.panel === 'phone' && { panel: 'en/phone' }) } : p.scene }
}

// a screenshot taken in both languages: its English twin has the same name and size, under en/
const inEnglish = <T extends { f: string; loc?: boolean; v?: string }>(l: T): T => (l.loc ? { ...l, f: `en/${l.f}`, ...(l.v && { v: `en/${l.v}` }) } : l)

export const localCase = (slug: string, lang: Lang): CaseData | undefined => {
  const c = casesFr[slug]
  if (!c || lang === 'fr') return c
  const e = casesEn[slug]
  if (!e) return c
  return {
    ...c,
    meta: e.meta,
    hero: { ...inEnglish(c.hero), alt: e.heroAlt },
    intro: { ...c.intro, lead: e.lead, photo: { ...c.intro.photo, alt: e.photoAlt }, chips: c.intro.chips.map((ch, i) => ({ ...ch, text: e.chips[i] })) },
    slides: c.slides.map((s, i) => ({
      ...s,
      title: e.slides[i].title,
      text: e.slides[i].text,
      layers: s.layers.map(inEnglish).map((l) => (l.alt ? { ...l, alt: `${e.slides[i].title}: interface preview` } : l)),
    })),
  }
}

export function useProjects(): Project[] {
  const { lang } = useLang()
  return useMemo(() => projectsFr.map((p) => localProject(p, lang)), [lang])
}
