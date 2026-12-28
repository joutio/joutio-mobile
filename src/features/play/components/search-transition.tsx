import { AboveSheets, SearchIntro } from '@/design-system'
import { useSearchTransition } from '../lib/search-transition'

export function SearchTransitionHost() {
  const running = useSearchTransition((state) => state.running)
  return running && <Transition />
}

function Transition() {
  const load = useSearchTransition((state) => state.load)
  const ready = useSearchTransition((state) => state.ready)
  const progress = useSearchTransition((state) => state.progress)
  const clear = useSearchTransition((state) => state.clear)

  // Au-dessus de la feuille, qui se ferme en même temps : les volets partent des bords de l'écran.
  return (
    <AboveSheets>
      <SearchIntro ready={ready} progress={progress} onHeld={load ?? undefined} onComplete={clear} />
    </AboveSheets>
  )
}
