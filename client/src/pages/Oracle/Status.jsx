/** A line on how reading the credits is going (progress.js), when there is something to say. */
export default function Status({ busy, done, total, offline, bad, retry }) {
  if (busy) return <p className="or-status" role="status">Reading the credits of your rated titles, {done} of {total}</p>
  if (offline) return <p className="or-status" role="status">You’re offline, so this shows only what is already on this device.</p>
  if (!bad.length) return null
  return (
    <div className="or-alert" role="alert">
      <span>Couldn’t read {bad.some(s => s.state === 'partial') ? 'some of the' : 'the'} credits from {bad.map(s => s.name).join(' or ')}.</span>
      <button type="button" className="ip-btn" onClick={retry}>Try again</button>
    </div>
  )
}
