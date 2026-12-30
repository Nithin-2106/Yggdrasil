// "Add to Legends" on a person's page: which list, then their seat
import { useState } from 'react'
import { changeLegends, listName } from '../../utils/legends'
import { Dlg, Switch } from './parts'
import '../../components/info/InfoView.css'

/** person: { id, name, photo }, list: the one they seem to belong in; onAdded({ list, position }) */
export default function AddDialog({ person, list, onAdded, close }) {
  const [key, setKey] = useState(list), [busy, setBusy] = useState(false), [say, setSay] = useState('')
  const add = async () => {
    setBusy(true); setSay('')
    try {
      const { position } = await changeLegends({ do: 'seat', list: key, ...person })
      onAdded({ list: key, position }); close()
    } catch (err) { setSay(err.response?.data?.message || 'Couldn’t add them. Check your connection and try again.'); setBusy(false) }
  }
  return (
    <Dlg title={`Add ${person.name} to Legends`} close={close}>
      <Switch value={key} onChange={setKey} />
      <p className="ip-note">They get the first free seat in your Top 10 {listName(key)}, or wait on the bench when all ten are taken.</p>
      <p className="lg-oops" role="status">{say}</p>
      <div className="lg-acts"><button type="button" className="ip-btn" onClick={close}>Not now</button><button type="button" className="ip-btn is-main" disabled={busy} onClick={add}>{busy ? 'Adding…' : 'Add them'}</button></div>
    </Dlg>
  )
}
