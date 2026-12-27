// What AniList knows about a character or a person, as their page takes it,
// for Alfheim and Valhalla
import { anilistPosterProps } from '../../utils/display'
import { characterFacts, personFacts } from './anilistFacts'

const ROLE = { MAIN: 'Main', SUPPORTING: 'Supporting', BACKGROUND: 'Background' }
export const roleName = role => ROLE[role] || 'Appears'

const FORMAT_GROUP = { MOVIE: 'Films', OVA: 'Specials', SPECIAL: 'Specials', MUSIC: 'Specials', ONE_SHOT: 'One-shots', NOVEL: 'Novels' }
export const formatGroup = media => FORMAT_GROUP[media.format] || 'Series'

const common = (d, about) => ({
  name: d.name?.full, native: d.name?.native, others: d.name?.alternative || [],
  spoilerNames: (d.name?.alternativeSpoiler || []).filter(Boolean),
  photo: d.image?.large || null, photos: [],
  likes: d.favourites,
  about: { tokens: about.body, length: about.length },
})

export const personView = (p, about) => ({
  ...common(p, about),
  person: true,
  meta: [...(p.primaryOccupations || []).slice(0, 2), p.homeTown?.split(',')[0]],
  facts: personFacts(p, about.facts),
})

/** works: what they are in, once all of it is here (else null) */
export function characterView(c, about, works) {
  const main = works?.filter(w => w.roles.some(r => r.name === ROLE.MAIN)).length
  return {
    ...common(c, about),
    meta: ['Character', main > 0 && (main === works.length ? 'Main character' : `Main in ${main} of ${works.length}`)],
    facts: characterFacts(c, about.facts),
  }
}

/** One title as a row. item: the realm's own card data (source.toItem); more: { group, roles, length } */
export const anilistWork = (realm, media, item, more) => ({
  key: `${media.id}:${more.group}`, id: media.id,
  title: item.title, to: item.to, year: item.year, score: item.score,
  fame: media.popularity || 0,
  thumb: media.coverImage?.medium || media.coverImage?.large || null,
  poster: anilistPosterProps(media.coverImage, '150px'),
  part: {
    realm, id: media.id,
    item: {
      id: media.id, title: item.title, cover: media.coverImage?.extraLarge || media.coverImage?.large,
      format: media.format, countryOfOrigin: media.countryOfOrigin, year: item.year, genres: media.genres,
      episodes: media.episodes, chapters: media.chapters,
    },
  },
  ...more,
})
