// Turns a realm's own settings (Midgard/realm.js, Jotunheim/realm.js) into
// everything the shared pages read through useRealm(). The two realms have
// the same pages and layout; a realm passes only:
//   key, name, slug, short   'drama', 'Midgard', 'midgard', 'mid' (storage keys)
//   rules                    what belongs in it (utils/tmdbRules.js)
//   C, STATUS_COLOR, RANK_COLOR, searchEnd   its colours
//   Emblem, Filigree, Backdrop, rune, runes  its ornaments
//   types      [{ key, label, short, country?, color }]
//   hasOrigin  whether entries have an origin besides their format
//   votes      how many votes a known title, a hidden gem and a trusted score have
//   quickTypes [type of its Archive, label, colour], Search's row of types
//   top10      its Top 10 tabs
//   words      its wording
import { ratingColor } from '../../utils/display'
import { isRealmItem } from '../../utils/tmdbRules'
import { kindOf, quickAddPayload, STATUS_RUNE } from './entryShared'
import { createListSetup } from './listSetup'
import { createTmdbSource } from './archiveSource'
import { createTmdbFinder } from './finder'
import { createRails } from './dashboard/dramaRails'
import { createTop10 } from './dashboard/top10Adapter'
import { createStyles } from './realmStyles'
import { RuneStone, KnotRule } from './ornaments'
import { FONT } from './fonts'

export function createRealm(config) {
  const { key, slug, short, rules, C, STATUS_COLOR, RANK_COLOR, Emblem, Filigree, types, hasOrigin } = config
  const path = `/${slug}`
  const TYPE_COLOR = Object.fromEntries(types.map(t => [t.key, t.color]))
  const byType = new Map(types.map(t => [t.key, t]))

  const realm = {
    ...config,
    path,
    API: `/api/media/${key}`,
    pageTo: (page, more) => `${path}?${new URLSearchParams({ page, ...more })}`,

    TYPES: types,
    TYPE_COLOR,
    typeColor: type => TYPE_COLOR[type] || C.primary,
    // "Korean" (or "KR" in `compact` corners, where the full word would
    // collide with an adjacent badge)
    typeLabel: (type, compact = false) => byType.get(type)?.[compact ? 'short' : 'label'] || type,
    // A TMDB title's type, or null when it isn't one of the realm's
    realmType: rules.typeOf,
    // …and always one of the realm's, for a title opened by its link
    detectType: item => rules.typeOf(item) || rules.fallbackType(item),
    // An entry's type: its origin, or its format in a realm without origins
    entryType: entry => (hasOrigin ? entry?.type : entry?.format || (kindOf(entry) === 'movie' ? 'Movie' : 'Series')),
    isRealmItem: item => isRealmItem(rules, item),
    quickAddPayload: (item, kind, status) => quickAddPayload(item, kind, status, rules),

    STATUS_CONFIG: Object.fromEntries(Object.entries(STATUS_RUNE).map(([status, rune]) => [status, { color: STATUS_COLOR[status], rune }])),
    // The user's own score, on the colour scale every realm shares
    myRatingColor: r => (r && ratingColor(r)) || C.textDim,
  }
  realm.styles = createStyles(realm)
  realm.list = createListSetup(realm)
  realm.source = createTmdbSource(rules, realm)
  realm.finder = createTmdbFinder(rules, realm.source, { votes: config.votes })
  realm.finder.quickTypes = config.quickTypes.map(([value, label, color]) => ({ value, label, color }))
  realm.rails = createRails(rules)
  realm.look = { C, glass: C.rgb.glass, shade: C.rgb.shade, Emblem, RuneStone, KnotRule, Filigree }
  realm.top10 = createTop10(realm)
  // The look of the shared Dashboard components (components/dashboard)
  realm.dash = {
    C, FONT, RANK_COLOR,
    Filigree, RuneStone, KnotRule, Emblem,
    prefix:       'mid',
    glass:        C.rgb.glass,
    panel:        [C.rgb.raised, C.rgb.panel],
    shade:        C.rgb.shade,
    overlay:      `rgba(${C.rgb.deep},0.88)`,
    searchEnd:    config.searchEnd,
    railMemory:   `${short}:rail:`,
  }
  return realm
}
