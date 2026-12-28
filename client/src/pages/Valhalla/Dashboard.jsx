// Valhalla's Dashboard: the shared page (components/dashboard) with your manga
import { useCallback, useMemo } from 'react'
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { DashThemeContext } from '../../components/dashboard/dashTheme'
import DashView from '../../components/dashboard/DashView'
import { anilistItem, anilistPoster, useAnilistDash } from '../../components/dashboard/useAnilistDash'
import { useOneMore } from '../../components/mylist/useOneMore'
import { fetchMangaDashboard } from '../../utils/anilistSearch'
import { storedAnilistPosterProps } from '../../utils/display'
import { fetchLiked } from './anilistExtra'
import { source } from './catalogue'
import { behindOf, useLatestChapters } from './chaptersBehind'
import { VAL_DASH } from './dashboard/theme'
import Top10Section from './dashboard/Top10Section'
import { useMangaList } from './listCache'
import { look } from './look'
import { steps } from './oneMoreSteps'
import { AniListBusyNote } from './StatusNotes'
import { STATUS_COLOR } from './theme'
import { useProfileList } from './useProfileList'

const words = { line: 'Hall of the Chosen · Manga', all: 'manga', plan: 'Plan to read', cast: 'Stir the embers' }
const toItem = anilistItem(source)
const loadLiked = async seeds => (await fetchLiked(seeds.map(e => Number(e.anilistId)))).map(l => l.map(toItem))

export default function Dashboard({ isCompact = false }) {
  usePageTitle('Valhalla')
  const { user, loading: authLoading } = useAuth()
  const { manga: entries, loading, error, retry } = useMangaList(user, authLoading)
  const state = authLoading ? 'loading' : !user ? 'off' : loading ? 'loading' : error ? 'error' : 'ready'
  const list = useMemo(() => ({ entries, retry, state }), [entries, retry, state])
  const work = useProfileList()
  const boxes = useAnilistDash({ fetchBoard: fetchMangaDashboard, toItem, loadLiked, list, find: work.find, memoryKey: 'val:explore' })
  const latest = useLatestChapters(entries)
  const behind = useCallback(entry => behindOf(entry, latest), [latest])
  const onMore = useOneMore(steps, { active: 'Reading', unit: 'chapter', entries })
  return (
    <DashView
      realm="manga" look={look} words={words} list={list} work={work} boxes={boxes} behindOf={behind}
      poster={anilistPoster} entryPoster={storedAnilistPosterProps} statusColor={STATUS_COLOR} onMore={onMore} form={work.form}
      top10={<DashThemeContext.Provider value={VAL_DASH}><Top10Section isCompact={isCompact} /></DashThemeContext.Provider>}
      note={boxes.trending.state === 'loading' && <AniListBusyNote style={{ marginTop: 14 }} />}
    />
  )
}
