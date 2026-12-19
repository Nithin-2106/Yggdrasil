import Top10Board from '../../../components/dashboard/Top10Board'
import { announce } from '../realmToast'
import { VAL_TOP10 } from './top10Adapter'

// ── 4. TOP 10 ── (the shared board, with Valhalla's adapter)
export default function Top10Section({ isCompact }) {
  return <Top10Board adapter={VAL_TOP10} showUndo={announce} isCompact={isCompact} />
}
