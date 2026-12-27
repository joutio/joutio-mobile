import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { create } from 'zustand'
import { Avatar } from '../atoms/avatar'
import { useTransitionDone } from '../lib/use-transition-done'
import { useReducedMotion } from '../motion'
import type { TierCode } from '../tokens.generated'

type Side = 'me' | 'opponent'
type Rect = { x: number; y: number; size: number }
type Face = { name: string; src?: string; tier?: TierCode }
type Flight = { face: Face; from?: Rect; to?: Rect }
/** Vue hôte mesurable. */
export type MeasurableView = ComponentRef<typeof View>

const FLIGHT_MS = 700
/** Départ et arrivée en douceur (lab). */
const EASING = Easing.bezier(0.65, 0, 0.35, 1)

/**
 * Vol des avatars de « Adversaire trouvé » vers le salon (`matchmaking.md` § 1, lab `SeatFlight`). Les deux pages sont
 * des routes : les copies vivent au-dessus d'elles, de la place mesurée au départ (`departSeat`) à celle que la page
 * d'arrivée mesure une fois affichée (`SeatTarget`).
 */
const useFlights = create<{ active: boolean; flights: Partial<Record<Side, Flight>> }>(() => ({ active: false, flights: {} }))

export const clearSeatFlight = () => useFlights.setState({ active: false, flights: {} })

/** Mesure l'avatar de départ ; sa copie le recouvre aussitôt. */
export function departSeat(node: MeasurableView | null, face: Face) {
  node?.measureInWindow((x, y, width) => useFlights.setState({ active: true, flights: { opponent: { face, from: { x, y, size: width } } } }))
}

/** Place d'arrivée d'un avatar : masquée tant que sa copie vole. */
export function SeatTarget({ side, face, children }: { side: Side; face: Face; children: ReactNode }) {
  const node = useRef<MeasurableView>(null)
  const flying = useFlights((state) => state.active)
  const entered = useTransitionDone()

  useEffect(() => {
    if (!flying || !entered) return
    node.current?.measureInWindow((x, y, width) =>
      useFlights.setState(({ flights }) => ({ flights: { ...flights, [side]: { face, from: flights[side]?.from, to: { x, y, size: width } } } })),
    )
    // Une mesure par vol : la copie part dès que sa place est connue.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flying, entered])

  return (
    <View ref={node} collapsable={false} style={{ opacity: flying ? 0 : 1 }}>
      {children}
    </View>
  )
}

function Flyer({ flight: { face, from, to }, onLanded }: { flight: Flight; onLanded: () => void }) {
  const reduced = useReducedMotion()
  const progress = useSharedValue(0)
  const size = to?.size ?? from?.size ?? 0

  useEffect(() => {
    if (!to) return
    progress.value = withTiming(1, { duration: reduced ? 0 : FLIGHT_MS, easing: EASING }, (finished) => {
      if (finished) scheduleOnRN(onLanded)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to])

  // Sans place de départ (le mien) : depuis la gauche, hors champ avec son cadre.
  const start = from ?? (to && { x: -to.size * 1.4, y: to.y, size: to.size })
  const style = useAnimatedStyle(() => {
    if (!start) return { opacity: 0 }
    const end = to ?? start
    const p = progress.value
    const current = start.size + (end.size - start.size) * p
    // La copie est posée à sa taille d'arrivée : la mise à l'échelle part de son centre.
    const shift = (current - size) / 2
    return { opacity: 1, transform: [{ translateX: start.x + (end.x - start.x) * p + shift }, { translateY: start.y + (end.y - start.y) * p + shift }, { scale: current / size }] }
  })

  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size }, style]}>
      <Avatar name={face.name} src={face.src} tier={face.tier} size="xxl" decorative />
    </Animated.View>
  )
}

/** Couche des copies, au-dessus des écrans ; son origine est celle de la fenêtre. */
export function SeatFlightHost() {
  const flights = useFlights((state) => state.flights)
  const landed = useRef(new Set<Side>())
  const sides = Object.keys(flights) as Side[]
  useEffect(() => {
    if (sides.length === 0) landed.current.clear()
  }, [sides.length])
  const land = (side: Side) => {
    landed.current.add(side)
    if (landed.current.size >= Object.values(useFlights.getState().flights).filter((flight) => flight.to).length) clearSeatFlight()
  }
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {sides.map((side) => {
        const flight = flights[side]
        return flight && <Flyer key={side} flight={flight} onLanded={() => land(side)} />
      })}
    </View>
  )
}
