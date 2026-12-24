// What My List (components/mylist) needs to know about a TMDB realm
import { tmdbPosterProps } from '../../utils/display'
import { entryHref } from '../../components/featureTheme'
import { createListModel } from '../../components/mylist/listModel'

export function createListSetup({ key: realmKey, C, STATUS_COLOR, Filigree, Emblem, types, hasOrigin, entryType, typeColor }) {
  const byType = new Map(types.map(t => [t.key, t]))
  const kind = e => {
    const type = entryType(e), t = byType.get(type)
    return { label: t?.label || (hasOrigin ? null : type), short: t?.short, color: typeColor(type) }
  }
  return {
    model: createListModel({
      origin: hasOrigin ? { key: 'country', label: 'Country' } : null,
      repeat: { key: 'rewatchCount', label: 'Rewatches' },
    }),
    look: {
      C, STATUS_COLOR, Filigree, Emblem, source: 'TMDB', unit: 'EP', repeatKey: 'rewatchCount',
      href: e => entryHref(realmKey, e),
      poster: tmdbPosterProps,
      kind,
      formatColor: e => (hasOrigin ? C.textMuted : kind(e).color),
    },
    types: types.map(({ key, label, color }) => ({ type: key, label, color })),
    // Smart-list rules match either the origin (type) or the format
    smartFormats: [...new Set([...types.map(t => t.key), 'Series', 'Movie', 'Special'])],
    ownSort: (e, key) => (key === 'country' ? kind(e).label : null),
  }
}
