// Alfheim's anime from AniList, for its Archive, Search and Compare
import { createAnilistSource } from '../../components/archive/anilistSource'
import { createAnilistFinder } from '../../components/search/anilistFinder'
import { detectAnimeFormat } from '../../utils/anilistAnimeSearch'
import { C, FORMAT_COLOR } from './theme'
import { characterTo, infoTo, personTo } from './infoLink'

const TYPES = [
  { value: 'all',     label: 'All' },
  { value: 'series',  label: 'Series',  filter: { formats: ['TV', 'TV_SHORT', 'ONA'] } },
  { value: 'movie',   label: 'Movie',   filter: { formats: ['MOVIE'] } },
  { value: 'ova',     label: 'OVA',     filter: { formats: ['OVA'] } },
  { value: 'special', label: 'Special', filter: { formats: ['SPECIAL'] } },
]

export const source = createAnilistSource({ mediaType: 'ANIME', types: TYPES, typeOf: detectAnimeFormat, hrefOf: infoTo })
export const finder = {
  ...createAnilistFinder({ source, mediaType: 'ANIME', types: TYPES, fame: { known: 50000, gem: 30000 }, characterTo, personTo }),
  quickTypes: TYPES.map(({ value, label }) => ({ value, label, color: FORMAT_COLOR[label] || C.primary })),
}
