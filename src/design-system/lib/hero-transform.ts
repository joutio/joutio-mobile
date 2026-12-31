import { PULL_THRESHOLD } from './pull-threshold'

/** Zoom maximal de l'image d'en-tête quand le contenu est tiré ou retenu pendant la lecture. */
export const HERO_MAX_SCALE = 1.2

/** Course visible la plus longue sous une image : exactement ce que le zoom maximal sait couvrir. */
export function heroReach(height: number) {
  'worklet'
  // Arrondi d'abord : 320 × (1,2 − 1) vaut 63,999….
  return Math.floor(Math.round(height * (HERO_MAX_SCALE - 1) * 100) / 100)
}

/**
 * Place que garde le contenu sous une image pendant la lecture : celle où il se trouve quand la traction arme le
 * rafraîchissement. Relâché plus bas, il y remonte ; il n'a jamais à descendre.
 */
export function heroHold(height: number) {
  'worklet'
  return heroPull(PULL_THRESHOLD, height)
}

/** Défilement sur lequel la place retenue pendant la lecture se referme. */
export const HOLD_RANGE = 120

/**
 * Place retenue pendant la lecture, sous un contenu défilé de `y`. Elle ne dépend pas de la traction : reprendre le
 * geste pendant la lecture ne fait rien sauter.
 */
export function holdLift(held: number, y: number, size: number) {
  'worklet'
  return held * size * Math.max(0, 1 - Math.max(0, y) / HOLD_RANGE)
}

/**
 * Course visible sous une image pour une traction brute `pull` : la résistance tend vers `heroReach` sans le dépasser.
 * La traction brute, elle, arme le rafraîchissement. Même formule dans le patch iOS des onglets.
 */
export function heroPull(pull: number, height: number) {
  'worklet'
  const cap = heroReach(height)
  return pull > 0 ? (pull * cap) / (pull + cap) : 0
}

/**
 * Place ouverte au-dessus du contenu sous une image, pour une traction brute `pull`, une retenue `held` (0 → 1, pendant
 * la lecture) et un défilement `y`. La retenue part de la course atteinte au relâcher et mène à `heroHold` ; défiler
 * la referme sur `HOLD_RANGE` points. Même règle que le patch iOS des onglets.
 */
export function heroDrop(pull: number, held: number, y: number, height: number) {
  'worklet'
  const travel = heroPull(pull, height)
  return travel + held * (holdLift(1, y, heroHold(height)) - travel)
}

/** Défilement **visible** sous une image, pour un défilement natif `y` (négatif au rebond d'iOS) et une retenue `held`. */
export function heroScroll(y: number, held: number, height: number) {
  'worklet'
  return Math.max(y, 0) - heroDrop(-y, held, y, height)
}

/**
 * Image d'en-tête. `y` est la position du contenu : négative quand il est descendu (tiré, lecture en cours), positive
 * quand on défile.
 *
 * Descendue, l'image ne grandit que de la place à couvrir, bas fixe : jamais de vide au-dessus. Le rebond d'iOS arrive
 * déjà freiné (`heroScroll`, `heroPull`) et ne dépasse pas `HERO_MAX_SCALE`.
 * Défilée, parallaxe à mi-vitesse, immobile sous mouvement réduit.
 */
export function heroImageTransform(y: number, reduced: boolean, height: number) {
  'worklet'
  const cover = Math.max(-y, 0)
  const parallax = reduced ? 0 : Math.min(Math.max(y, 0), height) * 0.5
  return [{ translateY: parallax - cover / 2 }, { scale: 1 + cover / height }]
}

/** Départ vif, arrivée douce : le titre s'écarte du retour avant d'arriver à sa hauteur. */
export function easeOutQuad(p: number) {
  'worklet'
  return 1 - (1 - p) * (1 - p)
}

/**
 * Taille d'un titre qui se replie, de 1 à `min` : **une seule** courbe continue et décroissante de la progression `p`.
 * `fit` est la taille qu'il ne doit pas dépasser quand il arrive à hauteur des actions (`at`) : un titre trop large
 * rétrécit plus tôt, par la même courbe, sans palier ni cassure. Sinon le repli est linéaire.
 */
export function collapseScale(p: number, min: number, fit: number, at: number) {
  'worklet'
  const room = Math.min(1, Math.max(0.02, (fit - min) / (1 - min)))
  const ease = Math.min(6, Math.max(1, Math.log(room) / Math.log(1 - at)))
  return min + (1 - min) * Math.pow(1 - p, ease)
}

/** Pas de la largeur d'un titre qui se replie : à peu près un demi-caractère, une mise en page par pas et non par image. */
const TITLE_STEP = 8
/** Un texte tronqué se mesure jusqu'à un caractère plus étroit que la place qu'on lui donne. */
const TITLE_SLACK = 34

/**
 * Largeur donnée à un titre qui se replie, **avant** mise à l'échelle. `large` est la place du grand titre, `room` celle
 * de la barre, toutes deux telles qu'on les voit : l'une va vers l'autre au rythme de l'échelle (1 → `min`), le nom
 * raccourcit donc peu à peu. Un titre de largeur `width` qui tient dans les deux garde la sienne.
 */
export function collapseWidth(scale: number, min: number, large: number, room: number, width: number) {
  'worklet'
  const docked = room / min
  if (width < Math.min(large, docked) - TITLE_SLACK || scale >= 1) return large
  if (scale <= min) return docked
  const visible = large + ((room - large) * (1 - scale)) / (1 - min)
  return large + Math.trunc((visible / scale - large) / TITLE_STEP) * TITLE_STEP
}
