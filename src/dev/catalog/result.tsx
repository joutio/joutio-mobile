import { router } from '@/shared/navigation/router'
import { useState } from 'react'
import { View } from 'react-native'

const close = () => (router.canGoBack() ? router.back() : router.replace('/catalog'))
import { BadgeUnlock, EloSummary, LightningIcon, MasteryRing, RankPromotion, TitleUnlock, tokens, UnlockSequence } from '@/design-system'
import { Specimen } from './kit'
import { ResultProgress } from '@/features/duel/components/result-progress'

/** Séquence de déblocages (`resultat.md` §§ 1-3) : rang, titre, puis badge, balayables, chacun en plein écran. */
export function UnlockSequenceDemo() {
  const [step, setStep] = useState(0)
  const [worn, setWorn] = useState(false)
  const pages = [
    <RankPromotion key="rank" from="OR" tier="PLATINE" next="EMERAUDE" name="Nadjim" text="Ton cadre change sur ton profil et en duel." nextRule="à 1 200." />,
    <TitleUnlock
      key="title"
      tier="OR"
      title="Connétable"
      topic="Histoire de France"
      text="Porte-le : il s'affiche sous ton nom, sur ton profil et en duel."
      next="PLATINE"
      nextRule="à 9 000 points d'expérience."
      worn={worn}
      onWear={() => setWorn(true)}
    />,
    <BadgeUnlock
      key="badge"
      tier="OR"
      badge="Réflexe absolu"
      family="Rapidité"
      icon={LightningIcon}
      text="30 bonnes réponses en moins de 3 s dans tes duels entre joueurs."
      next="PLATINE"
      nextRule="à 100 réponses rapides."
      reward={{ label: 'Essayer Micah' }}
    />,
  ]
  return <UnlockSequence pages={pages} step={step} onStepChange={setStep} onDone={close} />
}

/** Le rang après la partie (`resultat.md` § 4) : gain, perte, descente, rang maximal. */
export function EloSummaryDemo() {
  const platinum = { rank: 'Platine', at: 1000 }
  return (
    <>
      <Specimen label="Gain">
        <EloSummary elo={1002} delta={14} rank="Platine" floor={1000} next={{ rank: 'Émeraude', at: 1200 }} />
      </Specimen>
      <Specimen label="Perte">
        <EloSummary elo={972} delta={-16} rank="Or" floor={800} next={platinum} />
      </Specimen>
      <Specimen label="Descente de rang">
        <EloSummary elo={992} delta={-16} rank="Or" floor={800} next={platinum} />
      </Specimen>
      <Specimen label="Écran court">
        <EloSummary elo={856} delta={0} rank="Or" floor={800} next={platinum} compact />
      </Specimen>
      <Specimen label="Rang maximal">
        <EloSummary elo={2140} delta={8} rank="Maître" floor={2000} />
      </Specimen>
    </>
  )
}

/** La maîtrise du sujet : en cours de calcul, acquise, palier maximal. */
export function MasteryRingDemo() {
  return (
    <>
      <Specimen label="XP comptée">
        <MasteryRing tier="Or" next="Platine" gained={130} remaining={166} size={150} />
      </Specimen>
      <Specimen label="En attente">
        <MasteryRing tier="Or" next="Platine" gained={0} remaining={0} size={130} state="pending" />
      </Specimen>
      <Specimen label="Palier maximal">
        <MasteryRing tier="Maître" gained={130} remaining={0} size={104} />
      </Specimen>
    </>
  )
}

/** Zone de progression du résultat : la hauteur disponible décide, une page par bloc ou les deux empilés. */
export function ResultProgressDemo() {
  const rank = <EloSummary elo={992} delta={-16} rank="Or" floor={800} next={{ rank: 'Platine', at: 1000 }} />
  const mastery = (size: number) => <MasteryRing tier="Or" next="Platine" gained={130} remaining={166} size={size} />
  return (
    <>
      {[
        { label: 'Paginée', height: 320 },
        { label: 'Empilée', height: 520 },
      ].map(({ label, height }) => (
        <Specimen key={label} label={label}>
          <View style={{ alignSelf: 'stretch', height, paddingHorizontal: tokens.space[5] }}>
            <ResultProgress compact={false} rank={rank} mastery={mastery} />
          </View>
        </Specimen>
      ))}
    </>
  )
}
