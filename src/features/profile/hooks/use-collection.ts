import { cosmeticOf, useCollectionScreen, type CosmeticSummary } from '@joutio/client/player'
import { useMemo, useState } from 'react'
import { useLanguage, useT } from '@/lib/i18n'

/** Le Coffre et l'article ouvert, le même dans l'onglet du profil et sur sa page. */
export function useCollection() {
  const t = useT()
  const language = useLanguage()
  const screen = useCollectionScreen()
  const data = screen.data
  const articles = useMemo(() => (data?.cosmetics ?? []).map((article) => cosmeticOf(article, t, language)), [data, t, language])
  const [opened, setOpened] = useState<CosmeticSummary['code']>()
  const [open, setOpen] = useState(false)
  return {
    screen,
    articles,
    /** L'article ouvert, relu avec l'écran ; il reste affiché pendant la fermeture. */
    sheet: { article: articles.find(({ code }) => code === opened), open, onClose: () => setOpen(false) },
    openArticle: (article: CosmeticSummary) => {
      setOpened(article.code)
      setOpen(true)
    },
  }
}
