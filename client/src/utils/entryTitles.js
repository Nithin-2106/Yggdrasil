// My List's title filter: the app-wide matcher (searchRank.js) on an entry.
import { matchesQuery } from './searchRank'

/** Does the entry match what was typed in My List's filter? */
export const entryMatchesQuery = (entry, query) => matchesQuery(query, [entry.title])
