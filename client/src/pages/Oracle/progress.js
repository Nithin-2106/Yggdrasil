import { isTmdbRealm } from '../../utils/tmdbRules'

const SOURCE_NAME = { al: 'AniList', tmdb: 'TMDB' }

/** How the reading of the credits is going, for the realms shown. */
export function progress(cred, realm) {
  const sources = (realm === 'all' ? ['al', 'tmdb'] : isTmdbRealm(realm) ? ['tmdb'] : ['al']).map(k => ({ name: SOURCE_NAME[k], ...cred[k] }))
  const loading = sources.filter(s => s.state === 'loading')
  return {
    busy: loading.length > 0, done: loading.reduce((n, s) => n + s.done, 0), total: loading.reduce((n, s) => n + s.total, 0),
    offline: sources.some(s => s.state === 'offline'), bad: sources.filter(s => s.state === 'failed' || s.state === 'partial'),
  }
}
