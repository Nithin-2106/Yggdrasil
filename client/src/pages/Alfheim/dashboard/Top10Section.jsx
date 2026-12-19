import Top10Board from '../../../components/dashboard/Top10Board'
import { showUndo } from '../listStore'
import { ALF_TOP10 } from './top10Adapter'

// ── 4. TOP 10 ── (the shared board, with Alfheim's adapter)
export default function Top10Section({ isCompact }) {
  return <Top10Board adapter={ALF_TOP10} showUndo={showUndo} isCompact={isCompact} />
}
