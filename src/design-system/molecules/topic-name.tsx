import { useState } from 'react'
import { useWindowDimensions, View, type TextLayoutEvent } from 'react-native'
import { OfficialBadge } from '../atoms/premium-badge'
import { Text } from '../atoms/text'

export interface TopicNameProps {
  title: string
  official: boolean
}

/** Lignes au plus. */
const LINES = 2
/** Place de l'ellipse et du badge, en caractères : première coupe essayée. */
const TAIL = 4
/** L'espace insécable garde le badge sur la ligne du dernier mot. */
const GLUE = String.fromCharCode(160)

/** Le nom coupé à `length` caractères ; sans coupe, le nom entier. */
const cutName = (title: string, length: number | undefined) => (length === undefined ? title : `${Array.from(title).slice(0, length).join('').trimEnd()}…`)

/**
 * Nom d'un sujet centré, sur deux lignes au plus. Le badge Officiel suit le dernier mot, ou l'ellipse d'un nom trop long : il
 * est toujours visible. `numberOfLines` l'emporterait avec la fin du nom, la coupe est donc mesurée avec lui.
 */
export function TopicName({ title, official }: TopicNameProps) {
  const { width, fontScale } = useWindowDimensions()
  if (!official)
    return (
      <Text variant="callout" align="center" numberOfLines={LINES}>
        {title}
      </Text>
    )
  // Un autre nom, une autre largeur ou une autre taille de texte : la mesure repart du nom entier.
  return <OfficialName key={`${title}-${width}-${fontScale}`} title={title} />
}

function OfficialName({ title }: { title: string }) {
  const [length, setLength] = useState<number>()
  const content = (
    <>
      {cutName(title, length)}
      {GLUE}
      <OfficialBadge size={14} />
    </>
  )
  // Raccourci jusqu'à ce que le nom, l'ellipse et le badge tiennent ensemble.
  const onTextLayout = ({ nativeEvent: { lines } }: TextLayoutEvent) => {
    if (lines.length <= LINES || length === 0) return
    const visible = Array.from(lines.slice(0, LINES).map(({ text }) => text).join('')).length
    setLength(length === undefined ? Math.max(0, visible - TAIL) : length - 1)
  }
  return (
    <View>
      <Text variant="callout" align="center" numberOfLines={LINES}>
        {content}
      </Text>
      {/* La mesure, sans limite de lignes : jamais peinte ni lue. */}
      <Text
        variant="callout"
        align="center"
        onTextLayout={onTextLayout}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ position: 'absolute', left: 0, right: 0, opacity: 0 }}
      >
        {content}
      </Text>
    </View>
  )
}
