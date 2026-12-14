import { Children, Fragment, isValidElement, type ReactNode } from 'react'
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
/**
 * Comportement Material (CenterAlignedTopAppBar) : chaque côté réserve des **slots de largeur fixe** — un
 * bouton-icône, 8 entre deux — et le titre est centré sur la barre, pas sur la place qui reste. Les deux côtés
 * prennent la largeur du plus large des deux : aucune mesure à l'exécution.
 */
const SIDE_SLOT = 44
const SIDE_GAP = tokens.space[3]
const slotWidth = (slots: number) => (slots === 0 ? 0 : slots * SIDE_SLOT + (slots - 1) * SIDE_GAP)
/** Centre de la `modal` : 200 au plus, le titre cède devant les boutons. */
const MODAL_TITLE_MAX = 200

/** Compte les actions d'un côté (fragments aplatis) : chacune occupe un slot. */
function slotCount(node: ReactNode): number {
  return Children.toArray(node).reduce<number>((count, child) => {
    if (isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment) return count + slotCount(child.props.children)
    return count + 1
  }, 0)
}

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
 * Trois colonnes : les deux côtés réservent la même largeur (`gutter`, ou leur contenu quand `gutter` est absent),
 * le centre occupe le reste et se centre dedans — donc au milieu exact de la barre.
 */
function ThreeColumns({
  left,
  center,
  right,
  glass,
  style,
  gutter,
  centerMax,
}: {
  left: ReactNode
  center: ReactNode
  right: ReactNode
  glass?: boolean
  style?: StyleProp<ViewStyle>
  gutter?: number
  centerMax?: number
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
      <View
        style={{
          width: gutter,
          flexShrink: gutter === undefined ? 1 : 0,
          flexDirection: 'row',
          alignItems: 'center',
        }}
      >
        {left}
      </View>
      <View style={{ flex: 1, minWidth: 0, alignItems: 'center' }}>
        <View style={{ maxWidth: centerMax, alignItems: 'center' }}>{center}</View>
      </View>
      <View
        style={{
          width: gutter,
          flexShrink: gutter === undefined ? 1 : 0,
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
        centerMax={MODAL_TITLE_MAX}
        left={
          <Button variant="plain" size="M" regular style={{ alignSelf: 'center' }} onPress={onCancel}>
            {cancel}
          </Button>
        }
        center={
          <Text variant="headline" numberOfLines={1} accessibilityRole="header">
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
    const gutter = Math.max(slotWidth(back ? 1 : slotCount(left)), slotWidth(slotCount(right)))
    return (
      <ThreeColumns
        glass={props.glass}
        style={props.style}
        gutter={gutter}
        left={back ? <IconButton icon={BackIcon} label={t('ds.backTo', { back })} onPress={onBack} style={{ alignSelf: 'center' }} /> : left}
        center={
          <>
            {title && (
              <Text variant="headline" numberOfLines={1} accessibilityRole="header">
                {title}
              </Text>
            )}
            {subtitle && (
              <Text variant="caption" color="muted" numberOfLines={1}>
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
        <Text variant="largeTitle" numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
        {subtitle?.split('\n').map((line) => (
          <Text key={line} variant="callout" color="muted" numberOfLines={1}>
            {line}
          </Text>
        ))}
      </View>
      {right && <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>{right}</View>}
    </View>
  )
}
