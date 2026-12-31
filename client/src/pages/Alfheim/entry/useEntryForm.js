// The entry form (components/entry/useEntryForm.js) for an anime
import { detectAnimeFormat, getTitle, getYear, getCover } from '../../../utils/anilistAnimeSearch'
import { useEntryForm as useSharedForm } from '../../../components/entry/useEntryForm'
import { anilistForm } from '../../../components/entry/entryRules'
import { upsertEntry, reloadList, removeEntryLocal, restoreEntry, showUndo, resolveId, useAnimeList } from '../listStore'

const store = {
  idOf: resolveId,
  upsert: upsertEntry,
  reload: () => reloadList({ quiet: true }),
  // The list's copy is the freshest (a quick change may have been made since
  // the form opened): Undo puts that one back
  removed: (id, entry) => {
    const last = removeEntryLocal(id) || entry
    showUndo(`Removed “${last.title || 'entry'}”`, () => restoreEntry(last))
  },
}

export function useEntryForm({ animeData: media, ...props }) {
  const { entries } = useAnimeList()
  // Without AniList (My List, or AniList is unreachable) the entry says it all
  const facts = entry => ({
    title:  (media && getTitle(media)) || entry?.title || '',
    year:   (media && getYear(media)) || entry?.year || null,
    cover:  (media && getCover(media)) || entry?.coverImage || '',
    format: media ? detectAnimeFormat(media) : entry?.format ?? null,
  })
  return useSharedForm(props, {
    api: '/api/media/anime', count: 'episodes', facts, store, tags: entries,
    build: entry => anilistForm(entry, media, facts(entry), 'episodes'),
    poster: media ? getCover(media) : '',
    lookup: form => ({ anilistId: form.anilistId }),
  })
}
