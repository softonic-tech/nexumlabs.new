import { useMemo } from 'react'
import {
  parseProductTranslationHtml,
  scopeProductDocStyles,
  stripReviewsFromMainHtml,
} from '../lib/product-translation-html'

/**
 * Renders stored product_translation HTML with embedded Nexum styles (scoped wrapper).
 */
export default function ProductTranslationContent({
  html,
  part = 'description',
  className = '',
  omitReviews = false,
}) {
  const parsed = useMemo(() => parseProductTranslationHtml(html), [html])

  if (!html?.trim()) return null

  const fragment =
    part === 'reviews'
      ? parsed.reviewsSection
      : part === 'main'
        ? parsed.mainHtml
        : parsed.isFullDocument
          ? parsed.descriptionSection
          : html

  const htmlFragment =
    omitReviews && part === 'main' ? stripReviewsFromMainHtml(fragment) : fragment

  if (!htmlFragment?.trim()) return null

  const scopedStyles = scopeProductDocStyles(parsed.styles)

  return (
    <div className={`pdp-rich-root ${className}`.trim()}>
      <div className="pdp-rich nexum-product-doc">
      {scopedStyles ? (
        <style dangerouslySetInnerHTML={{ __html: scopedStyles }} />
      ) : null}
      <main className="page-shell" dangerouslySetInnerHTML={{ __html: htmlFragment }} />
      </div>
    </div>
  )
}