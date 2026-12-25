import { memo, type ReactNode } from 'react'

/**
 * Garde le dernier rendu d'une surface qui se ferme : une feuille en train de partir montre encore son attente, jamais
 * le libellé au repos (`button.md` § Attente d'une action).
 */
export const KeptWhileClosed = memo(
  ({ children }: { open: boolean; children: ReactNode }) => <>{children}</>,
  (_, next) => !next.open,
)
