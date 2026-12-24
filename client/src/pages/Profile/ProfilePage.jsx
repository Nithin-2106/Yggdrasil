// /profile: your own page when signed in, the way in when not. Both sit
// beside the painting of the World Tree.
import { useAuth } from '../../context/AuthContext'
import SagaShell from '../../components/SagaShell'
import SignIn from './SignIn'
import ProfileView from './ProfileView'
import './Profile.css'

export default function ProfilePage() {
  const { user, loading } = useAuth()
  return (
    <SagaShell className={`yp${user ? '' : ' is-gate'}`}>
      <picture className="yp-tree" aria-hidden="true">
        <source media="(max-width: 720px)" srcSet="/landing/yggdrasil_mobile.webp" />
        <img src="/landing/yggdrasil.webp" alt="" fetchPriority="high" />
      </picture>
      {loading ? <p className="yp-wait" role="status">Opening the way…</p> : user ? <ProfileView key={user.id ?? user._id} /> : <SignIn />}
    </SagaShell>
  )
}
