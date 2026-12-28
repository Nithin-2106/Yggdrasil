export const fmt = n => Math.round(n).toLocaleString()
export const count = (n, one, many = `${one}s`) => `${fmt(n)} ${Math.round(n) === 1 ? one : many}`
export const unitOf = realm => (realm === 'manga' ? 'chapter' : 'episode')
