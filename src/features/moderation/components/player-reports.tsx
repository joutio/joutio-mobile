import { playerReportCard, type AdminUserReportItem } from '@joutio/client/moderation'
import { View } from 'react-native'
import { ReportCard, tokens } from '@/design-system'
import { useLanguage, useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { playerAvatar } from '@/shared/utils/avatar'

/** Les signalements reçus par un joueur, une carte chacun ; `pseudonym` : celui qu'il porte aujourd'hui. */
export function PlayerReports({ reports, pseudonym }: { reports: readonly AdminUserReportItem[]; pseudonym: string | undefined }) {
  const t = useT()
  const language = useLanguage()
  return (
    <View style={{ gap: tokens.space[4] }}>
      {reports.map((item) => {
        const { report, reporter } = item
        return (
          <ReportCard
            key={report.reportId}
            {...playerReportCard(item, pseudonym, t, language)}
            author={reporter ? { name: reporter.pseudonym, src: playerAvatar(reporter) } : undefined}
            onOpenAuthor={reporter ? () => router.push({ pathname: '/moderation/player/[id]', params: { id: reporter.playerId } }) : undefined}
          />
        )
      })}
    </View>
  )
}
