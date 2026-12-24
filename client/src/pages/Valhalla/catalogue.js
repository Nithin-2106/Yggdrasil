// Valhalla's manga from AniList, for its Archive, Search and Compare
import { createAnilistSource } from '../../components/archive/anilistSource'
import { createAnilistFinder } from '../../components/search/anilistFinder'
import { detectMangaType } from '../../utils/anilistSearch'
import { C, TYPE_COLOR } from './theme'
import { infoPath, pagePath } from './links'

const TYPES = [
  { value: 'all',    label: 'All' },
  { value: 'manga',  label: 'Manga',  filter: { country: 'JP' } },
  { value: 'manhwa', label: 'Manhwa', filter: { country: 'KR' } },
  { value: 'manhua', label: 'Manhua', filter: { country: 'CN' } },
]

export const source = createAnilistSource({ mediaType: 'MANGA', types: TYPES, typeOf: detectMangaType, hrefOf: infoPath })
export const finder = {
  ...createAnilistFinder({
    source, mediaType: 'MANGA', types: TYPES, fame: { known: 20000, gem: 12000 },
    characterTo: id => `${pagePath('Character')}&id=${id}`, personTo: id => `${pagePath('Person')}&id=${id}`,
  }),
  quickTypes: TYPES.map(({ value, label }) => ({ value, label, color: TYPE_COLOR[label] || C.primary })),
}
