// What Valhalla's Top 10 is made of, for the shared board
// (components/dashboard/Top10Board.jsx, which documents each field)
import { useRef } from 'react'
import { searchManga, detectMangaType, detectMangaFormat, getTitle, getYear, getCover } from '../../../utils/anilistSearch'
import { TYPE_COLOR } from '../theme'
import { useDialog } from '../a11y'
import { readAdultPref } from '../adultPref'
import { PosterLink, Cover, ResultCover, SearchBusy, SearchError, LoadError } from './Top10Parts'

// The picker's dialog: focus starts in the search field
function useTop10Dialog(onClose, inputRef) {
  const ref = useRef(null)
  useDialog(ref, onClose, () => inputRef.current)
  return ref
}

export const VAL_TOP10 = {
  idKey: 'anilistId',
  api: {
    list:    () => '/api/mangatop10/list',
    slot:    (_, pos) => `/api/mangatop10/${pos}`,
    reorder: () => '/api/mangatop10/reorder',
  },
  regions: null,
  emptySlot: i => ({ position: i + 1, anilistId: null, title: '', coverImage: '', year: null, type: '', format: '' }),
  entryBody: (e, slot) => ({
    position: slot, anilistId: e.anilistId, title: e.title, coverImage: e.coverImage,
    year: e.year, type: e.type, format: e.format,
  }),
  itemBody: (item, position) => ({
    position,
    anilistId:  item.id,
    title:      getTitle(item),
    coverImage: getCover(item),
    year:       getYear(item),
    type:       detectMangaType(item),
    format:     detectMangaFormat(item),
  }),
  cardTone:  (entry, C) => (entry.type ? (TYPE_COLOR[entry.type] || C.primary) : C.textDim),
  cardBadge: entry => (entry.type ? { text: entry.type } : null),
  PosterLink, Cover,
  // null from searchManga: AniList unreachable, which is not "no results"
  search: async q => {
    const res = await searchManga(q, { includeAdult: readAdultPref() })
    if (res == null) throw new Error('AniList unreachable')
    return res
  },
  resultId:    item => item.id,
  resultTitle: item => getTitle(item),
  resultTone:  (item, C) => TYPE_COLOR[detectMangaType(item)] || C.primary,
  ResultCover, SearchBusy, SearchError, LoadError,
  useDialog: useTop10Dialog,
  railMemoryKey: 'top10',
  labels: {
    title:         'Top 10 Manga',
    noun:          'manga',
    removed:       title => `Removed “${title}” from your Top 10`,
    clearFailed:   pos => `Couldn't clear slot ${pos}. Try again.`,
    reorderFailed: "Couldn't save the new order, so it was put back. Try again.",
    dialog:        pos => `Choose manga for Top 10 slot ${pos}`,
    inputLabel:    () => 'Search manga, manhwa or manhua title',
    placeholder:   () => 'Search manga / manhwa / manhua…',
    noResults:     q => `No manga found for “${q}”`,
    searching:     'Seeking…',
  },
  // 16px input text on phones: iOS doesn't zoom into it
  modal: { closeFull: 44, inputFontCompact: 16, buttonPadCompact: '0 20px', errorSize: 13 },
}
