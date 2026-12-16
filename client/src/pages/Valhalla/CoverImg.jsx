import { useState } from 'react'
import { smallerCoverUrl } from './links'

/**
 * A stored cover shown at a smaller AniList size (thumbnails and rails
 * don't need the extraLarge file). If the smaller file can't be loaded,
 * it falls back to the original URL once.
 */
export default function CoverImg({ src, size = 'large', ...props }) {
  const [failed, setFailed] = useState(null)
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
