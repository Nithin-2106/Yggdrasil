// The add/edit form for one list entry.
// animeData:     fresh AniList media, or null (edit-only, e.g. from My List or
//                when AniList failed to load).
// existingEntry: the saved list entry, or null to add a new one.
// onSaved(entry) gets the server's response (the saved entry when the API
// returns it); onDeleted(id) gets the deleted entry's _id.
// onFoundExisting(entry), optional: adding hit "already in your list" (the
// page's lookup had failed), so the form switched to the stored entry.
import EntryForm from '../../components/entry/EntryForm'
import { look } from './look'
import { STATUS_CONFIG } from './entryShared'
import { useEntryForm } from './entry/useEntryForm'

const KIT = { look, statuses: STATUS_CONFIG, unit: 'Episode', units: 'Episodes', done: 'watched', again: 'Times rewatched', on: 'Where you watch it', review: 'What did you think of it?' }

export default function EntryModal(props) {
  return <EntryForm f={useEntryForm(props)} kit={KIT} />
}
