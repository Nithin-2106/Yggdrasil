// A title's page in Helheim: the realms' own, once its keywords have been read
import { useEffect, useState } from 'react'
import { InfoLost, InfoSkeleton } from '../../components/info/InfoStates'
import { itemKind } from '../../utils/tmdbRules'
import InfoPage from '../TmdbRealm/InfoPage'
import { fetchTitle, isValidTmdbId } from '../TmdbRealm/info/infoData'
import { mustStayOut } from './guard'
import { helheim } from './realm'
import { isKnown, learn, mayShow } from './source'

const { look, path } = helheim

/** 'in', or 'out' for a title that must not be shown; rejects when that can't be told. */
async function ask(kind, id) {
  const d = await fetchTitle(kind, id)
  if (d.adult || mustStayOut(d)) return 'out'
  // (its page may have come without its keywords), and which of what TMDB
  // recommends beside it belongs here
  await learn([{ kind, id }, ...(d.recommendations?.results || []).map(r => ({ kind: itemKind(r), id: r.id }))])
  if (isKnown(kind, id) && !mayShow(kind, id)) return 'out'
  if (!d.keywords?.results?.length && !isKnown(kind, id)) throw new Error('Its keywords could not be read')
  return 'in'
}

export default function Info({ id, kind }) {
  const valid = isValidTmdbId(id)
  const [told, setTold] = useState(null) // 'in' | 'out' | 'error'
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!valid) return undefined
    let live = true
    ask(kind, id).catch(err => (/404/.test(err.message) ? 'out' : 'error')).then(t => { if (live) setTold(t) })
    return () => { live = false }
  }, [id, kind, valid, attempt])
  if (valid && !told) return <InfoSkeleton look={look} />
  if (told === 'in') return <InfoPage tmdbId={id} kind={kind} />
  return <InfoLost look={look} path={path} valid={told === 'error'} onRetry={() => { setTold(null); setAttempt(a => a + 1) }} />
}
