// client/src/pages/Valhalla/mylist/EmptyNotice.jsx
import { pagePath } from '../links'
import { EmptyHint } from '../ui'

// ── Empty / error states ─────────────────────────────────────────────────────
// A short hint and one way forward: a filter that matches nothing can be
// cleared, an empty tab leads back to All, an empty list leads to the Archive.
export function EmptyNotice({ status, searchQuery, typeFiltered, listEmpty, tag, smartName, onClearFilter, onClearTag, onClearSmart, onShowAllTypes, onShowAll, compact }) {
  let message, action
  if (listEmpty) {
    message = 'Your list is empty — find a manga in the Archive to begin your saga'
    action  = { label: 'Open the Archive', to: pagePath('Archive') }
  } else if (searchQuery) {
    message = <>No titles match “{searchQuery}”{status !== 'All' ? ` in ${status}` : ''}</>
    action  = { label: 'Clear filter', onClick: onClearFilter }
  } else if (tag) {
    message = <>No titles tagged #{tag}{smartName ? ` in “${smartName}”` : status !== 'All' ? ` in ${status}` : ''}</>
    action  = { label: 'Clear tag', onClick: onClearTag }
  } else if (smartName) {
    message = <>Nothing in “{smartName}” right now</>
    action  = { label: 'Clear smart list', onClick: onClearSmart }
  } else if (typeFiltered) {
    message = 'No titles match the selected types'
    action  = { label: 'Show all types', onClick: onShowAllTypes }
  } else {
    message = status === 'Reading' ? 'Nothing being read right now' : `Nothing ${status === 'Plan to Read' ? 'planned to read' : status} yet`
    action  = { label: 'Back to All', onClick: onShowAll }
  }
  return <EmptyHint message={message} action={action} compact={compact} />
}

export function EmptyState({ colSpan, ...props }) {
  return (
    <tr>
      <td colSpan={colSpan}>
        <EmptyNotice {...props} />
      </td>
    </tr>
  )
}
