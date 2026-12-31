import { router } from '@/shared/navigation/router'
import { useLocalSearchParams } from 'expo-router'
import { useMemo, useState, type ReactNode } from 'react'
import { useWindowDimensions, View } from 'react-native'
import {
  Avatar,
  Button,
  ColorSwatch,
  FormScreen,
  OptionTile,
  RadioGroup,
  SectionHeader,
  TabScrollView,
  TabsScrollView,
  tokens,
  type TabsScrollPage,
} from '@/design-system'
import { useSessionScreen } from '@joutio/client/account'
import { cosmeticOf, traitCosmeticOf, useAvatarScreen, type CosmeticSummary, type PlayerAvatar } from '@joutio/client/player'
import { ArticleSheet } from '@/features/profile/components/article-sheet'
import { t as avatarT } from '@/shared/avatar/i18n'
import { getAvatarStyle, humanizeVariant, NONE_LABEL_KEY, type AvatarStyleId, type AvatarStyleSection } from '@/shared/avatar/styles'
import { playerAvatar } from '@/shared/utils/avatar'
import { useAvatarDraft } from '../lib/avatar-draft'
import { BASE_AVATAR, withStyle } from '../lib/avatar-preview'
import { useLanguage, useT } from '@/lib/i18n'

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
 * L'avatar de base est celui du Profil : les initiales, sans aucun réglage (seul l'onglet Style reste, 2026-11-12). Aperçu fixe de l'avatar seul, sans cadre de rang ; Valider s'active au premier changement.
 * L'équipement (`AvatarScreen.loadout`) dit l'avatar porté et les styles accessibles ; Valider rend le choix à Éditer le profil, qui l'enregistre.
 */
export function AvatarEditorScreen() {
  const t = useT()
  const language = useLanguage()
  const { width: screenWidth } = useWindowDimensions()
  const tile = { width: tileWidth(screenWidth) }
  const pseudonym = useSessionScreen().data?.player?.pseudonym
  const screen = useAvatarScreen().data
  const draft = useAvatarDraft()
  const worn = draft.picked ?? screen?.loadout.avatar ?? BASE_AVATAR
  // Le choix part de l'avatar du brouillon, sinon de l'avatar porté ; tant que l'équipement n'est pas lu, il reste vide.
  const [picked, setChoice] = useState<PlayerAvatar | null>(null)
  const choice = picked ?? worn
  const params = useLocalSearchParams<{ tab?: string }>()
  const [tab, setTab] = useState(params.tab ?? 'style')
  const seed = screen?.loadout.playerId ?? 'joutio'
  const style = choice.style
  const definition = style !== 'BASE' ? getAvatarStyle(style.toLowerCase() as AvatarStyleId) : undefined
  const changed = picked !== null && JSON.stringify(picked) !== JSON.stringify(worn)
  const render = (avatar: PlayerAvatar) => playerAvatar({ playerId: seed, avatar })
  const articles = useMemo(() => (screen?.cosmetics ?? []).map((cosmetic) => cosmeticOf(cosmetic, t, language)), [screen, t, language])
  const [locked, setLocked] = useState<CosmeticSummary>()
  const [lockedOpen, setLockedOpen] = useState(false)
  const showLocked = (article?: CosmeticSummary) => {
    setLocked(article)
    setLockedOpen(true)
  }
  const set = (patch: Record<string, string>) => setChoice({ ...choice, traits: { ...choice.traits, ...patch } })

  const section = (item: AvatarStyleSection) => (
    <View key={item.id} style={{ gap: tokens.space[6] }}>
      {item.variantField && item.variants && (
        <RadioGroup label={avatarT(item.labelKey)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: TILE_GAP }}>
          {[...(item.allowsNone ? ['none'] : []), ...item.variants].map((variant) => {
            const field = item.variantField as string
            const current = choice.traits[field] ?? definition?.defaults[field]
            const article = traitCosmeticOf(articles, { style, trait: field, value: variant })
            return (
              <OptionTile
                key={variant}
                label={variant === 'none' ? avatarT(NONE_LABEL_KEY) : variantLabel(item, variant)}
                image={render({ ...choice, traits: { ...choice.traits, [field]: variant } }) ?? ''}
                selected={current === variant}
                locked={article && !article.usable}
                // Ce qui est verrouillé vient de l'écran : rien à choisir avant lui.
                onSelect={screen ? () => set({ [field]: variant }) : undefined}
                onLocked={() => showLocked(article)}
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
      <TabScrollView contentContainerStyle={PAGE}>
        <RadioGroup label={t('mobile.avatar.styleLabel')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: TILE_GAP }}>
          {articles.map((article) => {
            const { avatarStyle } = article
            if (!avatarStyle) return null
            return (
              <OptionTile
                key={article.code}
                label={article.title}
                name={pseudonym}
                image={render(withStyle(choice, avatarStyle))}
                selected={avatarStyle === style}
                locked={!article.usable}
                onSelect={() => setChoice(withStyle(choice, avatarStyle))}
                onLocked={() => showLocked(article)}
                style={tile}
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
    <FormScreen
      title={t('avatar.title')}
      back={t('profile.edit')}
      onBack={() => router.back()}
      fill
      overlay={<ArticleSheet article={locked} open={lockedOpen} onClose={() => setLockedOpen(false)} />}
      footer={
        <Button
          full
          size="L"
          disabled={!changed}
          onPress={() => {
            draft.validate(choice)
            router.back()
          }}
        >
          {t('account.validate')}
        </Button>
      }
    >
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
    </FormScreen>
  )
}
