// The add/edit form for a list entry. Works with fresh AniList data
// (mangaData) or without it (null: opened from My List, or AniList is
// unreachable), when the stored entry supplies what the form shows.
import EntryForm from '../../components/entry/EntryForm'
import { look } from './look'
import { STATUS_CONFIG } from './entryStatus'
import { useEntryForm } from './entry/useEntryForm'

const KIT = { look, statuses: STATUS_CONFIG, unit: 'Chapter', units: 'Chapters', done: 'read', again: 'Times reread', on: 'Where you read it', half: true, review: 'What did you think of it?' }

export default function EntryModal(props) {
  return <EntryForm f={useEntryForm(props)} kit={KIT} />
}
