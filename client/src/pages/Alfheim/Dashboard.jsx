// Alfheim's Dashboard: the shared page (components/dashboard) with your anime
import { useCallback, useMemo } from 'react'
import { usePageTitle } from '../../hooks/usePageTitle'
import { DashThemeContext } from '../../components/dashboard/dashTheme'
import DashView from '../../components/dashboard/DashView'
import { anilistItem, anilistPoster, useAnilistDash } from '../../components/dashboard/useAnilistDash'
import { fetchAnimeDashboard } from '../../utils/anilistAnimeSearch'
import { storedAnilistPosterProps } from '../../utils/display'
import { fetchRecommendations } from './alfheimQueries'
import { source } from './catalogue'
import { ALF_DASH } from './dashboard/theme'
import Top10Section from './dashboard/Top10Section'
import { useAiring } from './dashboard/useAiring'
import { BusyNote } from './feedback'
import { useAnimeList } from './listStore'
import { look } from './look'
import { STATUS_COLOR } from './theme'
import { useProfileList } from './useProfileList'

const words = { all: 'anime', plan: 'Plan to watch', cast: 'Cast the runes', follow: 'watchers' }
const toItem = anilistItem(source)
const loadLiked = async seeds => (await fetchRecommendations(seeds.map(e => e.anilistId))).map(l => l.map(toItem))

export default function Dashboard({ isCompact = false }) {
  usePageTitle('Alfheim')
  const { entries, status, reload } = useAnimeList({ fresh: true })
  const list = useMemo(() => ({ entries, retry: reload, state: status === 'idle' ? 'off' : status }), [entries, status, reload])
  const { find, form, create } = useProfileList()
  const boxes = useAnilistDash({ fetchBoard: fetchAnimeDashboard, toItem, loadLiked, list, find, memoryKey: 'alf:explore' })
  const airing = useAiring(entries, status === 'ready')
  const add = useCallback(m => create(m.part), [create])
  return (
    <DashView
      realm="anime" look={look} words={words} list={list} find={find} boxes={boxes} airing={airing}
      poster={anilistPoster} entryPoster={storedAnilistPosterProps} statusColor={STATUS_COLOR} form={form} source={source} add={add}
      top10={<DashThemeContext.Provider value={ALF_DASH}><Top10Section isCompact={isCompact} /></DashThemeContext.Provider>}
      note={<BusyNote active={boxes.trending.state === 'loading'} style={{ marginTop: 14 }} />}
    />
  )
}
