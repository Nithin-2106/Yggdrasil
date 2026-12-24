// The advanced choices: the same eight fields, in the same places, in every
// realm. They work with words in the search field or on their own.
import PopSelect from '../PopSelect'
import { MINE, SCORES, STATUS, years } from './searchModel'

const one = options => [{ id: 'o', options }]
const YEARS = years()

export default function AdvancedPanel({ view, source, change, clear, chosen, adult }) {
  const type = source.typeGroups.flatMap(g => g.options).find(o => o.value === view.type)
  const field = (key, label, options) => (
    <PopSelect label={label} groups={one(options)} value={view[key]} onChange={v => change({ [key]: v })} display={options.find(o => o.value === view[key])?.label} className={view[key] ? 'is-set' : ''} />
  )
  return (
    <div className="se-panel" id="se-panel" role="group" aria-label="Advanced search">
      <div className="se-fields">
        <PopSelect label="Type" groups={source.typeGroups} value={view.type} onChange={v => change({ type: v })} display={type.full || type.label} className={view.type !== 'all' ? 'is-set' : ''} />
        <PopSelect label="Genres" multiple groups={one([{ value: '', label: 'Any genre' }, ...source.genresFor(view.type)])} value={view.genres} onChange={genres => change({ genres })} display={view.genres.join(', ') || 'Any genre'} className={view.genres.length ? 'is-set' : ''} />
        {field('status', 'Status', STATUS)}
        {field('score', 'Score', SCORES)}
        {field('from', 'From year', [{ value: '', label: 'Any year' }, ...YEARS])}
        {field('to', 'To year', [{ value: '', label: 'Any year' }, ...YEARS])}
        {field('length', source.length.label, source.length.options)}
        {field('mine', 'My list', MINE)}
      </div>
      <div className="se-foot">
        <p>{view.length && source.length.note ? source.length.note : view.q ? 'Your choices narrow the results below.' : 'Leave the field above empty to search by these alone.'}</p>
        {adult && <label className="se-adult"><input type="checkbox" role="switch" checked={adult.on} onChange={e => adult.set(e.target.checked)} /><i aria-hidden="true" />Include 18+ titles</label>}
        <button type="button" className="cv-btn" onClick={clear} disabled={!chosen}>Clear all</button>
      </div>
    </div>
  )
}
