// Your manga list on a character's or a person's page
import EntryModal from './EntryModal'
import { useWorkList } from '../../components/profile/useWorkList'
import { STATUS_CONFIG } from './entryStatus'
import { useRealmList } from './useRealmList'

export function useProfileList() {
  const list = useRealmList()
  const form = (entry, close) => (
    <EntryModal key={entry._id} mangaData={null} existingEntry={entry} onClose={close} onSaved={saved => { close(); if (!saved?._id) list.reload().catch(() => {}) }} onDeleted={close} />
  )
  return { ...useWorkList(list, 'Plan to Read'), STATUS_CONFIG, form }
}
