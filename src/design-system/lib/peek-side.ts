/** Glissement à partir duquel une direction est choisie. */
const CHOICE_DISTANCE = 56

export type PeekSide = 'left' | 'up' | 'right'

/** La direction du doigt, la plus franche des deux s'il va en biais ; `null` tant qu'il n'a pas assez glissé. */
export function peekSideOf(dx: number, dy: number): PeekSide | null {
  'worklet'
  if (-dy >= CHOICE_DISTANCE && -dy > Math.abs(dx)) return 'up'
  if (Math.abs(dx) < CHOICE_DISTANCE) return null
  return dx > 0 ? 'right' : 'left'
}
