// The realm's one Undo toast ("Removed “X” — Undo"). It lives in Alfheim's
// root, so it outlasts the form or card that removed something; anything in
// the realm shows it through showUndo() from listStore.
import { useEffect } from 'react'
import UndoToast, { useUndoToast } from '../../components/UndoToast'
import { subscribeUndo } from './listStore'
import { C } from './theme'

export default function RealmUndo() {
  const undo = useUndoToast()
  const { show } = undo
  useEffect(() => subscribeUndo(show), [show])
  return <UndoToast {...undo.props} accent={C.primary} />
}
