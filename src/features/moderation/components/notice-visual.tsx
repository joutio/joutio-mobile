import type { ContentNoticeItem } from '@joutio/client/moderation'
import { View } from 'react-native'
import { LinkSimpleIcon, TopicVisual, useTheme } from '@/design-system'

/** Le visuel du sujet visé, sinon un lien. */
export function NoticeVisual({ topic }: Pick<ContentNoticeItem, 'topic'>) {
  const { colors, radius } = useTheme()
  if (topic) return <TopicVisual category={topic.category} pictogram={topic.pictogramUrl ?? undefined} image={topic.bannerUrl ?? undefined} />
  return (
    <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.raised }}>
      <LinkSimpleIcon size={20} color={colors.muted} />
    </View>
  )
}
