// Jotunheim: English-language series and movies. Its pages are the shared
// ones in ../TmdbRealm; this is everything of its own (see createRealm.js
// there).
import { createRealm } from '../TmdbRealm/createRealm'
import { ENGLISH, isAnimated } from '../../utils/tmdbRules'
import { C, STATUS_COLOR, RANK_COLOR } from './theme'
import { GiantEmblem, Filigree } from './ornaments'
import Backdrop from './Backdrop'

export const jotunheim = createRealm({
  key: 'screen', name: 'Jotunheim', slug: 'jotunheim', short: 'jot',
  rules: ENGLISH,
  C, STATUS_COLOR, RANK_COLOR, searchEnd: '#8468E8',
  Emblem: GiantEmblem, Filigree, Backdrop,
  // ᚦ, thurs: "giant"
  rune: 'ᚦ', runes: 'ᛃᚢᛏᚢᚾᚺᛖᛁᛗ',
  types: [
    { key: 'Series',  label: 'Series',  short: 'Series',  color: C.primary },
    { key: 'Movie',   label: 'Movie',   short: 'Movie',   color: C.aurora },
    { key: 'Special', label: 'Special', short: 'Special', color: C.crystal },
  ],
  hasOrigin: false,
  filters: {
    label: 'Filter by style',
    list: [
      { key: 'Live action', label: 'Live action', color: C.primary },
      { key: 'Animation',   label: 'Animation',   color: C.crystal },
    ],
    of: item => (isAnimated(item) ? 'Animation' : 'Live action'),
  },
  top10: {
    title: 'Top 10 Titles', noun: 'title',
    tabs: [
      { name: 'Series', type: 'Series', kind: 'tv',    one: 'series', many: 'series' },
      { name: 'Movies', type: 'Movie',  kind: 'movie', one: 'movie',  many: 'movies' },
    ],
  },
  words: {
    realmLine: 'Realm of Giants · Cinema',
    series: 'series', seriesMany: 'series', film: 'Movie', films: 'movies', Films: 'Movies',
    all: 'series and movies',
    seeList: 'See all: your list',
    top10Tabs: 'Top 10 of',
    start: 'Start a new trek',
    startPlanned: 'Nothing underway. Set out with one from your Plan to Watch, or find something new.',
    startNew: 'Nothing underway. Find a series or movie to set out with.',
    refresh: 'Stir the Snow',
    loadingMore: 'Digging through the snow…',
    searching: 'Listening…',
    searchPrompt: 'Search the sagas of giants',
    lost: 'The blizzard swallowed this tale.',
    review: 'Your thoughts on this title…',
  },
})
