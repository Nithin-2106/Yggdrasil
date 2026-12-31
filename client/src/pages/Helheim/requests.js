// Helheim's list and Top 10 on the server (api/hel/[what].js). The shared
// pages ask for a realm's list at /api/media/<realm>: Helheim's is elsewhere,
// needs the gate's key, and is never kept on the device (utils/offline.js
// doesn't know these addresses). Loaded with the realm, so its interceptor is
// the last one in and the first to see a request.
import axios from 'axios'
import { helKey, shutHel } from '../../utils/hel'

const LIST = /^\/api\/media\/hel(?:\/([^/?#]+))?(?=$|[?#])/
export const helUrl = url => url.replace(LIST, (_, id) => `/api/hel/${id || 'list'}`)
const isHel = url => !!url?.startsWith('/api/hel/')

axios.interceptors.request.use(config => {
  const url = helUrl(config.url || '')
  if (!isHel(url)) return config
  config.url = url
  config.headers.set('X-Gate', helKey() || '')
  return config
})
axios.interceptors.response.use(undefined, err => {
  // The key no longer opens it
  if (err.response?.status === 403 && isHel(err.config?.url)) shutHel()
  throw err
})
