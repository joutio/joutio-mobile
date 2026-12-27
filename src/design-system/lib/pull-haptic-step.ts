/** Progression (0→1) des crans ressentis avant l'armement : les écarts se resserrent en approchant du seuil. */
const STEPS = [0.2, 0.38, 0.53, 0.66, 0.77, 0.86, 0.93] as const
/** Une fois armé, il faut revenir sous ce point pour désarmer : un doigt qui tremble au seuil ne vibre pas. */
const DISARM_AT = 0.9

export type PullTick = 'selection' | 'light' | 'medium' | 'armed' | 'disarm'
export interface PullHapticState {
  /** Plus haut cran franchi depuis le repos : un cran ne vibre qu'une fois par traction. */
  step: number
  armed: boolean
}
export const PULL_HAPTIC_REST: PullHapticState = { step: 0, armed: false }

/** Progressions où le natif prévient JS : hors de ces passages, `pullHapticStep` ne change rien. */
export const PULL_HAPTIC_MARKS: number[] = [0.02, ...STEPS, DISARM_AT, 1]

/** Retour à jouer pour la progression `progress` (1 = seuil), et état à garder pour l'appel suivant. */
export function pullHapticStep(state: PullHapticState, progress: number): { state: PullHapticState; tick: PullTick | null } {
  'worklet'
  let reached = 0
  for (const step of STEPS) if (progress >= step) reached += 1
  if (state.armed) {
    if (progress >= DISARM_AT) return { state, tick: null }
    return { state: { step: reached, armed: false }, tick: 'disarm' }
  }
  if (progress >= 1) return { state: { step: STEPS.length, armed: true }, tick: 'armed' }
  if (progress <= 0.02) return { state: { step: 0, armed: false }, tick: null }
  if (reached <= state.step) return { state, tick: null }
  return { state: { step: reached, armed: false }, tick: reached <= 3 ? 'selection' : reached <= 5 ? 'light' : 'medium' }
}
