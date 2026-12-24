// An anime's running time and the staff worth naming on its page
export function formatRuntime(duration, format) {
  if (!duration) return null
  return format === 'Movie' ? `${duration}m` : `${duration}m/ep`
}

// Roles often carry a suffix like "Script (eps 1-3)" — match on the base role
const STAFF_ROLES = ['Director', 'Series Composition', 'Character Design', 'Music', 'Original Creator', 'Script', 'Episode Director', 'Sound Director']
export function pickStaff(data) {
  return (data.staff?.edges || []).filter((e) =>
    STAFF_ROLES.includes(e.role?.replace(/\s*\(.*\)\s*$/, ''))
  ).slice(0, 8)
}
