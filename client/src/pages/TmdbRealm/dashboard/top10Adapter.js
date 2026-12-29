// What the realm's Top 10 is made of, for the shared board
// (components/dashboard/Top10Board.jsx, which documents each field). Midgard
// keeps one Top 10 per region, Jotunheim one for series and one for movies.
// realm.top10 (its settings) lists the tabs:
//   { name, type, kind?, one, many }   'Korean', 'Kdrama'; `kind` is what to
//                                      search and stored with each slot
import { searchTmdb } from '../../../utils/tmdbSearch'
import { readAdult } from '../../../utils/adultPref'
import { itemKey, itemKind } from '../../../utils/tmdbRules'
import { tmdbImg, itemTitle, itemYear } from '../entryShared'
import { eroticKeys } from '../tmdb'
import { useDialog } from '../useDialog'
import { PosterLink, Cover, ResultCover, SearchError, LoadError, RegionTabs } from './Top10Parts'

// The picker's dialog: focus starts in the search field
const useTop10Dialog = (onClose, inputRef) => useDialog(onClose, { initialFocus: inputRef })

export function createTop10({ C, short, rules, words, typeColor, detectType, isRealmItem, top10: { title, noun, tabs } }) {
  const tab = name => tabs.find(t => t.name === name) || tabs[0]
  const kindField = kind => (kind ? { tmdbKind: kind } : {})
  return {
    idKey: 'tmdbId',
    api: {
      list:    region => `/api/top10/${region}`,
      slot:    (region, pos) => `/api/top10/${region}/${pos}`,
      reorder: region => `/api/top10/${region}`,
    },
    // The chosen tab survives leaving the Dashboard (this tab session)
    regions: { list: tabs.map(t => t.name), initial: tabs[0].name, storageKey: `${short}-top10-region`, Tabs: RegionTabs },
    regionColor: region => typeColor(tab(region).type),
    emptySlot: i => ({ position: i + 1, tmdbId: null, title: '', coverImage: '', year: null, type: '' }),
    entryBody: e => ({
      tmdbId: e.tmdbId, title: e.title || '', coverImage: e.coverImage || '',
      year: e.year ?? null, type: e.type || '', ...kindField(e.tmdbKind),
    }),
    itemBody: item => ({
      tmdbId:     item.id,
      title:      itemTitle(item),
      coverImage: tmdbImg(item.poster_path, 'w342'),
      year:       itemYear(item),
      type:       detectType(item),
      ...kindField(tabs[0].kind && itemKind(item)),
    }),
    cardTone:  entry => (entry.type ? typeColor(entry.type) : C.textDim),
    PosterLink, Cover,
    // Tab-locked: the Korean Top 10 can only ever surface Korean results
    search: async (q, region) => {
      const { kind, type } = tab(region)
      // "No 18+", as on the Search page: TMDB marks few titles itself
      const erotic = readAdult() === 'no' ? await eroticKeys(rules).catch(() => new Set()) : new Set()
      const res = (await searchTmdb(q, kind || 'tv', rules)).filter(item => isRealmItem(item, true) && !erotic.has(itemKey({ tmdbKind: kind || 'tv', id: item.id })))
      return kind ? res : res.filter(item => detectType(item) === type)
    },
    resultId:    item => item.id,
    resultTitle: itemTitle,
    resultTone:  item => typeColor(detectType(item)),
    ResultCover, SearchError, LoadError,
    SearchBusy: null,
    useDialog: useTop10Dialog,
    railMemoryKey: 'top10',
    labels: {
      title, noun,
      removed:       (title, region) => `Removed “${title}” from your ${region} Top 10`,
      clearFailed:   pos => `Couldn’t clear slot ${pos}. Try again.`,
      reorderFailed: 'Couldn’t save the new order, so it was put back. Try again.',
      dialog:        (pos, region) => `Choose ${tab(region).one} for Top 10 slot ${pos}`,
      inputLabel:    region => `Search ${tab(region).one.toLowerCase()} title`,
      placeholder:   region => `Search ${tab(region).many}…`,
      noResults:     (q, region) => `No ${tab(region).many} found for “${q}”`,
      searching:     words.searching,
      subtitle:      region => ({ text: `${region} only`, color: typeColor(tab(region).type) }),
    },
  }
}
