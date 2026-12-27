// Valhalla's Search: the shared page (components/search) with AniList's manga,
// and a switch for 18+ titles (off by default, remembered on this device)
import { useState } from 'react'
import Search from '../../components/search/SearchPage'
import { anilistPosterProps } from '../../utils/display'
import { readAdultPref, writeAdultPref } from './adultPref'
import { finder } from './catalogue'
import { look } from './look'
import { useProfileList } from './useProfileList'

const poster = item => anilistPosterProps(item.cover, '(max-width: 1023px) 30vw, 180px')

export default function SearchPage({ recents }) {
  const [adult, setAdult] = useState(readAdultPref)
  return (
    <Search
      realm="manga" name="Valhalla" look={look} source={finder} useList={useProfileList} poster={poster} recents={recents} label="Search manga"
      adult={{ on: adult, set: on => { writeAdultPref(on); setAdult(on) } }}
    />
  )
}
