// The week you are in, Monday to Sunday, by the clock of this device
const day = (now, n) => {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  return d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + n)
}
/** Monday, 0:00 (ms) */
export const weekStart = now => day(now, 0)
/** The Monday after, 0:00 (ms) */
export const weekEnd = now => day(now, 7)
