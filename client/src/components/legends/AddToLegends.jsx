// On a person's page in Midgard and Jotunheim: into your Legends, or on to
// them when they are there already
import { Suspense, lazy, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { listName, useLegendIds } from '../../utils/legends'
import { Throne } from './Throne'

const AddDialog = lazy(() => import('../../pages/Legends/AddDialog'))

// The button that had the focus is gone once they are in
const focusOn = el => el?.focus({ preventScroll: true })

/** person: { id, name, photo }, list: the one they seem to belong in */
export default function AddToLegends({ person, list }) {
  const { user } = useAuth(), ids = useLegendIds(user), navigate = useNavigate(), location = useLocation()
  const [open, setOpen] = useState(false), [added, setAdded] = useState(null)
  const uid = user && String(user.id ?? user._id), at = (added?.uid === uid && added) || ids[person.id]
  if (at) return <Link ref={added ? focusOn : undefined} className="ip-btn pr-legend is-in" to={`/legends?list=${at.list}&who=${person.id}`}><Throne />{at.position ? `No. ${at.position}` : 'On the bench'} in your {listName(at.list)}</Link>
  return (
    <>
      <button type="button" className="ip-btn pr-legend" onClick={() => (user ? setOpen(true) : navigate('/profile', { state: { from: location.pathname + location.search } }))}><Throne />Add to Legends</button>
      {open && <Suspense fallback={null}><AddDialog person={person} list={list} onAdded={seat => setAdded({ ...seat, uid })} close={() => setOpen(false)} /></Suspense>}
    </>
  )
}
