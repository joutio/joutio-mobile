import type { Ref } from 'react'

/** Pose `node` sur la ref d'un appelant, fonction ou objet, quand le composant garde aussi la sienne. */
export function assignRef<T>(ref: Ref<T> | undefined, node: T | null) {
  if (typeof ref === 'function') ref(node)
  else if (ref) ref.current = node
}
