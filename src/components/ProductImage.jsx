import { useEffect, useState } from 'react'
import { PRODUCT_IMAGE_FALLBACK, resolveProductImage } from '../lib/product-images'

/**
 * Product photo with storage-path resolution + soft fallback if the URL 404s.
 */
export default function ProductImage({
  src,
  alt = '',
  className,
  width,
  height,
  loading = 'lazy',
  decoding = 'async',
  fallback = PRODUCT_IMAGE_FALLBACK,
  onLoad,
}) {
  const resolved = resolveProductImage(src)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [resolved])

  const finalSrc = failed ? fallback : resolved || fallback

  return (
    <img
      className={className}
      src={finalSrc}
      alt={alt}
      width={width}
      height={height}
      loading={loading}
      decoding={decoding}
      referrerPolicy="no-referrer"
      onLoad={onLoad}
      onError={() => {
        if (!failed && finalSrc !== fallback) setFailed(true)
      }}
    />
  )
}
