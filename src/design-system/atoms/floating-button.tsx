import { tokens } from '../tokens.generated'
import { Button, type ButtonProps } from './button'

export type FloatingButtonProps = Omit<ButtonProps, 'variant' | 'tone' | 'size' | 'full' | 'subtitle' | 'meta' | 'iconPlacement'>

/** Hauteur d'un `Button` L. */
export const FLOATING_HEIGHT = 48

/** Fin d'un contenu défilant sous un `FloatingButton` : sa hauteur et ses deux marges. */
export const FLOATING_CLEARANCE = FLOATING_HEIGHT + 2 * tokens.space[5]

/**
 * Action de création d'un écran : `Button` `filled` à la largeur de son contenu, posé dans le slot `floating`
 * (`Screen`, `TabsScrollView`), en bas à droite au-dessus de la bottom nav. Même arrondi que les autres boutons, sans
 * ombre.
 */
export function FloatingButton(props: FloatingButtonProps) {
  return <Button {...props} />
}
