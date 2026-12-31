import { View } from 'react-native'
import {
  CrownIcon,
  FireIcon,
  HandFistIcon,
  HandWavingIcon,
  HandsClappingIcon,
  HandshakeIcon,
  HeartIcon,
  RocketIcon,
  SkullIcon,
  SmileyIcon,
  SmileyWinkIcon,
  SmileyXEyesIcon,
  StarIcon,
  SunglassesIcon,
  type Icon,
} from '../icons'
import { greyscale } from '../theme/greyscale'
import { useTheme } from '../theme/theme-provider'

/** Les pictogrammes pleins du design system, un seul ton chacun, sous leur code du serveur. */
const EMOTES = {
  CLAP_EMOTE: { icon: HandsClappingIcon, tone: 'accentInk' },
  FIRE_EMOTE: { icon: FireIcon, tone: 'wrong' },
  LAUGH_EMOTE: { icon: SmileyIcon, tone: 'accentInk' },
  OUCH_EMOTE: { icon: SmileyXEyesIcon, tone: 'wrong' },
  GG_EMOTE: { icon: HandshakeIcon, tone: 'correct' },
  WAVE_EMOTE: { icon: HandWavingIcon, tone: 'correct' },
  READY_EMOTE: { icon: HandFistIcon, tone: 'accentInk' },
  COOL_EMOTE: { icon: SunglassesIcon, tone: 'accentInk' },
  HEART_EMOTE: { icon: HeartIcon, tone: 'wrong' },
  WINK_EMOTE: { icon: SmileyWinkIcon, tone: 'correct' },
  STAR_EMOTE: { icon: StarIcon, tone: 'accentInk' },
  ROCKET_EMOTE: { icon: RocketIcon, tone: 'accentInk' },
  SKULL_EMOTE: { icon: SkullIcon, tone: 'wrong' },
  CROWN_EMOTE: { icon: CrownIcon, tone: 'accentInk' },
} as const satisfies Record<string, { icon: Icon; tone: 'accentInk' | 'wrong' | 'correct' }>

export type EmoteProps = {
  code: keyof typeof EMOTES
  size?: number
  /** Pas encore utilisable : en gris. */
  grey?: boolean
}

/** Une emote, seule. Le libellé voisin la nomme : masquée aux lecteurs d'écran. */
export function Emote({ code, size = 40, grey = false }: EmoteProps) {
  const { colors } = useTheme()
  const { icon: IconComponent, tone } = EMOTES[code]
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <IconComponent size={size} weight="fill" color={grey ? greyscale(colors[tone]) : colors[tone]} />
    </View>
  )
}
