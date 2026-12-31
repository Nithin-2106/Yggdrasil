import { helheim } from './realm'
import { hiddenRails } from './source'

const { source } = helheim
/** The Archive's source for one shelf: what it calls "all" is that shelf's kind. */
const only = type => ({
  ...source,
  typeGroups: [{ id: 'type', options: [{ value: 'all', label: 'All types' }, ...(type === 'films' ? source.typeGroups[0].options.filter(o => ['films', 'specials'].includes(o.value)) : [])] }],
  loadPage: (view, ...rest) => source.loadPage({ ...view, type: view.type === 'all' ? type : view.type }, ...rest),
})

export const SHELVES = [
  { key: 'all', label: 'All', words: 'series and movies', kinds: ['tv', 'movie'], source, rails: hiddenRails(source) },
  { key: 'series', label: 'Series', words: 'series', kinds: ['tv'], source: only('series'), rails: hiddenRails(source, ['tv']) },
  { key: 'movies', label: 'Movies', words: 'movies', kinds: ['movie'], source: only('films'), rails: hiddenRails(source, ['movie']) },
]
