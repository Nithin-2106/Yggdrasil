// Your anime list on a character's or a person's page
import EntryModal from './EntryModal'
import { useWorkList } from '../../components/profile/useWorkList'
import { STATUS_CONFIG } from './entryShared'
import { useRealmList } from './useRealmList'

const form = (entry, close) => <EntryModal key={entry._id} animeData={null} existingEntry={entry} onClose={close} onSaved={close} onDeleted={close} />

export function useProfileList() {
  return { ...useWorkList(useRealmList(), 'Plan to Watch'), STATUS_CONFIG, form }
}
