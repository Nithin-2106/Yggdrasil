// Adds a title to Plan to Watch / Plan to Read from anywhere (For You, the
// gap check, the franchise view), and tells open realm pages to reload.
import axios from 'axios'
import { detectAnimeFormat } from './anilistAnimeSearch'
import { detectMangaType, detectMangaFormat } from './anilistSearch'
import { quickAddPayload } from '../pages/Midgard/entryShared'

export const PLAN_STATUS = { anime: 'Plan to Watch', manga: 'Plan to Read', drama: 'Plan to Watch' }

/**
 * AniList-shaped item: { id, title, cover, format, episodes, chapters, year,
 * genres, countryOfOrigin }. Returns the request body for that realm.
 */
export function anilistPayload(realm, item, status = PLAN_STATUS[realm]) {
  const base = {
    title: item.title,
    anilistId: item.id,
    coverImage: item.cover || '',
    status,
    year: item.year ?? null,
    genres: (item.genres || []).slice(0, 50),
  }
  if (realm === 'anime') {
    return { ...base, format: detectAnimeFormat(item), episodes: { current: 0, total: item.episodes ?? null } }
  }
  return {
    ...base,
    type: detectMangaType(item),
    format: detectMangaFormat(item),
    chapters: { current: 0, total: item.chapters ?? null },
  }
}

/** Notifies realm pages that a list changed elsewhere. */
export function announceListChange(realm) {
  window.dispatchEvent(new CustomEvent('ygg:list-changed', { detail: { realm } }))
  window.dispatchEvent(new CustomEvent('ygg:saved'))
}

/**
 * realm 'anime' | 'manga': item is AniList-shaped (above).
 * realm 'drama': item is a TMDB result and `kind` is 'tv' or 'movie'.
 * Resolves the created entry; rejects with a readable message.
 */
export async function addToPlan(realm, item, { kind = 'tv', status } = {}) {
  const body = realm === 'drama'
    ? quickAddPayload(item, kind, status || PLAN_STATUS.drama)
    : anilistPayload(realm, item, status || PLAN_STATUS[realm])
  try {
    const res = await axios.post(`/api/media/${realm}`, body)
    announceListChange(realm)
    return res.data
  } catch (err) {
    const msg = err?.response?.status === 409 ? 'Already in your list.' : (err?.response?.data?.message || 'Couldn’t add it. Please try again.')
    throw new Error(msg, { cause: err })
  }
}
