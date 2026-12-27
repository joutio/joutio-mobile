import { useCallback, useRef, useState } from 'react'
import type { LayoutChangeEvent } from 'react-native'

/**
 * Course manquante au grand titre : seulement quand le contenu **déborde** la zone visible de moins que la course, pour
 * que le titre se replie jusqu'au bout. Un contenu qui tient (état vide, erreur) ne défile pas. Mesurée aux
 * changements de mise en page, jamais au défilement ; `extra` s'ajoute à la marge de fin du contenu.
 */
export function useTitleRoom(travel: number) {
  const viewport = useRef(0)
  const content = useRef(0)
  const added = useRef(0)
  const [extra, setExtra] = useState(0)
  const measure = useCallback(() => {
    // Hauteur propre du contenu, sans l'ajout : la mesure ne dépend pas de ce qu'elle produit.
    const own = content.current - added.current
    const short = travel > 0 && viewport.current > 0 && own > viewport.current + 1 && own < viewport.current + travel
    const next = short ? viewport.current + travel - own : 0
    if (Math.abs(next - added.current) < 1) return
    added.current = next
    setExtra(next)
  }, [travel])
  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      viewport.current = event.nativeEvent.layout.height
      measure()
    },
    [measure],
  )
  const onContentSizeChange = useCallback(
    (_width: number, height: number) => {
      content.current = height
      measure()
    },
    [measure],
  )
  return { extra, onLayout, onContentSizeChange }
}
