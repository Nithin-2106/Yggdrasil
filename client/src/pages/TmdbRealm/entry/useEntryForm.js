// The entry form (components/entry/useEntryForm.js) for a series or film
// from TMDB, with the choice of season on top
import { useEffect, useMemo, useRef, useState } from 'react'
import { useEntryForm as useSharedForm } from '../../../components/entry/useEntryForm'
import { fetchTvSlim } from '../../../utils/tmdbSearch'
import { IMG_BASE, normKind } from '../entryShared'
import { useMyList } from '../myListStore'
import { useRealm } from '../realmContext'
import { initialEntryForm, applySeason, realSeasons } from './entryForm'

export function useEntryForm({ tmdbData: tmdb = null, kind, ...props }) {
  const { API, detectType, hasOrigin } = useRealm()
  const { entries, resolve, upsert, reload, removeLocal, announceRemoval } = useMyList()
  const entryKind = normKind(kind ?? props.existingEntry?.tmdbKind)
  const isFilm = entryKind === 'movie'
  const tmdbSeasons = Array.isArray(tmdb?.seasons) ? tmdb.seasons : null
  // The realm's type is an origin (stored beside the format) or the format
  const detected = tmdb ? detectType(tmdb) : null
  const poster = tmdb?.poster_path ? `${IMG_BASE}/w500${tmdb.poster_path}` : ''
  const facts = entry => ({
    title: tmdb ? (tmdb.name || tmdb.original_name || '') : entry?.title || '',
    year: tmdb?.first_air_date ? tmdb.first_air_date.split('-')[0] : entry?.year ? String(entry.year) : null,
  })

  const f = useSharedForm(props, {
    api: API, count: 'episodes', facts, tags: entries, poster,
    build: entry => initialEntryForm({
      existingEntry: entry, tmdb, tmdbSeasons, isFilm, entryKind, ...facts(entry), poster: poster || entry?.coverImage || '',
      type: hasOrigin ? detected || entry?.type || 'Kdrama' : undefined,
      format: hasOrigin ? undefined : detected || undefined,
    }),
    // TMDB's poster at any size
    isPoster: src => (src || '').endsWith(tmdb.poster_path),
    lookup: form => ({ tmdbId: form.tmdbId, tmdbKind: form.tmdbKind }),
    store: {
      idOf: entry => resolve(entry)._id,
      upsert, reload,
      // The list's copy is the freshest: Undo puts that one back
      removed: (id, entry) => {
        const last = resolve({ ...entry, _id: id })
        removeLocal(id)
        announceRemoval(last)
      },
    },
  })

  // The show's real seasons (season 0 = specials is left out), from the Info
  // page's TMDB data, or fetched here when the form opens from a list
  const [fetched, setFetched] = useState(null)
  const lookupId = !isFilm && !tmdbSeasons ? f.entry?.tmdbId ?? null : null
  useEffect(() => {
    if (lookupId == null) return undefined
    let live = true
    fetchTvSlim(lookupId).then(d => { if (live) setFetched(d.seasons || []) }, () => { /* no season to pick without TMDB */ })
    return () => { live = false }
  }, [lookupId])
  const seasons = useMemo(() => realSeasons(tmdbSeasons || fetched), [tmdbSeasons, fetched])

  // Episodes typed since the form opened are kept when the season changes
  const typed = useRef(false)
  const { setCurrent } = f.counter
  const pickSeason = n => f.setForm(form => applySeason(form, n, seasons, tmdb?.number_of_episodes, typed.current,
    { season: f.initial.season?.current ?? null, current: f.initial.episodes?.current ?? 0 }))

  return {
    ...f, pickSeason,
    seasonList: !isFilm && seasons.length > 1 ? seasons : [],
    counter: isFilm ? null : { ...f.counter, setCurrent: v => { typed.current = true; setCurrent(v) } },
  }
}
