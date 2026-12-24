// What Alfheim's Top 10 is made of, for the shared board
// (components/dashboard/Top10Board.jsx, which documents each field)
import { useRef } from 'react'
import { searchAnime, detectAnimeFormat, getTitle, getYear, getCover } from '../../../utils/anilistAnimeSearch'
import { FORMAT_COLOR } from '../theme'
import { useDialog } from '../useDialog'
import { PosterLink, Cover, ResultCover, SearchBusy, SearchError, LoadError } from './Top10Parts'

// The picker's dialog: focus starts in the search field
function useTop10Dialog(onClose) {
  const ref = useRef(null)
  useDialog(ref, onClose, 'input')
  return ref
}

export const ALF_TOP10 = {
  idKey: 'anilistId',
  api: {
    list:    () => '/api/animetop10/list',
    slot:    (_, pos) => `/api/animetop10/${pos}`,
    reorder: () => '/api/animetop10/reorder',
  },
  regions: null,
  emptySlot: i => ({ position: i + 1, anilistId: null, title: '', coverImage: '', year: null, format: '' }),
  entryBody: ({ anilistId, title, coverImage, year, format }) => ({ anilistId, title, coverImage, year, format }),
  itemBody: item => ({
    anilistId:  item.id,
    title:      getTitle(item),
    coverImage: getCover(item),
    year:       getYear(item),
    format:     detectAnimeFormat(item),
  }),
  cardTone:  (entry, C) => (entry.format ? (FORMAT_COLOR[entry.format] || C.primary) : C.textDim),
  cardBadge: entry => (entry.format ? { text: entry.format } : null),
  PosterLink, Cover,
  search:      q => searchAnime(q),
  resultId:    item => item.id,
  resultTitle: item => getTitle(item),
  resultTone:  (item, C) => FORMAT_COLOR[detectAnimeFormat(item)] || C.primary,
  ResultCover, SearchBusy, SearchError, LoadError,
  useDialog: useTop10Dialog,
  railMemoryKey: 'top10',
  labels: {
    title:         'Top 10 Anime',
    noun:          'anime',
    removed:       title => `Removed “${title}” from your Top 10`,
    clearFailed:   pos => `Couldn’t clear slot ${pos}. Try again.`,
    reorderFailed: 'Couldn’t save the new order, so it was put back. Try again.',
    dialog:        pos => `Choose anime for Top 10 slot ${pos}`,
    inputLabel:    () => 'Search anime title',
    placeholder:   () => 'Search anime title…',
    noResults:     q => `No anime found for “${q}”`,
    searching:     'Seeking…',
  },
  modal: { closeFull: 36, inputFontCompact: 16, buttonPadCompact: '0 20px', errorSize: 13 },
}
