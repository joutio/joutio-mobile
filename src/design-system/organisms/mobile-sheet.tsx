import { TrueSheet, type SheetDetent } from '@lodev09/react-native-true-sheet'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Dimensions, Platform, useWindowDimensions, View, type ScrollViewInstance } from 'react-native'
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useModalFocus, type ViewRef } from '../a11y'
import { CaretLeftIcon, XIcon } from '../icons'
import { IconButton } from '../atoms/icon-button'
import { Text } from '../atoms/text'
import { useTheme } from '../theme/theme-provider'
import { ScrollEndContext } from '../lib/tab-bar-inset'
import { tokens } from '../tokens.generated'
import { DragToLoadMore, LoadMoreScrollView, type LoadMoreOptions } from './drag-to-load-more'
import { KeptWhileClosed } from '../lib/kept-while-closed'
import { ScrollToTopPill } from '../molecules/scroll-to-top-pill'
import { useT } from '@/lib/i18n'

/** Poignée du lab (36 × 5, à 8 pt du bord), aussi donnée à la poignée native de TrueSheet. */
export const SHEET_GRABBER = { width: 36, height: 5, topMargin: tokens.space[3], adaptive: false }
/**
 * iOS 26 et suivants : le système détache la feuille du bas et des côtés de l'écran ; la safe area basse n'est pas sous
 * elle.
 */
export const FLOATING_SHEET = Platform.OS === 'ios' && Number.parseInt(String(Platform.Version), 10) >= 26

/** Hauteur maximale d'une feuille ajustée à son contenu, et hauteur fixe d'une grande feuille. */
const MAX_HEIGHT = 0.8
const TALL_HEIGHT = 0.92
// Objets stables : une nouvelle identité à chaque rendu faisait rejouer les options natives de TrueSheet (pied qui
// saute pendant une transition, clavier ou changement de contenu), 2026-11-21.
const ABSOLUTE_FOOTER = { position: 'absolute' as const }
const KEYBOARD_SCROLL = { keyboardScrollOffset: tokens.space[5] }
const AUTO_DETENTS: SheetDetent[] = ['auto']
const TALL_DETENTS: SheetDetent[] = [TALL_HEIGHT]

export interface MobileSheetProps {
  open: boolean
  /** Fermeture demandée : bouton Fermer, voile, balayage, retour Android. */
  onClose: () => void
  title: string
  subtitle?: string
  /** Retour, pour une feuille à plusieurs étapes. */
  onBack?: () => void
  /** Remplace le bouton Fermer. */
  action?: ReactNode
  /** Hauteur fixe de 92 % : le contenu remplit l'espace (listes, recherche). */
  tall?: boolean
  /** Actions, toujours visibles sous le contenu qui défile. */
  footer?: ReactNode
  /** Zone collée en haut du contenu (recherche d'une liste) : `stickyHeaderIndices`, fond `surface`. */
  stickyHeader?: ReactNode
  /**
   * Liste paginée (2026-11-07) : même geste qu'à l'écran — en bas de la liste, on continue de tirer vers le haut. La
   * feuille se ferme vers le bas : les deux gestes ne se croisent pas.
   */
  loadMore?: LoadMoreOptions
  /** Rend le focus à l'élément qui a ouvert la feuille. */
  returnFocusTo?: RefObject<ViewRef | null>
  /** Feuille effectivement présentée : permet de monter son contenu lourd après l'ouverture native. */
  onDidPresent?: () => void
  /**
   * Feuille entièrement retirée (toute fermeture) : y enchaîner un `Dialog` ou un `Menu` (des `Modal`), jamais pendant
   * la fermeture — présentés depuis une feuille qui se retire, ils plantent sur iOS.
   */
  onDismissed?: () => void
  children?: ReactNode
}

/** `rgba(r,g,b,a)` → couleur opaque et opacité, pour le voile natif. */
const splitScrim = (scrim: string) => {
  const [r = 0, g = 0, b = 0, a = 1] = scrim.match(/[\d.]+/g)?.map(Number) ?? []
  return { color: `rgb(${r},${g},${b})`, opacity: a }
}

/**
 * Feuille modale par le bas (`MobileSheet` du lab). Le moteur est TrueSheet (feuille du système : gestes, clavier,
 * empilement) ; Joutio l'habille : surface, rayon, voile, poignée, en-tête, pied. Ajustée au contenu jusqu'à 80 %,
 * ou `tall` à 92 %. Contenu démonté une fois fermée. Une étape suivante s'empile dans une nouvelle feuille
 * (`foundations.md` § 11).
 */
export function MobileSheet({
  open,
  onClose,
  title,
  subtitle,
  onBack,
  action,
  tall = false,
  footer,
  stickyHeader,
  loadMore,
  returnFocusTo,
  onDidPresent,
  onDismissed,
  children,
}: MobileSheetProps) {
  const t = useT()
  const { colors, radius } = useTheme()
  const { height: windowHeight } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  // Plafond sur la hauteur de l'écran, pas de la fenêtre : sur Android, le clavier redimensionne la fenêtre et faisait
  // recalculer la détente `auto` sous les doigts. `useWindowDimensions` ne sert qu'à rafraîchir à la rotation.
  const maxHeight = Math.max(windowHeight, Dimensions.get('screen').height) * MAX_HEIGHT
  const sheet = useRef<TrueSheet>(null)
  const scroller = useRef<ScrollViewInstance>(null)
  const offset = useSharedValue(0)
  const onScroll = useAnimatedScrollHandler((event) => {
    offset.value = event.contentOffset.y
  })
  const titleRef = useRef<ViewRef>(null)
  /** Hauteur de la zone collée : « Haut de page » se place dessous, pas sur la recherche. */
  const [stickyHeight, setStickyHeight] = useState(0)
  const presented = useRef(false)
  const scrim = splitScrim(colors.scrim)

  useEffect(() => {
    if (open && !presented.current) {
      presented.current = true
      sheet.current?.present().catch(() => undefined)
    } else if (!open && presented.current) {
      presented.current = false
      sheet.current?.dismiss().catch(() => undefined)
    }
  }, [open])

  // Démontée ouverte (session expirée, écran remplacé) : TrueSheet ne retire pas une feuille présentée, elle
  // resterait à l'écran, figée, et avalerait tous les touchers.
  useLayoutEffect(() => {
    const instance = sheet.current
    return () => {
      if (!presented.current) return
      presented.current = false
      instance?.dismiss().catch(() => undefined)
    }
  }, [])

  useModalFocus(open, titleRef, returnFocusTo)

  const scrollProps = {
    style: { flexGrow: 0, flexShrink: 1 },
    nestedScrollEnabled: true,
    showsVerticalScrollIndicator: false,
    // Clavier ouvert : un appui sur un bouton ou une ligne de la feuille agit au premier coup (défaut `never` : il ne
    // faisait que fermer le clavier, et la feuille se redimensionnait sous le doigt sur Android).
    keyboardShouldPersistTaps: 'handled' as const,
    stickyHeaderIndices: stickyHeader ? [0] : undefined,
    contentContainerStyle: {
      paddingHorizontal: tokens.space[5],
      paddingBottom: footer ? tokens.space[3] : tokens.space[5] + (FLOATING_SHEET ? 0 : insets.bottom),
    },
  }
  // Tableau et non fragment : `stickyHeaderIndices` compte les enfants directs du défilement.
  const content = [
    stickyHeader ? (
      // `sticky top-0 bg-jo-surface pb-1` du lab ; l'espace sous la zone reprend le `gap-3` du contenu.
      <View
        key="sticky"
        onLayout={(event) => setStickyHeight(event.nativeEvent.layout.height)}
        style={{ backgroundColor: colors.surface, paddingBottom: tokens.space[4] }}
      >
        <KeptWhileClosed open={open}>{stickyHeader}</KeptWhileClosed>
      </View>
    ) : null,
    <KeptWhileClosed key="content" open={open}>
      {children}
    </KeptWhileClosed>,
  ]

  // Poignée 36 × 5, puis trois colonnes : retour, titre, action ou Fermer (`IconButton` gris, comme le lab et le web).
  const sheetHeader = (
    <View
      style={{ alignSelf: 'stretch', gap: tokens.space[2], paddingHorizontal: tokens.space[3], paddingTop: tokens.space[3], paddingBottom: tokens.space[2] }}
    >
      {/* TrueSheet pose sa poignée à cette place (`SHEET_GRABBER`). */}
      <View style={{ height: SHEET_GRABBER.height }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] }}>
        <View style={{ flex: 1, minWidth: 44, alignItems: 'flex-start' }}>
          {onBack && <IconButton icon={CaretLeftIcon} label={t('topic.back')} variant="gray" onPress={onBack} />}
        </View>
        <View ref={titleRef} accessible accessibilityRole="header" style={{ minWidth: 0, flexShrink: 1, alignItems: 'center' }}>
          <Text variant="headline" numberOfLines={1}>
            {title}
          </Text>
          {subtitle && (
            <Text variant="caption" color="muted">
              {subtitle}
            </Text>
          )}
        </View>
        <View style={{ flex: 1, minWidth: 44, alignItems: 'flex-end' }}>
          {action ?? <IconButton icon={XIcon} label={t('play.close')} variant="gray" onPress={onClose} />}
        </View>
      </View>
    </View>
  )
  const hasFooter = Boolean(footer)
  const footerOptions = useMemo(() => (hasFooter ? ABSOLUTE_FOOTER : undefined), [hasFooter])
  const footerStyle = useMemo(() => (hasFooter ? { backgroundColor: colors.surface } : undefined), [hasFooter, colors.surface])
  const grabberOptions = useMemo(() => ({ ...SHEET_GRABBER, color: colors.border }), [colors.border])
  const accessibilityOptions = useMemo(() => ({ paneTitle: title }), [title])

  return (
    // Une feuille ouverte depuis un onglet n'est pas au-dessus de sa barre.
    <ScrollEndContext.Provider value={0}>
      <TrueSheet
        ref={sheet}
        detents={tall ? TALL_DETENTS : AUTO_DETENTS}
        maxContentHeight={tall ? undefined : maxHeight}
        cornerRadius={radius.xl}
        backgroundColor={colors.surface}
        dimColor={scrim.color}
        dimOpacity={scrim.opacity}
        grabber
        grabberOptions={grabberOptions}
        accessibilityOptions={accessibilityOptions}
        scrollableRef={scroller}
        // Champ actif : un peu d'air au-dessus du clavier (et du pied qui remonte avec lui), 2026-11-07.
        scrollableOptions={KEYBOARD_SCROLL}
        // Contenu plus haut que la feuille (grand texte, petit écran) : la vue de contenu et le défilement rétrécissent à
        // la hauteur plafonnée, sinon ils gardent leur hauteur naturelle, ne défilent pas et poussent le pied hors écran.
        style={{ flexShrink: 1, minHeight: 0 }}
        header={<KeptWhileClosed open={open}>{sheetHeader}</KeptWhileClosed>}
        // Actions dans leur propre zone, collée au bas de la feuille, comme l'en-tête en haut. Pied `absolute` (2026-11-06) :
        // un pied `relative` reste derrière le clavier, le bouton d'enregistrement disparaissait pendant la saisie ; en
        // `absolute`, il remonte au-dessus du clavier, et le défilement réserve sa hauteur (`contentInsetAdjustment`
        // automatique) : le contenu ne passe jamais sous le bouton.
        // Android : TrueSheet 4 glisse déjà la safe area basse du pied derrière le clavier (`footerView.bottomInset`) ;
        // un `keyboardOffset: -insets.bottom` la retirait une seconde fois et le bas des boutons passait sous le clavier.
        footerOptions={footerOptions}
        // Le conteneur natif du pied porte la safe area basse en padding (Android) : il prend le fond `surface`, sinon le
        // contenu défile en transparence entre le bouton et le bas de l'écran (2026-11-07).
        footerStyle={footerStyle}
        // Android : fermeture au balayage court, comme la feuille Material 3 (sur iOS, le geste reste celui du système).
        dismissThreshold="short"
        // iOS 26 : la feuille flotte au-dessus du bas de l'écran (coins arrondis, marges), la zone de l'indicateur
        // d'accueil n'est pas sous elle. Android : la feuille touche le bord, sa safe area reste sous le contenu.
        insetAdjustment={FLOATING_SHEET ? 'never' : 'automatic'}
        footer={
          footer ? (
            <View
              style={{
                paddingHorizontal: tokens.space[5],
                paddingTop: tokens.space[3],
                // À portée de pouce ; sur Android, TrueSheet ajoute la safe area basse en dessous.
                paddingBottom: tokens.space[6],
                backgroundColor: colors.surface,
              }}
            >
              <KeptWhileClosed open={open}>{footer}</KeptWhileClosed>
            </View>
          ) : undefined
        }
        onDidPresent={onDidPresent}
        onDidDismiss={() => {
          // Balayage, voile ou retour : l'appelant repasse `open` à false.
          if (presented.current) {
            presented.current = false
            onClose()
          }
          onDismissed?.()
        }}
      >
        {loadMore ? (
          <DragToLoadMore
            resetKey={loadMore.resetKey}
            enabled={loadMore.enabled}
            loading={loadMore.loading}
            onLoadMore={loadMore.onLoadMore}
            // Pas d'enveloppe : le défilement reste l'enfant direct de la feuille et garde sa hauteur (dans une
            // enveloppe, il était mesuré à 0 et la liste disparaissait — 2026-11-07).
            overlay
          >
            <LoadMoreScrollView
              ref={scroller}
              onScroll={(event) => {
                offset.value = event.nativeEvent.contentOffset.y
              }}
              {...scrollProps}
            >
              {content}
            </LoadMoreScrollView>
          </DragToLoadMore>
        ) : (
          <Animated.ScrollView ref={scroller} onScroll={onScroll} scrollEventThrottle={16} {...scrollProps}>
            {content}
          </Animated.ScrollView>
        )}
        {/* Grande feuille = liste paginée (joueurs, commentaires) : « Haut de page » comme dans les écrans. */}
        {tall && (
          <ScrollToTopPill
            scroll={offset}
            top={stickyHeader ? stickyHeight : tokens.space[3]}
            onPress={() => scroller.current?.scrollTo({ y: 0, animated: true })}
          />
        )}
      </TrueSheet>
    </ScrollEndContext.Provider>
  )
}
