// client/src/pages/Midgard/mylist/EmptyNotice.jsx
import EmptyHint from '../EmptyHint'
import { emptyMessage, EMPTY_TAB_TITLE } from './listConfig'

// ── Empty / error states ─────────────────────────────────────────────────────
// A filter with no match offers to clear that filter (the text, the tag,
// the smart list, then the types); an empty tab goes back to All; an
// empty list points to the Archive.
export function EmptyNotice({ status, searchQuery, typesNarrowed, narrowed, tag, smart, weekOnly, total, onClearFilter, onClearTag, onClearSmart, onShowAllTypes, onShowAll, compact }) {
  const archive = { label: 'Open the Archive', to: '?page=Archive' }
  if (total && (searchQuery || typesNarrowed || narrowed)) {
    const action = searchQuery ? { label: 'Clear filter', onClick: onClearFilter }
      : tag ? { label: 'Clear tag', onClick: onClearTag }
      : smart ? { label: 'Clear smart list', onClick: onClearSmart }
      : { label: 'Show all types', onClick: onShowAllTypes }
    return (
      <EmptyHint
        compact={compact}
        title="No titles match"
        text={searchQuery || !narrowed ? emptyMessage(status, searchQuery, typesNarrowed) : narrowed}
        action={action}
      />
    )
  }
  if (!total) {
    return (
      <EmptyHint
        compact={compact}
        title="Your list is empty"
        text="Look through the Archive and add the ones that call to you."
        action={archive}
      />
    )
  }
  return (
    <EmptyHint
      compact={compact}
      title={weekOnly ? 'Nothing being watched or planned' : EMPTY_TAB_TITLE[status] || 'Nothing here yet'}
      text={weekOnly ? 'Titles you’re watching or plan to watch will gather here.' : `Titles you mark “${status}” will gather here.`}
      action={{ label: 'Show all', onClick: onShowAll }}
      secondary={archive}
    />
  )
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
