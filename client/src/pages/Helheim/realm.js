// Helheim: hidden films and series. A TMDB realm like Midgard and Jotunheim
// (../TmdbRealm/createRealm.js), with its own lists, search and Top 10.
import { REALM_META } from '../../components/featureTheme'
import { TMDB_RULES, itemKey, itemKind } from '../../utils/tmdbRules'
import { createRealm } from '../TmdbRealm/createRealm'
import { itemTitle, itemYear, tmdbImg } from '../TmdbRealm/entryShared'
import { C, TYPES, STATUS_COLOR, RANK_COLOR, HelFace, Filigree } from './theme'
import { HIDDEN, hiddenFinder, hiddenRails, hiddenSource, isHidden } from './source'
import Backdrop from './Backdrop'

// The shared pages look a realm up by its key. Not enumerable, so nothing that
// goes through the realms (Oracle, Chronicle, the bars) ever comes upon it.
const hide = (where, value) => { if (!Object.hasOwn(where, 'hel')) Object.defineProperty(where, 'hel', { value }) }
hide(REALM_META, { name: 'Helheim', sub: 'Series & movies', rune: 'ᚺ', accent: C.primary, path: '/helheim', idKey: 'tmdbId', plan: 'Plan to Watch', active: 'Watching', unit: 'episodes', short: 'eps', film: 'Movie' })
hide(TMDB_RULES, HIDDEN)

export const helheim = createRealm({
  key: 'hel', name: 'Helheim', slug: 'helheim', short: 'hel',
  rules: HIDDEN,
  C, STATUS_COLOR, RANK_COLOR, searchEnd: '#7FB4BF',
  Emblem: HelFace, Filigree, Backdrop,
  rune: 'ᚺ', runes: 'ᚺᛖᛚᚺᛖᛁᛗ',
  types: TYPES,
  hasOrigin: false,
  votes: { trusted: 20 },
  quickTypes: [['all', 'All'], ['series', 'Series'], ['films', 'Movie'], ['specials', 'Special']],
  top10: { title: 'Top 10 of Helheim', noun: 'title', tabs: [{ name: 'Helheim', type: 'Movie', kind: 'movie', one: 'a title', many: 'titles' }] },
  words: { realmLine: 'Realm of Hel · What is hidden', film: 'Movie', all: 'series and movies', refresh: 'Cast the runes', searching: 'Listening…' },
})
helheim.isRealmItem = isHidden
helheim.source = hiddenSource(helheim.source)
helheim.rails = hiddenRails(helheim.source)
helheim.finder = { ...hiddenFinder(helheim.source, { votes: helheim.votes }), quickTypes: helheim.finder.quickTypes }
// One list for films and series
helheim.top10 = {
  ...helheim.top10,
  api: { list: () => '/api/hel/top10', slot: (_, pos) => `/api/hel/top10-${pos}`, reorder: () => '/api/hel/top10-reorder' },
  regions: null,
  search: async q => (await helheim.finder.find(q, { quick: true })).items.map(i => i.part.item),
  // (a film and a series may have the same number)
  slotId: e => `${e.tmdbKind}:${e.tmdbId}`, resultId: itemKey,
  itemBody: item => ({
    tmdbId: item.id, tmdbKind: itemKind(item), title: itemTitle(item), coverImage: tmdbImg(item.poster_path, 'w342'),
    year: itemYear(item), type: helheim.detectType(item),
  }),
  labels: {
    ...helheim.top10.labels,
    removed: title => `Removed “${title}” from your Top 10`,
    dialog: pos => `Choose a title for Top 10 slot ${pos}`,
    inputLabel: () => 'Search all of Helheim', placeholder: () => 'Search all of Helheim…', noResults: q => `Nothing found for “${q}”`, subtitle: undefined,
  },
}
