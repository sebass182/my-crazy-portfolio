import type { Lang } from '../i18n/ui'

// The lab's own words (everything else — projects, About, contact — is the classic site's content, read from the same files).
export const labCopy: Record<
  Lang,
  {
    kicker: string
    scroll: string
    chapters: [string, string, string, string, string]
    chaptersAria: string
    workA: string
    workB: string
    viewCase: string
    aboutLabel: string
    xpLabel: string
    kitLabel: string
    archiveLabel: string
    projects: string
    loader: string
    contactA: string
    contactB: string
    toClassic: string
    toClassicAria: string
    progressAria: string
    made: string
  }
> = {
  fr: {
    kicker: 'Portfolio expérimental — 2026',
    scroll: 'Défiler',
    chapters: ['Intro', 'Travaux', 'À propos', 'Archives', 'Contact'],
    chaptersAria: 'Chapitres',
    workA: 'Travaux',
    workB: 'sélectionnés',
    viewCase: 'Voir l’étude de cas',
    aboutLabel: 'À propos',
    xpLabel: 'Expérience',
    kitLabel: 'Boîte à outils',
    archiveLabel: 'Archives d’agence',
    projects: 'projets',
    loader: 'Chargement du lab',
    contactA: 'Travaillons',
    contactB: 'ensemble.',
    toClassic: 'Classique',
    toClassicAria: 'Revenir à la version classique du site',
    progressAria: 'Progression du défilement',
    made: 'Design et code : Sébastien Lemyre',
  },
  en: {
    kicker: 'Experimental portfolio — 2026',
    scroll: 'Scroll',
    chapters: ['Intro', 'Work', 'About', 'Archive', 'Contact'],
    chaptersAria: 'Chapters',
    workA: 'Selected',
    workB: 'work',
    viewCase: 'View case study',
    aboutLabel: 'About',
    xpLabel: 'Experience',
    kitLabel: 'Toolkit',
    archiveLabel: 'Agency archive',
    projects: 'projects',
    loader: 'Loading the lab',
    contactA: 'Let’s work',
    contactB: 'together.',
    toClassic: 'Classic',
    toClassicAria: 'Back to the classic version of the site',
    progressAria: 'Scroll progress',
    made: 'Design and code: Sébastien Lemyre',
  },
}
