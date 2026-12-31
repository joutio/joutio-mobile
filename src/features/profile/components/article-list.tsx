import type { CosmeticSummary } from '@joutio/client/player'
import { View } from 'react-native'
import { ArticleRow, Avatar, AVATAR_SIZES, Emote, greyscaleSvg, ListGroup } from '@/design-system'
import { useAvatarPreview } from '@/features/avatar/lib/avatar-preview'

/** Un article du Coffre : pour un style, mon avatar dans ce style ; une emote, son pictogramme. Pas encore utilisable, il est éteint, sans cadenas. */
export function ArticleVisual({ article, large = false }: { article: CosmeticSummary; large?: boolean }) {
  const preview = useAvatarPreview()
  if (article.emote) {
    const box = AVATAR_SIZES[large ? 'xxl' : 'md']
    return (
      <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center', opacity: article.usable ? 1 : 0.5 }}>
        <Emote code={article.emote} size={large ? 72 : 32} grey={!article.usable} />
      </View>
    )
  }
  const svg = article.avatarStyle ? preview(article.avatarStyle) : undefined
  return (
    <View style={{ opacity: article.usable ? 1 : 0.5 }}>
      <Avatar name={article.title} src={svg && !article.usable ? greyscaleSvg(svg) : svg} size={large ? 'xxl' : 'md'} decorative />
    </View>
  )
}

/** Les articles du Coffre, dans l'onglet du profil et sur sa page. */
export function ArticleList({ articles, onOpen }: { articles: readonly CosmeticSummary[]; onOpen: (article: CosmeticSummary) => void }) {
  return (
    <ListGroup surface="surface">
      {articles.map((article, index) => (
        <ArticleRow
          key={article.code}
          visual={<ArticleVisual article={article} />}
          title={article.title}
          sub={article.kind}
          onOpen={() => onOpen(article)}
          last={index === articles.length - 1}
        />
      ))}
    </ListGroup>
  )
}
