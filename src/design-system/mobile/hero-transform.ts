/** Zoom maximal de l'image d'en-tête quand le contenu est retenu pendant la lecture, ou tiré sans bouger (Android). */
export const HERO_MAX_SCALE = 1.2

/** Place que garde le contenu sous une image pendant la lecture : exactement ce que le zoom maximal sait couvrir. */
export function heroHold(height: number) {
  'worklet'
  // Arrondi d'abord : 320 × (1,2 − 1) vaut 63,999….
  return Math.floor(Math.round(height * (HERO_MAX_SCALE - 1) * 100) / 100)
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
 * Course visible sous une image pour une traction brute `pull` : la résistance tend vers `heroHold` sans le dépasser.
 * La traction brute, elle, arme le rafraîchissement. Même formule dans le patch iOS des onglets.
 */
export function heroPull(pull: number, height: number) {
  'worklet'
  const cap = heroHold(height)
  return pull > 0 ? (pull * cap) / (pull + cap) : 0
}

/**
 * Défilement **visible** sous une image, pour un défilement natif `y` et une retenue `held` (0 → 1, pendant la
 * lecture). Au-dessus de 0, le rebond d'iOS résiste (`heroPull`) et la retenue mène à `heroHold` sans jamais le
 * dépasser ; plus bas, la place retenue se referme à mesure, sur `HOLD_RANGE` points, sans saut. Même règle que le patch iOS
 * des onglets.
 */
export function heroScroll(y: number, held: number, height: number) {
  'worklet'
  const cap = heroHold(height)
  if (y >= 0) return y - holdLift(held, y, cap)
  const shown = heroPull(-y, height)
  return -(shown + held * (cap - shown))
}

/**
 * Image d'en-tête. `y` est la position du contenu : négative quand il est descendu (rebond d'iOS, lecture en cours),
 * positive quand on défile. `stretch` est le tiré d'Android, qui ne déplace pas le contenu.
 *
 * Descendue, l'image ne grandit que de la place à couvrir, bas fixe : jamais de vide au-dessus. Le rebond d'iOS arrive
 * déjà freiné (`heroScroll`), le tiré d'Android passe par `heroPull` : ni l'un ni l'autre ne dépasse `HERO_MAX_SCALE`.
 * Défilée, parallaxe à mi-vitesse, immobile sous mouvement réduit.
 */
export function heroImageTransform(y: number, reduced: boolean, height: number, stretch = 0) {
  'worklet'
  const pulled = reduced ? 0 : heroPull(stretch, height)
  const cover = Math.max(-y, pulled, 0)
  const parallax = reduced ? 0 : Math.min(Math.max(y, 0), height) * 0.5
  return [{ translateY: parallax - cover / 2 }, { scale: 1 + cover / height }]
}
