// What Midgard's Top 10 is made of, for the shared board
// (components/dashboard/Top10Board.jsx, which documents each field).
// Midgard keeps one Top 10 per region (Korean / Chinese / Japanese).
import { searchDramas } from '../../../utils/tmdbSearch'
import { tmdbImg, typeLabel } from '../entryShared'
import { useDialog } from '../useDialog'
import { isValidDrama, getDramaType, typeColor, REGIONS, REGION_TYPE } from './dramaRails'
import { PosterLink, Cover, ResultCover, SearchError, LoadError, RegionTabs } from './Top10Parts'

// The picker's dialog: focus starts in the search field
const useTop10Dialog = (onClose, inputRef) => useDialog(onClose, { initialFocus: inputRef })

// "Korean", "Chinese" or "Japanese": the drama type a region's Top 10 holds
const word = region => typeLabel(REGION_TYPE[region])

export const MID_TOP10 = {
  idKey: 'tmdbId',
  api: {
    list:    region => `/api/top10/${region}`,
    slot:    (region, pos) => `/api/top10/${region}/${pos}`,
    reorder: region => `/api/top10/${region}`,
  },
  // The chosen region tab survives leaving the Dashboard (this tab session)
  regions: { list: REGIONS, initial: 'Korean', storageKey: 'mid-top10-region', Tabs: RegionTabs },
  emptySlot: i => ({ position: i + 1, tmdbId: null, title: '', coverImage: '', year: null, type: '' }),
  entryBody: e => ({
    tmdbId: e.tmdbId, title: e.title || '', coverImage: e.coverImage || '',
    year: e.year ?? null, type: e.type || '',
  }),
  itemBody: item => ({
    tmdbId:     item.id,
    title:      item.name || item.original_name || '',
    coverImage: tmdbImg(item.poster_path, 'w342'),
    year:       item.first_air_date ? parseInt(item.first_air_date.split('-')[0]) : null,
    type:       getDramaType(item),
  }),
  cardTone:  (entry, C) => (entry.type ? typeColor(entry.type) : C.textDim),
  cardBadge: (entry, isCompact) => (entry.type ? { text: typeLabel(entry.type, isCompact), style: { fontSize: isCompact ? 8 : 9 } } : null),
  PosterLink, Cover,
  // Region-locked: the Korean Top 10 can only ever surface Kdrama results,
  // same for Chinese/Japanese. isValidDrama is still the shared guard that
  // keeps anime and non-drama TV out entirely.
  search: async (q, region) => {
    const res = await searchDramas(q)
    return res.filter(isValidDrama).filter(item => getDramaType(item) === REGION_TYPE[region])
  },
  resultId:    item => item.id,
  resultTitle: item => item.name || item.original_name,
  resultTone:  item => typeColor(getDramaType(item)),
  ResultCover, SearchError, LoadError,
  SearchBusy: null,
  useDialog: useTop10Dialog,
  labels: {
    title:         'Top 10 Dramas',
    noun:          'drama',
    removed:       (title, region) => `Removed “${title}” from your ${region} Top 10`,
    clearFailed:   pos => `Couldn’t clear slot ${pos}. Try again.`,
    reorderFailed: 'Couldn’t save the new order, so it was put back. Try again.',
    dialog:        (pos, region) => `Choose ${word(region)} drama for Top 10 slot ${pos}`,
    inputLabel:    region => `Search ${word(region).toLowerCase()} drama title`,
    placeholder:   region => `Search ${word(region).toLowerCase()} dramas…`,
    noResults:     (q, region) => `No ${word(region).toLowerCase()} dramas found for “${q}”`,
    searching:     'Sounding…',
    subtitle:      region => ({ text: `${word(region)} only`, color: typeColor(REGION_TYPE[region]) }),
  },
  modal: { closeFull: 44, inputFontCompact: 14, buttonPadCompact: '0 16px', errorSize: 12 },
}
