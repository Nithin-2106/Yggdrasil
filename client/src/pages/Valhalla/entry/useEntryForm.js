// The entry form (components/entry/useEntryForm.js) for a manga
import { useAuth } from '../../../context/AuthContext'
import { detectMangaType, detectMangaFormat, getTitle, getYear, getCover } from '../../../utils/anilistSearch'
import { useEntryForm as useSharedForm } from '../../../components/entry/useEntryForm'
import { anilistForm } from '../../../components/entry/entryRules'
import { upsertCachedEntry, removeCachedEntry, resolveEntryId, liveCachedEntry, refreshMangaList, useCachedList } from '../listCache'
import { announceRemoved } from '../listActions'

export function useEntryForm({ mangaData: media, ...props }) {
  const { user } = useAuth()
  const entries = useCachedList(user)
  // Without AniList (My List, or AniList is unreachable) the entry says it all
  const facts = entry => ({
    title:  (media && getTitle(media)) || entry?.title || '',
    year:   (media && getYear(media)) || entry?.year || null,
    cover:  (media && getCover(media)) || entry?.coverImage || '',
    type:   media ? detectMangaType(media) : entry?.type || 'Manga',
    format: media ? detectMangaFormat(media) : entry?.format ?? null,
  })
  return useSharedForm(props, {
    api: '/api/media/manga', count: 'chapters', facts, tags: entries,
    build: entry => anilistForm(entry, media, facts(entry), 'chapters'),
    poster: media ? getCover(media) : '',
    lookup: form => ({ anilistId: form.anilistId }),
    store: {
      idOf: resolveEntryId,
      upsert: upsertCachedEntry,
      reload: () => refreshMangaList(user, { fresh: true }).catch(() => {}),
      // The list's copy is the freshest: Undo puts that one back
      removed: (id, entry) => {
        const last = liveCachedEntry({ ...entry, _id: id })
        removeCachedEntry(id)
        if (id !== entry._id) removeCachedEntry(entry._id)
        announceRemoved(last)
      },
    },
  })
}
