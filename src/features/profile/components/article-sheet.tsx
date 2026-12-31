import { acquisitionDay, type CosmeticSummary } from '@joutio/client/player'
import { View } from 'react-native'
import { Button, MobileSheet, ProgressBar, Text, TierMedal, tokens, useTheme } from '@/design-system'
import { openAvatarEditor } from '@/features/avatar/lib/open-avatar-editor'
import { usePremiumSheet } from '@/features/premium/premium-store'
import { useLanguage, useT } from '@/lib/i18n'
import { iconOf } from '../lib/badges'
import { ArticleVisual } from './article-list'

/** Le badge qui donne l'article : gagné, son jour ; sinon, ce qu'il faut faire et où en est le joueur. */
function Origin({ article }: { article: CosmeticSummary }) {
  const t = useT()
  const language = useLanguage()
  const { colors, radius } = useTheme()
  const { badge, acquiredAt } = article
  if (!badge) return null
  return (
    <View style={{ gap: tokens.space[4], borderRadius: radius.md, backgroundColor: colors.raised, padding: tokens.space[5] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[4] }}>
        <TierMedal tier={badge.tier} icon={iconOf(badge.family)} size={40} state={acquiredAt ? 'earned' : 'locked'} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="callout" weight="600">
            {acquiredAt ? t('collection.earnedOn', { date: acquisitionDay(acquiredAt, language) }) : badge.criterion}
          </Text>
          <Text variant="caption" color="muted" numberOfLines={1}>
            {badge.name}
          </Text>
        </View>
        {!acquiredAt && (
          <Text variant="caption" color="muted" style={{ fontVariant: ['tabular-nums'] }}>
            {badge.count}
          </Text>
        )}
      </View>
      {!acquiredAt && <ProgressBar onRaised value={badge.progress} accessibilityLabel={badge.criterion} />}
    </View>
  )
}

/** Un article du Coffre (`coffre.md` § 2) : à quoi il sert une fois utilisable, comment l'obtenir sinon. */
export function ArticleSheet({ article, open, onClose }: { article?: CosmeticSummary; open: boolean; onClose: () => void }) {
  const t = useT()
  const showPremium = usePremiumSheet((state) => state.show)
  // Aucun badge ne le donne : Premium est la seule façon de l'avoir.
  const premiumOnly = article !== undefined && !article.usable && !article.badge
  const discoverPremium = () => {
    onClose()
    showPremium()
  }
  const customize = () => {
    onClose()
    openAvatarEditor(article?.avatarTrait?.trait)
  }
  return (
    <MobileSheet
      open={open}
      onClose={onClose}
      title={article?.title ?? ''}
      subtitle={article?.kind}
      footer={
        article?.usable && !article.emote ? (
          <Button full onPress={customize}>
            {t('collection.customize')}
          </Button>
        ) : premiumOnly ? (
          <Button full onPress={discoverPremium}>
            {t('profile.discoverPremium')}
          </Button>
        ) : undefined
      }
    >
      {article && (
        <View style={{ gap: tokens.space[5] }}>
          <View style={{ alignItems: 'center' }}>
            <ArticleVisual article={article} usable={article.usable} size="xxl" />
          </View>
          {article.usable && <Text align="center">{article.use}</Text>}
          {article.premiumNote && (
            <Text variant="callout" color="muted" align="center">
              {article.premiumNote}
            </Text>
          )}
          <Origin article={article} />
        </View>
      )}
    </MobileSheet>
  )
}
