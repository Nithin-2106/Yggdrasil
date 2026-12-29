// A series' episodes on its Info page: one season at a time (Specials last),
// each read from TMDB when it is first shown.
import { useEffect, useMemo, useState } from 'react'
import Episodes from '../../components/info/Episodes'
import { placeAt, seasonAt, watchedIn } from '../../components/info/progress'
import { withCache } from '../../utils/apiCache'
import { tmdbImg } from './entryShared'
import { tmdbGet, daysUntil, formatDay, countdownText, HOUR } from './tmdb'
import { useRealm } from './realmContext'

const fetchSeason = (tvId, n) =>
  withCache(`tmdb:tv:${tvId}:season:${n}`, HOUR, async () => {
    const d = await tmdbGet(`tv/${tvId}/season/${n}`)
    if (!d || !Array.isArray(d.episodes)) throw new Error(`Failed to load season ${n}`)
    return d
  })

/** seasons: the show's own, in order; specials: whether it has any; progress: see useProgress.js */
export default function EpisodeList({ tvId, seasons, specials, total, entry, progress, full, onAll }) {
  const { look } = useRealm()
  // Until one is picked, the season you're in (your list may load after this)
  const [picked, setPicked] = useState(null)
  const season = picked ?? (seasons.length ? seasonAt(entry, seasons) : 0)
  const [loads, setLoads] = useState({}) // { [n]: episodes, or 'error' }
  const [attempt, setAttempt] = useState(0)
  const load = loads[season]

  useEffect(() => {
    if (Array.isArray(load)) return undefined
    let live = true
    fetchSeason(tvId, season)
      .then(d => { if (live) setLoads(m => ({ ...m, [season]: d.episodes })) })
      .catch(err => {
        if (!live) return
        console.error('Season load error:', err)
        setLoads(m => ({ ...m, [season]: 'error' }))
      })
    return () => { live = false }
  }, [tvId, season, attempt]) // eslint-disable-line react-hooks/exhaustive-deps

  const upTo = watchedIn(season, entry, seasons)
  const list = useMemo(() => Array.isArray(load) ? load.map(e => {
    // TMDB leaves some old episodes undated: those count as out once you've passed them
    const out = e.air_date ? daysUntil(e.air_date) <= 0 : e.episode_number <= upTo
    return {
      n: e.episode_number, name: e.name, image: e.still_path && tmdbImg(e.still_path, 'w300'), out,
      when: e.air_date && (out ? formatDay(e.air_date) : `Airs ${formatDay(e.air_date)}, ${countdownText(e.air_date)}`),
      length: e.runtime > 0 && `${e.runtime}\u00a0min`, score: e.vote_count > 0 && e.vote_average > 0 && e.vote_average.toFixed(1),
      text: (e.overview || '').trim(),
    }
  }) : null, [load, upTo])

  const several = seasons.length + (specials ? 1 : 0) > 1
  const mark = (n, watched) => { setPicked(season); progress.goTo(placeAt(season, watched ? n - 1 : n, entry, seasons)) }
  return (
    <Episodes
      look={look} full={full} onAll={onAll} list={list} upTo={upTo} tracking={!!entry && season > 0} here={season === seasonAt(entry, seasons)} count={total}
      onMark={progress && season > 0 && mark}
      picker={several && (
        <select className="ip-pick" aria-label="Season" value={season} onChange={e => setPicked(Number(e.target.value))}>
          {seasons.map(s => <option key={s.n} value={s.n}>Season {s.n}</option>)}
          {specials && <option value={0}>Specials</option>}
        </select>
      )}
      error={load === 'error' && { text: 'This season’s episodes couldn’t be loaded.', retry: () => { setLoads(m => ({ ...m, [season]: undefined })); setAttempt(a => a + 1) } }}
    />
  )
}
