/**
 * What a sort button says to screen readers: its direction, its place when
 * several columns are sorted (the screen shows no numbers), and what the
 * next click does.
 */
export function sortButtonLabel(label, key, chain, dirLabel, defaultDir) {
  const i = chain.findIndex(s => s.key === key)
  if (i < 0) return `Sort by ${label}`
  const { dir } = chain[i]
  const place = chain.length > 1 ? `, sort level ${i + 1} of ${chain.length}` : ''
  return `${label}: ${dirLabel(key, dir)}${place}. Activate to ${dir === defaultDir(key) ? 'reverse' : 'stop sorting'}.`
}
