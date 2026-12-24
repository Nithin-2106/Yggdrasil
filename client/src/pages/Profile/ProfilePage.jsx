// /profile: the high seat of your own hall when signed in, its great doors
// when not.
import { useAuth } from '../../context/AuthContext'
import SagaShell from '../../components/SagaShell'
import SignIn from './SignIn'
import ProfileView from './ProfileView'
import './Profile.css'

export default function ProfilePage() {
  const { user, loading } = useAuth()
  return (
    <SagaShell className="yp">
      {loading ? <p className="yp-wait" role="status">Opening the way…</p> : user ? <ProfileView key={user.id ?? user._id} /> : <SignIn />}
    </SagaShell>
  )
}
