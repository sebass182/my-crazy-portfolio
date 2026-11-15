/* The lab's score: where things sit in the scene (world units, the camera looks down −z and flies that way) and when each
   beat happens on the scroll (time units: 1 unit = one screen of scroll). The engine places with Z, the page animates with
   times(); both read this one file so they can't drift apart. */

export const Z = {
  heroCam: 7, // the blob sits at the origin
  plane0: -14, // first project screen
  gap: 10, // between two project screens
  focus: 6.2, // camera distance at which a screen is "the" screen
  planeW: 4.2, // a project screen's width (its height follows 1161 × 725)
  aboutBack: 18, // portrait, behind the last screen
  aboutCam: 7,
  ringBack: 22, // carousel of agency screenshots, behind the portrait
  ringR: 4.2,
  ringCam: 10.6,
  galaxyBack: 21, // the galaxy behind the contact words, behind the carousel
  galaxyCam: 8,
  tunnel: 60, // length of the dust tunnel that wraps around the camera
}

export const planeZ = (i: number) => Z.plane0 - i * Z.gap
export const portraitZ = (n: number) => planeZ(n - 1) - Z.aboutBack
export const ringZ = (n: number) => portraitZ(n) - Z.ringBack
export const galaxyZ = (n: number) => ringZ(n) - Z.galaxyBack

// n = number of projects
export function times(n: number) {
  const per = 0.9 // one project
  const works = 1.2
  const focus = (i: number) => works + (i + 0.5) * per // the moment project i is centred
  const about = works + n * per
  const bio = about + 0.35 // the three About beats: bio · experience · toolkit
  const xp = bio + 1.15
  const kit = xp + 1.0
  const others = kit + 1.05
  const contact = others + 2.1
  const total = contact + 1.15
  return { per, works, focus, about, bio, xp, kit, others, contact, total }
}

export type LabState = {
  camZ: number
  camY: number
  pitch: number
  intro: number // 0 → 1 once, when the loader lifts
  blob: number // the four shapes the particles can take: weights, they sum to 1
  tunnel: number
  portrait: number
  galaxy: number
  portraitRot: number
  portraitDim: number
  ring: number
  ringRot: number
  bgR: number
  bgG: number
  bgB: number
  acR: number
  acG: number
  acB: number
}

export const initialState = (): LabState => ({
  camZ: Z.heroCam,
  camY: 0,
  pitch: 0,
  intro: 0,
  blob: 1,
  tunnel: 0,
  portrait: 0,
  galaxy: 0,
  portraitRot: -0.28,
  portraitDim: 1,
  ring: 0,
  ringRot: 0,
  bgR: 0.027,
  bgG: 0.027,
  bgB: 0.043,
  acR: 0.56,
  acG: 0.96,
  acB: 1,
})

export const hexRgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
