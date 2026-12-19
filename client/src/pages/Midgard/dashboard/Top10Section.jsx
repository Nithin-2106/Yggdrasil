import Top10Board from '../../../components/dashboard/Top10Board'
import { useMyList } from '../myListStore'
import { MID_TOP10 } from './top10Adapter'

// ── 4. TOP 10 ── (the shared board, with Midgard's adapter: one Top 10 per
// region, the tabs in the header's right side)
export default function Top10Section({ isCompact }) {
  const myList = useMyList()
  return <Top10Board adapter={MID_TOP10} showUndo={myList.showUndo} isCompact={isCompact} />
}
