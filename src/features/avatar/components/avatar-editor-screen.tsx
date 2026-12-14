import { router } from '@/shared/navigation/router'
import { memo, useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Avatar,
  ColorSwatch,
  MobileTopBar,
  OptionTile,
  RadioGroup,
  RewardCard,
  SectionHeader,
  TabScrollView,
  TabsScrollView,
  tokens,
  useTabRefresh,
  useTheme,
  type TabsScrollPage,
  TopBannerFrame,
  useScreenTopInset,
} from '@/design-system'
import { useMe, useUpdateAvatar } from '@joutio/client/me'
import { usePremiumSheet } from '@/features/premium/premium-store'
import { profileSaveError, useMyBadges, useMyRewards } from '@/features/profile/hooks/use-profile'
import { t as avatarT } from '@/shared/avatar/i18n'
import { getAvatarStyle, humanizeVariant, NONE_LABEL_KEY, type AvatarStyleSection } from '@/shared/avatar/styles'
import { avatarSvg, parseAvatarConfig, type AvatarConfig } from '@/shared/utils/avatar'
import { withStyle } from '../lib/avatar-preview'
import { avatarStylesFor, styleOf, type AvatarStyleId } from '../lib/avatar-styles'
import { useT } from '@/lib/i18n'
import { useSessionUserId } from '@/features/auth'

const PAGE = { gap: tokens.space[6], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }
/** Grille adaptative : largeur minimale de vignette, 3 colonnes sur un téléphone, davantage sur un écran déplié. */
const TILE_MIN = 100
const TILE_GAP = tokens.space[3]

function tileWidth(screenWidth: number) {
  const content = screenWidth - 2 * PAGE.paddingHorizontal
  const columns = Math.max(3, Math.floor((content + TILE_GAP) / (TILE_MIN + TILE_GAP)))
  // Arrondi vers le bas : la dernière colonne ne passe jamais à la ligne.
  return Math.floor((content - TILE_GAP * (columns - 1)) / columns)
}

/** Libellé d'une variante : traduction du web, sinon « Variante 3 », sinon l'identifiant. */
function variantLabel(section: AvatarStyleSection, variant: string) {
  const key = section.labelKeys?.[variant]
  if (key) return avatarT(key)
  const humanized = humanizeVariant(variant)
  return humanized ? avatarT(humanized.key, { number: humanized.number }) : variant
}

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={{ gap: tokens.space[4] }}>
      {title && <SectionHeader title={title} />}
      {children}
    </View>
  )
}

/** Onglet Style : styles d'avatar débloqués ou non, avec leurs récompenses (lectures possédées par l'onglet). */
const StyleTab = memo(function StyleTab({
  choice,
  onChoose,
  onPremium,
}: {
  choice: AvatarConfig
  onChoose: (config: AvatarConfig) => void
  onPremium: () => void
}) {
  const t = useT()
  const me = useMe(useSessionUserId())
  const rewards = useMyRewards()
  const badges = useMyBadges()
  useTabRefresh('avatar-rewards', () => Promise.all([rewards.refetch(), badges.refetch()]))
  const data = me.data
  const seed = data?.userId ?? 'joutio'
  const styles = avatarStylesFor(data, rewards.data, badges.data)
  const style = styleOf(JSON.stringify(choice))
  const render = (config: AvatarConfig) => avatarSvg(JSON.stringify(config), seed) ?? undefined
  return (
    <TabScrollView contentContainerStyle={{ ...PAGE, gap: tokens.space[4] }}>
      <RadioGroup label={t('mobile.avatar.styleLabel')} style={{ gap: tokens.space[4] }}>
        {styles.map((entry) => {
          const active = entry.id === style
          return (
            <RewardCard
              key={entry.id}
              title={entry.title}
              rule={entry.rule}
              progress={entry.progress}
              progressLabel={entry.progressLabel}
              state={active ? 'active' : entry.usable ? 'unlocked' : entry.state}
              image={render(withStyle(choice, entry.id as AvatarStyleId))}
              avatarName={data?.pseudonym}
              onSelect={entry.usable ? () => onChoose(withStyle(choice, entry.id as AvatarStyleId)) : undefined}
              cta={entry.state === 'premium' ? { label: t('profile.discoverPremium'), onPress: onPremium } : undefined}
            />
          )
        })}
      </RadioGroup>
    </TabScrollView>
  )
})

/** Onglet d'une partie du style : variantes et couleur, choix remonté à l'écran. */
const SectionPage = memo(function SectionPage({
  item,
  choice,
  seed,
  width,
  onPatch,
}: {
  item: AvatarStyleSection
  choice: AvatarConfig
  seed: string
  width: number
  onPatch: (patch: AvatarConfig) => void
}) {
  const t = useT()
  const style = styleOf(JSON.stringify(choice))
  const definition = style !== 'base' ? getAvatarStyle(style) : undefined
  const render = (config: AvatarConfig) => avatarSvg(JSON.stringify(config), seed) ?? undefined
  const set = onPatch
  const fieldOf = (key: 'variantField' | 'colorField') => item[key] as string | undefined
  return (
    <TabScrollView contentContainerStyle={PAGE}>
      <View style={{ gap: tokens.space[6] }}>
        {item.variantField && item.variants && (
          <RadioGroup label={avatarT(item.labelKey)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: TILE_GAP }}>
            {[...(item.allowsNone ? ['none'] : []), ...item.variants].map((variant) => {
              const field = fieldOf('variantField') as string
              const current = choice[field] ?? definition?.defaults[field]
              return (
                <OptionTile
                  key={variant}
                  label={variant === 'none' ? avatarT(NONE_LABEL_KEY) : variantLabel(item, variant)}
                  image={render({ ...choice, [field]: variant }) ?? ''}
                  selected={current === variant}
                  onSelect={() => set({ [field]: variant } as AvatarConfig)}
                  style={{ width }}
                />
              )
            })}
          </RadioGroup>
        )}
        {item.colorField && item.colors && (
          // Partie sans variantes (peau, fond) : l'onglet porte déjà son nom.
          <Section title={item.variantField ? (item.colorLabelKey ? avatarT(item.colorLabelKey) : avatarT('avatar.color')) : undefined}>
            <RadioGroup
              label={item.colorLabelKey ? avatarT(item.colorLabelKey) : avatarT('avatar.color')}
              style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] }}
            >
              {item.colors.map((color, index) => {
                const field = fieldOf('colorField') as string
                return (
                  <ColorSwatch
                    key={color}
                    color={color}
                    label={t('avatar.colorN', { label: item.colorLabelKey ? avatarT(item.colorLabelKey) : avatarT('avatar.color'), n: index + 1 })}
                    selected={(choice[field] ?? definition?.defaults[field]) === color}
                    onSelect={() => set({ [field]: color } as AvatarConfig)}
                  />
                )
              })}
            </RadioGroup>
          </Section>
        )}
      </View>
    </TabScrollView>
  )
})

/**
 * Éditeur d'avatar (`avatar.md`), identique à `joutio-web` : onglet Style, puis **un onglet par partie** du style choisi
 * (yeux, sourcils, nez…, 2026-11-14), avec ses variantes (« Aucun » si l'élément est facultatif) et sa couleur. La barre
 * défile ; seuls l'onglet ouvert et ses voisins sont rendus (chaque vignette est un rendu DiceBear).
 * L'avatar de base est celui du Profil : les initiales, sans aucun réglage (seul l'onglet Style reste, 2026-11-12). Aperçu fixe de l'avatar seul, sans cadre de rang ; Enregistrer s'active au premier changement.
 */
export function AvatarEditorScreen() {
  const t = useT()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const screenTop = useScreenTopInset()
  const { width: screenWidth } = useWindowDimensions()
  const tile = tileWidth(screenWidth)
  const me = useMe(useSessionUserId())
  const data = me.data
  const save = useUpdateAvatar(me.data?.userId ?? '')
  const showPremium = usePremiumSheet((state) => state.show)
  const initial = useMemo<AvatarConfig>(() => {
    const parsed = parseAvatarConfig(data?.avatarOptions)
    return parsed && parsed.style !== 'base' ? parsed : { style: 'base' }
  }, [data?.avatarOptions])
  const [choice, setChoice] = useState<AvatarConfig>(initial)
  const tabRef = useRef<string>('style')
  const seed = data?.userId ?? 'joutio'
  const style = styleOf(JSON.stringify(choice))
  const dicebear = style !== 'base'
  const definition = dicebear ? getAvatarStyle(style) : undefined
  const changed = JSON.stringify(choice) !== JSON.stringify(initial)
  const render = (config: AvatarConfig) => avatarSvg(JSON.stringify(config), seed) ?? undefined
  // Remonte un choix partiel de la page au choix complet, sans recréer de callback par page.
  const patch = useCallback((partial: AvatarConfig) => setChoice((current) => ({ ...current, ...partial })), [])

  const stylePage: TabsScrollPage<string> = {
    value: 'style',
    label: avatarT('avatar.editor.style'),
    content: <StyleTab choice={choice} onChoose={setChoice} onPremium={showPremium} />,
  }

  const sections = definition ? definition.groups.flatMap((group) => group.sections) : []
  const values = ['style', ...sections.map((item) => item.id)]
  const sectionPages: TabsScrollPage<string>[] = sections.map((item) => ({
    value: item.id,
    label: avatarT(item.labelKey),
    content: <SectionPage item={item} choice={choice} seed={seed} width={tile} onPatch={patch} />,
  }))
  const pages = [stylePage, ...sectionPages]

  return (
    <TopBannerFrame style={{ backgroundColor: colors.bg }}>
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: screenTop, paddingBottom: insets.bottom }}>
        <MobileTopBar
          variant="modal"
          title={t('avatar.title')}
          cancel={t('topic.cancel')}
          confirm={t('settings.save')}
          confirmLoading={save.isPending}
          confirmDisabled={!changed || save.isPending}
          onCancel={() => router.back()}
          onConfirm={() => {
            save.mutate({ avatarOptions: JSON.stringify(choice) }, { onSuccess: () => router.back(), onError: profileSaveError })
          }}
        />
        <View style={{ alignItems: 'center', gap: tokens.space[3], paddingVertical: tokens.space[4] }}>
          <Avatar name={data?.pseudonym ?? t('common.me')} src={render(choice)} size="preview" />
        </View>
        <View style={{ flex: 1 }}>
          <TabsScrollView<string>
            key={style}
            label={t('avatar.tabs')}
            initialValue={values.includes(tabRef.current) ? tabRef.current : 'style'}
            onTabChange={(next) => {
              tabRef.current = next
            }}
            pages={pages}
            scrollToTopPill={false}
            scrollableTabs={pages.length > 4}
            refreshable={false}
          />
        </View>
      </View>
    </TopBannerFrame>
  )
}
