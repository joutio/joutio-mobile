import type { CosmeticLook, CosmeticSummary } from '@joutio/client/player'
import { View } from 'react-native'
import { ArticleRow, Avatar, AVATAR_SIZES, Emote, greyscaleSvg, ListGroup } from '@/design-system'
import { useAvatarPreview } from '@/features/avatar/lib/avatar-preview'

/** `md` dans une ligne, `xxl` dans la feuille, `hero` une fois gagné. */
const EMOTE_SIZES = { md: 32, xxl: 72, hero: 144 } as const

interface ArticleVisualProps {
  article: CosmeticLook
  /** Pas encore utilisable, il est éteint, sans cadenas. */
  usable?: boolean
  size?: keyof typeof EMOTE_SIZES
}

/** Un article du Coffre : pour un style ou un trait, mon avatar qui le porte ; une emote, son pictogramme. */
export function ArticleVisual({ article, usable = true, size = 'md' }: ArticleVisualProps) {
  const svg = useAvatarPreview(article)
  if (article.emote) {
    const box = AVATAR_SIZES[size]
    return (
      <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center', opacity: usable ? 1 : 0.5 }}>
        <Emote code={article.emote} size={EMOTE_SIZES[size]} grey={!usable} />
      </View>
    )
  }
  return (
    <View style={{ opacity: usable ? 1 : 0.5 }}>
      <Avatar name={article.title} src={svg && !usable ? greyscaleSvg(svg) : svg} size={size} decorative />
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
          visual={<ArticleVisual article={article} usable={article.usable} />}
          title={article.title}
          sub={article.kind}
          onOpen={() => onOpen(article)}
          last={index === articles.length - 1}
        />
      ))}
    </ListGroup>
  )
}
