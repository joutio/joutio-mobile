import { router } from '@/shared/navigation/router'
import { useMemo, useState, type ReactNode } from 'react'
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
  useTheme,
  type TabsScrollPage,
  TopBannerFrame,
  toast,
  useScreenTopInset,
} from '@/design-system'
import { useSessionScreen } from '@joutio/client/account'
import { useAvatarScreen, useWearAvatar, type PlayerAvatar } from '@joutio/client/player'
import { usePremiumSheet } from '@/features/premium/premium-store'
import { t as avatarT } from '@/shared/avatar/i18n'
import { getAvatarStyle, humanizeVariant, NONE_LABEL_KEY, type AvatarStyleId, type AvatarStyleSection } from '@/shared/avatar/styles'
import { playerAvatar } from '@/shared/utils/avatar'
import { BASE_AVATAR, withStyle } from '../lib/avatar-preview'
import { avatarStylesOf } from '../lib/avatar-styles'
import { useT } from '@/lib/i18n'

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

/**
 * Éditeur d'avatar (`avatar.md`), identique à `joutio-web` : onglet Style, puis **un onglet par partie** du style choisi
 * (yeux, sourcils, nez…, 2026-11-14), avec ses variantes (« Aucun » si l'élément est facultatif) et sa couleur. La barre
 * défile ; seuls l'onglet ouvert et ses voisins sont rendus (chaque vignette est un rendu DiceBear).
 * L'avatar de base est celui du Profil : les initiales, sans aucun réglage (seul l'onglet Style reste, 2026-11-12). Aperçu fixe de l'avatar seul, sans cadre de rang ; Enregistrer s'active au premier changement.
 * Le casier (`AvatarScreen.locker`) dit l'avatar porté et les styles accessibles ; Enregistrer le porte.
 */
export function AvatarEditorScreen() {
  const t = useT()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const screenTop = useScreenTopInset()
  const { width: screenWidth } = useWindowDimensions()
  const tile = { width: tileWidth(screenWidth) }
  const pseudonym = useSessionScreen().data?.player?.pseudonym
  const screen = useAvatarScreen().data
  const save = useWearAvatar()
  const showPremium = usePremiumSheet((state) => state.show)
  const worn = screen?.locker.avatar ?? BASE_AVATAR
  // Le choix part de l'avatar porté ; tant que le casier n'est pas lu, il reste vide.
  const [picked, setChoice] = useState<PlayerAvatar | null>(null)
  const choice = picked ?? worn
  const [tab, setTab] = useState<string>('style')
  const seed = screen?.locker.playerId ?? 'joutio'
  const style = choice.style
  const definition = style !== 'BASE' ? getAvatarStyle(style.toLowerCase() as AvatarStyleId) : undefined
  const changed = picked !== null && JSON.stringify(picked) !== JSON.stringify(worn)
  const render = (avatar: PlayerAvatar) => playerAvatar({ playerId: seed, avatar })
  const styles = useMemo(() => (screen ? avatarStylesOf(screen.locker, screen.micah) : []), [screen])
  const set = (patch: Record<string, string>) => setChoice({ ...choice, traits: { ...choice.traits, ...patch } })

  const section = (item: AvatarStyleSection) => (
    <View key={item.id} style={{ gap: tokens.space[6] }}>
      {item.variantField && item.variants && (
        <RadioGroup label={avatarT(item.labelKey)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: TILE_GAP }}>
          {[...(item.allowsNone ? ['none'] : []), ...item.variants].map((variant) => {
            const field = item.variantField as string
            const current = choice.traits[field] ?? definition?.defaults[field]
            return (
              <OptionTile
                key={variant}
                label={variant === 'none' ? avatarT(NONE_LABEL_KEY) : variantLabel(item, variant)}
                image={render({ ...choice, traits: { ...choice.traits, [field]: variant } }) ?? ''}
                selected={current === variant}
                onSelect={() => set({ [field]: variant })}
                style={tile}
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
              const field = item.colorField as string
              return (
                <ColorSwatch
                  key={color}
                  color={color}
                  label={t('avatar.colorN', { label: item.colorLabelKey ? avatarT(item.colorLabelKey) : avatarT('avatar.color'), n: index + 1 })}
                  selected={(choice.traits[field] ?? definition?.defaults[field]) === color}
                  onSelect={() => set({ [field]: color })}
                />
              )
            })}
          </RadioGroup>
        </Section>
      )}
    </View>
  )

  const stylePage: TabsScrollPage<string> = {
    value: 'style',
    label: avatarT('avatar.editor.style'),
    content: (
      <TabScrollView contentContainerStyle={{ ...PAGE, gap: tokens.space[4] }}>
        <RadioGroup label={t('mobile.avatar.styleLabel')} style={{ gap: tokens.space[4] }}>
          {styles.map((entry) => {
            const active = entry.style === style
            return (
              <RewardCard
                key={entry.style}
                title={entry.title}
                rule={entry.rule}
                progress={entry.progress}
                progressLabel={entry.progressLabel}
                state={active ? 'active' : entry.usable ? 'unlocked' : entry.state}
                image={render(withStyle(choice, entry.style))}
                avatarName={pseudonym}
                onSelect={entry.usable ? () => setChoice(withStyle(choice, entry.style)) : undefined}
                cta={entry.state === 'premium' ? { label: t('profile.discoverPremium'), onPress: () => showPremium() } : undefined}
              />
            )
          })}
        </RadioGroup>
      </TabScrollView>
    ),
  }

  const sections = definition ? definition.groups.flatMap((group) => group.sections) : []
  const values = ['style', ...sections.map((item) => item.id)]
  const current = values.includes(tab) ? tab : 'style'
  const active = values.indexOf(current)
  const sectionPages: TabsScrollPage<string>[] = sections.map((item, index) => ({
    value: item.id,
    label: avatarT(item.labelKey),
    // Fenêtre de rendu : l'onglet ouvert et ses voisins, pour un balayage sans page blanche.
    content: <TabScrollView contentContainerStyle={PAGE}>{Math.abs(index + 1 - active) <= 1 ? section(item) : null}</TabScrollView>,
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
            save.mutate(
              { body: choice },
              { onSuccess: () => router.back(), onError: () => toast.error(t('settings.saveError'), { description: t('home.errorText') }) },
            )
          }}
        />
        <View style={{ alignItems: 'center', gap: tokens.space[3], paddingVertical: tokens.space[4] }}>
          <Avatar name={pseudonym ?? t('common.me')} src={render(choice)} size="preview" />
        </View>
        <View style={{ flex: 1 }}>
          <TabsScrollView<string>
            key={style}
            label={t('avatar.tabs')}
            value={current}
            onChange={setTab}
            pages={pages}
            scrollToTopPill={false}
            scrollableTabs={pages.length > 4}
          />
        </View>
      </View>
    </TopBannerFrame>
  )
}
