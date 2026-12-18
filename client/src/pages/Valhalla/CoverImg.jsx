import { useState } from 'react'
import { smallerCoverUrl } from './links'
import { storedAnilistPosterProps } from '../../utils/display'

/**
 * A stored cover shown at a smaller AniList size (thumbnails and rails
 * don't need the extraLarge file). If the smaller file can't be loaded,
 * it falls back to the original URL once.
 *
 * With `sizes` (the poster's rendered width), a stored AniList cover gets a
 * srcset instead: ordinary screens keep a small file and high-density
 * screens fetch a bigger one (falling back to the stored file on error).
 */
export default function CoverImg({ src, size = 'large', sizes, ...props }) {
  const [failed, setFailed] = useState(null)
  if (sizes) {
    const poster = storedAnilistPosterProps(src, sizes)
    if (poster.srcSet) return <img {...props} {...poster} />
  }
  const small = smallerCoverUrl(src, size)
  const useOriginal = failed === src || small === src
  return (
    <img
      {...props}
      src={useOriginal ? src : small}
      onError={useOriginal ? undefined : () => setFailed(src)}
    />
  )
}
