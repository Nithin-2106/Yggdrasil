// Midgard: Korean, Chinese and Japanese dramas and films. Its pages are the
// shared ones in ../TmdbRealm; this is everything of its own (see
// createRealm.js there).
import { createRealm } from '../TmdbRealm/createRealm'
import { ASIAN } from '../../utils/tmdbRules'
import { C, STATUS_COLOR, RANK_COLOR } from './theme'
import { SerpentEmblem, Filigree } from './ornaments'
import Backdrop from './Backdrop'

export const midgard = createRealm({
  key: 'drama', name: 'Midgard', slug: 'midgard', short: 'mid',
  rules: ASIAN,
  C, STATUS_COLOR, RANK_COLOR, searchEnd: '#3B9EDB',
  Emblem: SerpentEmblem, Filigree, Backdrop,
  rune: 'ᛗ', runes: 'ᛗᛁᛞᚷᚨᚱᛞ',
  types: [
    { key: 'Kdrama', label: 'Korean',   short: 'KR', country: 'Korea', color: C.primary },
    { key: 'Cdrama', label: 'Chinese',  short: 'CN', country: 'China', color: C.aurora },
    { key: 'Jdrama', label: 'Japanese', short: 'JP', country: 'Japan', color: C.crystal },
  ],
  hasOrigin: true,
  filters: {
    label: 'Filter by origin',
    list: [
      { key: 'Kdrama', label: 'Korean',   color: C.primary },
      { key: 'Cdrama', label: 'Chinese',  color: C.aurora },
      { key: 'Jdrama', label: 'Japanese', color: C.crystal },
    ],
    of: ASIAN.typeOf,
  },
  top10: {
    title: 'Top 10 Dramas', noun: 'drama',
    tabs: [
      { name: 'Korean',   type: 'Kdrama', one: 'Korean drama',   many: 'korean dramas' },
      { name: 'Chinese',  type: 'Cdrama', one: 'Chinese drama',  many: 'chinese dramas' },
      { name: 'Japanese', type: 'Jdrama', one: 'Japanese drama', many: 'japanese dramas' },
    ],
  },
  words: {
    realmLine: 'Realm of Mortals · Drama',
    series: 'drama', seriesMany: 'dramas', film: 'Film', films: 'films', Films: 'Films',
    all: 'dramas',
    seeList: 'See all: your drama list',
    top10Tabs: 'Top 10 region',
    start: 'Start a new voyage',
    startPlanned: 'Nothing underway. Set sail with one from your Plan to Watch, or find something new.',
    startNew: 'Nothing underway. Find a drama to set sail with.',
    refresh: 'Cast the Nets',
    loadingMore: 'Casting nets…',
    searching: 'Sounding…',
    searchPrompt: 'Search the sagas of mortals',
    lost: 'The tide carried this tale away.',
    review: 'Your thoughts on this drama…',
  },
})
