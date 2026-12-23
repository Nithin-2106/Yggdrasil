import Top10Board from '../../../components/dashboard/Top10Board'
import { useMyList } from '../myListStore'
import { useRealm } from '../realmContext'

// ── 4. TOP 10 ── (the shared board, with the realm's adapter: one Top 10 per
// tab, the tabs in the header's right side)
export default function Top10Section({ isCompact }) {
  const { top10 } = useRealm()
  const myList = useMyList()
  return <Top10Board adapter={top10} showUndo={myList.showUndo} isCompact={isCompact} />
}
