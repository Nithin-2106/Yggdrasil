// What the + beside an anime you're watching needs (components/mylist/useOneMore.js)
import { askAniList } from '../../components/mylist/useOneMore'
import { storyList } from '../../components/story/storyList'
import { fetchAnimeDetail } from '../../utils/anilistAnimeSearch'
import { resolveId, showUndo, upsertEntry } from './listStore'

export const steps = {
  counter: 'episodes', about: askAniList(fetchAnimeDetail),
  list: { ...storyList({ api: '/api/media/anime', upsert: upsertEntry, idOf: resolveId }), toast: showUndo },
}
