import type { ReactNode } from 'react'
import { Button } from '../atoms/button'
import type { Icon } from '../icons'
import { categoryInk } from '../theme/color'
import { useTheme } from '../theme/theme-provider'
import { tokens, type CosmeticKind } from '../tokens.generated'
import { UnlockContent } from './unlock-content'

export interface CosmeticUnlockProps {
  /** Sa sorte : la couleur du halo. */
  kind: CosmeticKind
  /** Par exemple `Nouveau trait d'avatar`. */
  announcement: string
  /** L'article en grand : un avatar ou une emote. */
  visual: ReactNode
  title: string
  text: string
  /** `Essayer`, ou `Voir dans le Coffre`. */
  action?: { label: string; icon?: Icon; onPress?: () => void }
}

/** Un cosmétique gagné, dans `UnlockSequence`, après le badge qui le donne. Le halo dit sa sorte, jamais un rang. */
export function CosmeticUnlock({ kind, announcement, visual, title, text, action }: CosmeticUnlockProps) {
  const { colors, scheme } = useTheme()
  const { color, colorLight } = tokens.cosmetic[kind]
  const glow = scheme === 'light' ? colorLight : color
  return (
    <UnlockContent
      accent={{ glow, ink: categoryInk(glow, colors.text, scheme) }}
      hero={visual}
      heroMotion="celebrate"
      eyebrow={announcement}
      headline={title}
      text={text}
      extra={
        action && (
          <Button variant="gray" tone="neutral" size="S" icon={action.icon} onPress={action.onPress}>
            {action.label}
          </Button>
        )
      }
    />
  )
}
