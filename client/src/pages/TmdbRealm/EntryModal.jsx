// The add/edit form for a list entry. Works with TMDB data (from the Info
// page) or without it (My List, Dashboard, or when TMDB fails): then the
// entry's own title, cover, type and episode total are used.
// onSaved receives the saved entry (from the API) when available.
// `onConflict` (optional) is called when adding fails because the title is
// already in the list (409) and resolves to the stored entry, or null; the
// form then switches to editing that one.
// `kind` is 'movie' for a film (tmdbData is then the film's details, with the
// series field names: name, first_air_date…); entries carry their own tmdbKind.
import { useMemo } from 'react'
import EntryForm from '../../components/entry/EntryForm'
import { FORMATS } from './entryShared'
import { useRealm } from './realmContext'
import { useEntryForm } from './entry/useEntryForm'

export default function EntryModal(props) {
  const { look, STATUS_CONFIG, TYPES, hasOrigin } = useRealm()
  const f = useEntryForm(props)
  const kit = useMemo(() => ({ look, statuses: STATUS_CONFIG, unit: 'Episode', units: 'Episodes', done: 'watched', again: 'Times rewatched', on: 'Where you watch it', review: 'What did you think of it?' }), [look, STATUS_CONFIG])
  // Detected from TMDB, but correctable
  const kinds = [
    hasOrigin && { label: 'Origin', value: f.form.type, options: TYPES.map(t => ({ value: t.key, label: t.label })), onChange: v => f.set('type', v) },
    { label: 'Format', value: f.form.format, options: FORMATS.map(v => ({ value: v, label: v })), onChange: v => f.set('format', v) },
  ].filter(Boolean)
  const season = f.seasonList.length > 0 ? {
    label: 'Season', value: f.form.season?.current ?? '', onChange: v => f.pickSeason(v === '' ? null : Number(v)),
    options: [{ value: '', label: 'The whole show' }, ...f.seasonList.map(s => ({ value: s.season_number, label: `Season ${s.season_number} (${s.episode_count} episodes)` }))],
  } : null
  return <EntryForm f={f} kit={kit} kinds={kinds} season={season} />
}
