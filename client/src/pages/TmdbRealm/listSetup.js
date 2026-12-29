// What My List (components/mylist) needs to know about a TMDB realm
import { tmdbPosterProps } from '../../utils/display'
import { entryHref } from '../../components/featureTheme'
import { createListModel } from '../../components/mylist/listModel'

export function createListSetup({ key: realmKey, C, STATUS_COLOR, Emblem, types, hasOrigin, entryType }) {
  const byType = new Map(types.map(t => [t.key, t]))
  const kind = e => (hasOrigin && byType.get(entryType(e))?.label) || null
  return {
    model: createListModel({
      origin: hasOrigin ? { key: 'country', label: 'Country' } : null,
      repeat: { key: 'rewatchCount', label: 'Watched', long: 'Times watched' },
    }),
    look: {
      C, STATUS_COLOR, Emblem, source: 'TMDB', repeatKey: 'rewatchCount', repeatLabel: 'Watched',
      href: e => entryHref(realmKey, e),
      poster: tmdbPosterProps,
      kind,
    },
    types: types.map(({ key, label, color }) => ({ type: key, label, color })),
    // Smart-list rules match either the origin (type) or the format
    smartFormats: [...new Set([...types.map(t => t.key), 'Series', 'Movie', 'Special'])],
    ownSort: (e, key) => (key === 'country' ? kind(e) : null),
  }
}
