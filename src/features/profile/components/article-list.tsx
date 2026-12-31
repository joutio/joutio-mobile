import { articleSubtitle, articleValue, type ArticleSummary } from '@joutio/client/player'
import { View } from 'react-native'
import { ArticleRow, Avatar, greyscaleSvg, ListGroup } from '@/design-system'
import { useAvatarPreview } from '@/features/avatar/lib/avatar-preview'
import { useLanguage, useT } from '@/lib/i18n'

/** Un article du Coffre : pour un style, mon avatar dans ce style. Pas encore utilisable, il est éteint, sans cadenas. */
export function ArticleVisual({ article, large = false }: { article: ArticleSummary; large?: boolean }) {
  const preview = useAvatarPreview()
  const svg = article.avatarStyle ? preview(article.avatarStyle) : undefined
  return (
    <View style={{ opacity: article.usable ? 1 : 0.5 }}>
      <Avatar name={article.title} src={svg && !article.usable ? greyscaleSvg(svg) : svg} size={large ? 'xxl' : 'md'} decorative />
    </View>
  )
}

/** Les articles du Coffre, dans l'onglet du profil et sur sa page. */
export function ArticleList({ articles, onOpen }: { articles: readonly ArticleSummary[]; onOpen: (article: ArticleSummary) => void }) {
  const t = useT()
  const language = useLanguage()
  return (
    <ListGroup surface="surface">
      {articles.map((article, index) => (
        <ArticleRow
          key={article.code}
          visual={<ArticleVisual article={article} />}
          title={article.title}
          sub={articleSubtitle(article, t)}
          value={articleValue(article, language)}
          onOpen={() => onOpen(article)}
          last={index === articles.length - 1}
        />
      ))}
    </ListGroup>
  )
}
