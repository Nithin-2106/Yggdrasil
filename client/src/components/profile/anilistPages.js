// AniList sends 25 rows a page. After the first, several are asked for in one
// request, under a name each, so a long career costs few of the ~30 requests
// a minute AniList allows.
const AT_ONCE = 4
const NAMES = Array.from({ length: AT_ONCE }, (_, i) => `more${i}`)

/** field(page) is the query for one page of the list. */
export const morePages = (field, from) => NAMES.map((name, i) => `${name}: ${field(from + i)}`).join('\n')

/** node holds the pages above; toItems(edges) makes the list's items. Resolves { items, next }. */
export function readPages(node, toItems, from) {
  const pages = NAMES.map(name => node?.[name])
  return { items: toItems(pages.flatMap(p => p?.edges || [])), next: pages.at(-1)?.pageInfo?.hasNextPage ? from + AT_ONCE : null }
}

/** The first page, which comes with the character or person. */
export const firstPage = (list, toItems) => ({ items: toItems(list?.edges || []), next: list?.pageInfo?.hasNextPage ? 2 : null })
