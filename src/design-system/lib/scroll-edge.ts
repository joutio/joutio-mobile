/**
 * Bord de défilement des barres du haut (`navigation.md` § ProgressiveBlur), mêmes réglages que le lab.
 */

/** Contenu passé sous le bord à partir duquel le flou est entier (constante d'`expo-backdrop`). */
const COVERAGE = 24
/** Débord du flou sous la barre. */
export const BLUR_TAIL = 24
/** Longueur du fondu : au-dessus, le voile est plein et le titre reste lisible sur ce qui défile dessous. */
export const BLUR_FADE = 48

/** De 0 à 1 selon le contenu passé sous la barre (`under`, négatif tant que rien ne la touche). */
export function edgeCoverage(under: number) {
  'worklet'
  const t = Math.min(1, Math.max(0, under / COVERAGE))
  return t * t * (3 - 2 * t)
}

/** Sur une image, le flou s'installe sur la course de l'image : entier un peu avant que la barre soit atteinte. */
export function heroEdgeCoverage(scroll: number, travel: number) {
  'worklet'
  return edgeCoverage((scroll / Math.max(1, travel)) * 1.3 * COVERAGE)
}
