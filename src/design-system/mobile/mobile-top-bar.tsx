import type { ReactNode } from 'react'
import { I18nManager, View, type StyleProp, type ViewStyle } from 'react-native'
import { CaretLeftIcon, CaretRightIcon } from '../icons'
import { Button } from '../primitives/button'
import { IconButton } from '../primitives/icon-button'
import { Text } from '../primitives/text'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { GlassBackground } from './glass'
import { useT } from '@/lib/i18n'

/**
 * Hauteur de la barre : jeton `size.topBar`, **64 sur toutes les plateformes** (standard Android,
 * `navigation.md` § MobileTopBar, décision du 2026-11-16 : la variante iOS 52 est supprimée).
 * Stricte sur `inline`, `modal` et `media` ; plancher sur `large`, seule variante à porter un sous-titre
 * sur plusieurs lignes.
 */
export const TOP_BAR_HEIGHT = tokens.size.topBar
/** Le texte de la barre est du chrome : sa mise à l'échelle système est plafonnée à 1.3×. */
const MAX_BAR_FONT_SCALE = 1.3
/** Zones : chaque côté prend la largeur de son contenu, 96 au plus (deux boutons-icônes et leur écart). */
const SIDE_MAX = 96
/** Centre : 200 au plus, recentré dans la place qui reste. */
const CENTER_MAX = 200

interface Common {
  glass?: boolean
  style?: StyleProp<ViewStyle>
}

interface LargeBar extends Common {
  variant?: 'large'
  title: string
  subtitle?: string
  left?: ReactNode
  right?: ReactNode
}

/**
 * Écran poussé : titre centré, retour texte ou élément libre à gauche.
 * `subtitle` : contexte de la page (sujet, adversaire) sous le titre, jamais concaténé au titre. Plusieurs lignes
 * séparées par `\n` (Défis : défis envoyés, puis salons ouverts), chacune tronquée seule.
 * `back` nomme la page précédente par son type (« Sujet », « Profil ») et tronque dans sa zone de 96.
 */
interface InlineBar extends Common {
  variant: 'inline'
  title?: string
  subtitle?: string
  back?: string
  onBack?: () => void
  left?: ReactNode
  right?: ReactNode
}

/** Saisie plein écran : Annuler et Confirmer, jamais tronqués ; le titre cède la place, ellipse. */
interface ModalBar extends Common {
  variant: 'modal'
  title: string
  cancel?: string
  confirm?: string
  confirmDisabled?: boolean
  confirmLoading?: boolean
  onCancel?: () => void
  onConfirm?: () => void
}

/** Sur une image : boutons en pastille, sans fond de barre — `glass` sans effet. */
interface MediaBar extends Common {
  variant: 'media'
  onBack?: () => void
  right?: ReactNode
}

export type MobileTopBarProps = LargeBar | InlineBar | ModalBar | MediaBar

/** Le chevron de retour suit le sens de lecture : mirroir en RTL. */
const BackIcon = I18nManager.isRTL ? CaretRightIcon : CaretLeftIcon

/**
 * Trois colonnes : chaque côté prend la largeur de son contenu (`sideMax` au plus, `null` = largeur naturelle),
 * le centre prend le reste, `CENTER_MAX` au plus, et se recentre dedans.
 */
function ThreeColumns({
  left,
  center,
  right,
  glass,
  style,
  sideMax = SIDE_MAX,
}: {
  left: ReactNode
  center: ReactNode
  right: ReactNode
  glass?: boolean
  style?: StyleProp<ViewStyle>
  sideMax?: number | null
}) {
  return (
    <View
      style={[
        {
          height: TOP_BAR_HEIGHT,
          flexDirection: 'row',
          alignItems: 'center',
          gap: tokens.space[3],
          paddingLeft: tokens.space[3],
          paddingRight: tokens.space[4],
        },
        style,
      ]}
    >
      {glass && <GlassBackground />}
      <View style={{ flexShrink: 1, maxWidth: sideMax ?? undefined, minWidth: 0, flexDirection: 'row', alignItems: 'center' }}>{left}</View>
      <View style={{ flex: 1, minWidth: 0, alignItems: 'center' }}>
        <View style={{ maxWidth: CENTER_MAX, alignItems: 'center' }}>{center}</View>
      </View>
      <View
        style={{
          flexShrink: 1,
          maxWidth: sideMax ?? undefined,
          minWidth: 0,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: tokens.space[3],
        }}
      >
        {right}
      </View>
    </View>
  )
}

/** Actions à droite : 8 (`space[3]`) entre deux boutons-icônes, 12 (`space[4]`) du bord, sur toutes les barres. */
export function MobileTopBar(props: MobileTopBarProps) {
  const t = useT()
  const { space } = useTheme()

  if (props.variant === 'media') {
    return (
      <View
        style={[
          {
            height: TOP_BAR_HEIGHT,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: space[4],
          },
          props.style,
        ]}
      >
        <IconButton icon={BackIcon} label={t('topic.back')} media onPress={props.onBack} />
        {props.right && <View style={{ flexDirection: 'row', gap: space[3] }}>{props.right}</View>}
      </View>
    )
  }

  if (props.variant === 'modal') {
    const { title, cancel = t('topic.cancel'), confirm = t('ds.keyboardDone'), confirmDisabled, confirmLoading, onCancel, onConfirm } = props
    return (
      <ThreeColumns
        glass={props.glass}
        style={props.style}
        // Exception : Annuler et Confirmer ne sont jamais tronqués, ils prennent leur largeur naturelle.
        sideMax={null}
        left={
          <Button variant="plain" size="M" regular style={{ alignSelf: 'center' }} onPress={onCancel}>
            {cancel}
          </Button>
        }
        center={
          <Text variant="headline" numberOfLines={1} maxFontSizeMultiplier={MAX_BAR_FONT_SCALE} accessibilityRole="header">
            {title}
          </Text>
        }
        right={
          <Button variant="plain" size="M" loading={confirmLoading} disabled={confirmDisabled} style={{ alignSelf: 'center' }} onPress={onConfirm}>
            {confirm}
          </Button>
        }
      />
    )
  }

  if (props.variant === 'inline') {
    const { title, subtitle, back, onBack, left, right } = props
    return (
      <ThreeColumns
        glass={props.glass}
        style={props.style}
        left={
          back ? (
            <Button
              variant="plain"
              size="M"
              regular
              icon={BackIcon}
              onPress={onBack}
              accessibilityLabel={t('ds.backTo', { back })}
              style={{ paddingHorizontal: 0, alignSelf: 'center', flexShrink: 1, minWidth: 0 }}
            >
              {back}
            </Button>
          ) : (
            left
          )
        }
        center={
          <>
            {title && (
              <Text variant="headline" numberOfLines={1} maxFontSizeMultiplier={MAX_BAR_FONT_SCALE} accessibilityRole="header">
                {title}
              </Text>
            )}
            {subtitle && (
              <Text variant="caption" color="muted" numberOfLines={1} maxFontSizeMultiplier={MAX_BAR_FONT_SCALE}>
                {subtitle}
              </Text>
            )}
          </>
        }
        right={right}
      />
    )
  }

  const { title, subtitle, left, right, glass, style } = props
  return (
    <View
      style={[
        {
          minHeight: TOP_BAR_HEIGHT,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[3],
          paddingVertical: space[2],
          paddingLeft: space[5],
          paddingRight: space[4],
        },
        style,
      ]}
    >
      {glass && <GlassBackground />}
      {left}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="largeTitle" numberOfLines={1} maxFontSizeMultiplier={MAX_BAR_FONT_SCALE} accessibilityRole="header">
          {title}
        </Text>
        {subtitle?.split('\n').map((line) => (
          <Text key={line} variant="callout" color="muted" numberOfLines={1} maxFontSizeMultiplier={MAX_BAR_FONT_SCALE}>
            {line}
          </Text>
        ))}
      </View>
      {right && <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>{right}</View>}
    </View>
  )
}
