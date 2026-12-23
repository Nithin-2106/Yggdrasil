import type { Model } from 'mongoose'
import Anime, { IAnime } from './Anime.js'
import Manga, { IManga } from './Manga.js'
import Drama, { IDrama } from './Drama.js'
import Screen, { IScreen } from './Screen.js'

export type MediaType = 'anime' | 'manga' | 'drama' | 'screen'
type MediaDocument = IAnime | IManga | IDrama | IScreen

// Maps the `type` route param (/api/media/:type) to its Mongoose model.
export const MEDIA_MODELS: Record<MediaType, Model<MediaDocument>> = {
  anime: Anime as unknown as Model<MediaDocument>,
  manga: Manga as unknown as Model<MediaDocument>,
  drama: Drama as unknown as Model<MediaDocument>,
  screen: Screen as unknown as Model<MediaDocument>,
}

// Every list, in the realms' order (request schemas check against it)
export const MEDIA_TYPES = Object.keys(MEDIA_MODELS) as [MediaType, ...MediaType[]]

// The external API id each type is keyed by. TMDB numbers films and series
// separately, so entries keyed by it are matched by `tmdbKind` too.
export const EXTERNAL_ID: Record<MediaType, 'anilistId' | 'tmdbId'> = {
  anime: 'anilistId', manga: 'anilistId', drama: 'tmdbId', screen: 'tmdbId',
}
export const hasTmdbKind = (type: MediaType) => EXTERNAL_ID[type] === 'tmdbId'

export function isMediaType(value: string | string[] | undefined): value is MediaType {
  // Object.hasOwn, not `in` — `in` also matches inherited keys like
  // "constructor", which would resolve to a non-model and crash the route.
  return typeof value === 'string' && Object.hasOwn(MEDIA_MODELS, value)
}