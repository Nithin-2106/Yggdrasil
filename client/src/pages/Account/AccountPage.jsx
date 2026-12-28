// Account settings, in the forge: how things stand at a glance, then your name
// and public page, how you sign in, the copies kept of your lists, and
// bringing titles in, each under its own tab.
import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useIsCompact } from '../../hooks/useMediaQuery'
import SagaShell from '../../components/SagaShell'
import Scene from '../../components/saga/Scene'
import Tabs from '../../components/info/Tabs'
import { useTab } from '../../components/info/useTab'
import { Roof } from '../../components/mylist/MyListControls'
import { Note } from '../Profile/AuthParts'
import ProfileTab from './ProfileTab'
import SecurityTab from './SecurityTab'
import BackupTab from './BackupTab'
import ImportTab from './ImportTab'
import { API, day, fail, useCopies } from './accountApi'
import { VARS } from './look'
import '../Profile/Profile.css'
import '../../components/info/InfoView.css'
import '../../components/mylist/MyList.css'
import './AccountPage.css'

const TABS = [
  { key: 'profile', label: 'Profile', short: 'Profile', rune: 'ᚨ' },
  { key: 'security', label: 'Sign-in & security', short: 'Sign-in', rune: 'ᚾ' },
  { key: 'backups', label: 'Backups', short: 'Backups', rune: 'ᚠ' },
  { key: 'import', label: 'Import', short: 'Import', rune: 'ᚱ' },
]

/** How things stand, each opening where it is changed. */
function Glance({ summary, kept, onOpen }) {
  const last = kept.data?.copies[0]
  const cells = [
    ['profile', summary.isPublic ? 'Public' : 'Private', 'your profile page'],
    ['security', [summary.hasPassword && 'Password', summary.googleConnected && 'Google'].filter(Boolean).join(' & ') || 'Email', 'how you sign in'],
    ['backups', kept.data ? (last ? day(last.at) : 'None yet') : '–', 'your last saved copy'],
    ['backups', kept.data ? (kept.data.email ? 'On' : 'Off') : '–', 'copies by email'],
  ]
  return <div className="ip-scores ac-glance">{cells.map(([tab, now, what]) => <button key={what} type="button" onClick={() => onOpen(tab)}><span><b>{now}</b><small>{what}</small></span></button>)}</div>
}

export default function AccountPage() {
  const { user, loading } = useAuth()
  const compact = useIsCompact()
  const [summary, setSummary] = useState(null)
  const [loadError, setLoadError] = useState('')
  const kept = useCopies(user?.id)
  const tabs = compact ? TABS.map(t => ({ ...t, label: t.short })) : TABS
  const { open, openTab, panel } = useTab(tabs)
  usePageTitle('Account Settings')

  const load = () => {
    setLoadError('')
    axios.get(`${API}/summary`)
      .then(r => setSummary(r.data))
      .catch(err => setLoadError(fail(err, 'Couldn’t load your account.')))
  }
  useEffect(() => { setSummary(null); if (user) load() }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!loading && !user) return <Navigate to="/profile" replace state={{ from: '/account' }} />

  const parts = summary && {
    profile: <ProfileTab summary={summary} onSaved={u => setSummary(s => ({ ...s, ...u }))} />,
    security: <SecurityTab summary={summary} onPassword={() => setSummary(s => ({ ...s, hasPassword: true }))} onEmail={email => setSummary(s => ({ ...s, email }))} onBackup={() => openTab('backups')} />,
    backups: <BackupTab kept={kept} />,
    import: <ImportTab onRestored={kept.load} />,
  }
  return (
    <SagaShell className="yp ac">
      <div className="ac-page ip" style={VARS}>
        <section className="ac-hero" aria-labelledby="ac-title">
          <Scene place="forge" />
          <h1 id="ac-title">Account</h1>
          <p className="ac-words">Shape how you sign in, who can see you, and where your lists are kept.</p>
          {summary && <p className="ac-who">Signed in as <strong>{summary.email}</strong></p>}
        </section>
        <Roof />
        <div className="ac-hall">
          {!summary && (
            <div className="ac-wait">
              {loadError ? <><Note>{loadError}</Note><button type="button" className="ip-btn" onClick={load}>Try again</button></> : <p role="status">Consulting the runes…</p>}
            </div>
          )}
          {summary && (
            <>
              <Glance summary={summary} kept={kept} onOpen={openTab} />
              <Tabs label="Account settings" tabs={tabs} open={open} phone={compact} onOpen={openTab} />
              <div className="ip-panel" id="ip-panel" role="tabpanel" aria-labelledby={`ip-tab-${open}`} tabIndex={-1} ref={panel}>
                {/* All kept, so an import goes on and nothing typed is lost while another tab is open */}
                {TABS.map(t => <div key={t.key} hidden={t.key !== open}>{parts[t.key]}</div>)}
              </div>
            </>
          )}
        </div>
      </div>
    </SagaShell>
  )
}
