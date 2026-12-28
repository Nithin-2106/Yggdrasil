// Alfheim's Dashboard: the shared page (components/dashboard) with your anime
import { useMemo } from 'react'
import { usePageTitle } from '../../hooks/usePageTitle'
import { DashThemeContext } from '../../components/dashboard/dashTheme'
import DashView from '../../components/dashboard/DashView'
import { anilistItem, anilistPoster, useAnilistDash } from '../../components/dashboard/useAnilistDash'
import { useOneMore } from '../../components/mylist/useOneMore'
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
import { steps } from './oneMoreSteps'
import { STATUS_COLOR } from './theme'
import { useProfileList } from './useProfileList'

const words = { line: 'Realm of the Elves · Anime', all: 'anime', plan: 'Plan to watch', cast: 'Cast the runes' }
const toItem = anilistItem(source)
const loadLiked = async seeds => (await fetchRecommendations(seeds.map(e => e.anilistId))).map(g => g.items.map(toItem))

export default function Dashboard({ isCompact = false }) {
  usePageTitle('Alfheim')
  const { entries, status, reload } = useAnimeList({ fresh: true })
  const list = useMemo(() => ({ entries, retry: reload, state: status === 'idle' ? 'off' : status }), [entries, status, reload])
  const work = useProfileList()
  const boxes = useAnilistDash({ fetchBoard: fetchAnimeDashboard, toItem, loadLiked, list, find: work.find, memoryKey: 'alf:explore' })
  const airing = useAiring(entries, status === 'ready')
  const onMore = useOneMore(steps, { active: 'Watching', unit: 'episode', entries })
  return (
    <DashView
      realm="anime" look={look} words={words} list={list} work={work} boxes={boxes} airing={airing}
      poster={anilistPoster} entryPoster={storedAnilistPosterProps} statusColor={STATUS_COLOR} onMore={onMore} form={work.form}
      top10={<DashThemeContext.Provider value={ALF_DASH}><Top10Section isCompact={isCompact} /></DashThemeContext.Provider>}
      note={<BusyNote active={boxes.trending.state === 'loading'} style={{ marginTop: 14 }} />}
    />
  )
}
