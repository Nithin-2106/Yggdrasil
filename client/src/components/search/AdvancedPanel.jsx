// The advanced choices: the same eight fields, in the same places, in every
// realm. They work with words in the search field or on their own.
import PopSelect from '../PopSelect'
import { ADULT } from '../../utils/adultPref'
import { MINE, SCORES, spanOfYear, STATUS, yearChoices, yearOfSpan, yearWords } from './searchModel'

const one = options => [{ id: 'o', options }]

/** adult: 'with' | 'no' | 'only', set by setAdult */
export default function AdvancedPanel({ view, source, change, clear, chosen, adult, setAdult }) {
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
        <PopSelect label="Year" groups={yearChoices()} value={view.from || view.to ? yearOfSpan(view) || null : ''} onChange={y => change(spanOfYear(y))} display={yearWords(view)} className={view.from || view.to ? 'is-set' : ''} />
        {field('length', source.length.label, source.length.options)}
        {field('mine', 'My list', MINE)}
        <PopSelect label="18+ titles" groups={one(ADULT)} value={adult} onChange={setAdult} display={ADULT.find(o => o.value === adult).label} className={adult !== 'with' ? 'is-set' : ''} />
      </div>
      <div className="se-foot">
        <p>{view.length && source.length.note ? source.length.note : view.q ? 'Your choices narrow the results below.' : 'Leave the field empty to search by these alone.'}</p>
        <button type="button" className="ip-link" onClick={clear} disabled={!chosen}>Clear all</button>
      </div>
    </div>
  )
}
