// What the + beside a manga you're reading needs (components/mylist/useOneMore.js)
import { askAniList } from '../../components/mylist/useOneMore'
import { storyList } from '../../components/story/storyList'
import { fetchMangaDetail } from '../../utils/anilistSearch'
import { resolveEntryId, upsertCachedEntry } from './listCache'
import { announce } from './realmToast'

export const steps = {
  counter: 'chapters', about: askAniList(fetchMangaDetail),
  list: { ...storyList({ api: '/api/media/manga', upsert: upsertCachedEntry, idOf: resolveEntryId }), toast: announce },
}
