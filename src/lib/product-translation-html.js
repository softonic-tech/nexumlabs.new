/**
 * Parse Nexum-style product_translation.description (full HTML doc or fragment).
 */

function extractStyles(html) {
  const styles = []
  const re = /<style[^>]*>([\s\S]*?)<\/style>/gi
  let m
  while ((m = re.exec(html))) {
    styles.push(m[1])
  }
  return styles.join('\n')
}

function extractBodyInner(html) {
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)
  if (bodyMatch) return bodyMatch[1].trim()
  return html.trim()
}

function extractMainInner(bodyHtml) {
  const mainMatch = bodyHtml.match(
    /<main[^>]*class=["'][^"']*page-shell[^"']*["'][^>]*>([\s\S]*)<\/main>/i,
  )
  if (mainMatch) return mainMatch[1].trim()
  const mainAny = bodyHtml.match(/<main[^>]*>([\s\S]*)<\/main>/i)
  if (mainAny) return mainAny[1].trim()
  return bodyHtml
}

/** Match a top-level section by id, including nested child sections. */
function extractSectionById(mainHtml, id) {
  const openRe = new RegExp(`<section[^>]*id=["']${id}["'][^>]*>`, 'i')
  const open = mainHtml.match(openRe)
  if (!open || open.index === undefined) return ''

  const start = open.index
  let depth = 0
  let i = start
  const tagRe = /<\/?section\b[^>]*>/gi
  tagRe.lastIndex = start

  let tag
  while ((tag = tagRe.exec(mainHtml))) {
    const isClose = /^<\//.test(tag[0])
    if (isClose) {
      if (depth === 0) {
        return mainHtml.slice(start, tag.index + tag[0].length)
      }
      depth -= 1
    } else {
      if (tag.index > start) depth += 1
    }
    i = tag.index + tag[0].length
    if (i >= mainHtml.length) break
  }
  return ''
}

function extractReviewsSection(mainHtml) {
  if (!mainHtml) return ''

  const byId =
    mainHtml.match(/<section[^>]*id="(?:resenas|reviews|reseñas)"[^>]*>[\s\S]*?<\/section>/i) ||
    mainHtml.match(/<section[^>]*id='(?:resenas|reviews)'[^>]*>[\s\S]*?<\/section>/i)
  if (byId) return byId[0]

  const byGrid = mainHtml.match(/<section[^>]*>[\s\S]*?reviews-grid[\s\S]*?<\/section>/i)
  if (byGrid) return byGrid[0]

  const byCard = mainHtml.match(/<section[^>]*>[\s\S]*?class="review-card[\s\S]*?<\/section>/i)
  if (byCard) return byCard[0]

  return ''
}

function stripScripts(html) {
  return html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
}

/** Avoid full-page bleed from embedded product docs. */
export function scopeProductDocStyles(css) {
  if (!css) return ''
  return css
    .replace(/\bhtml\s*\{/gi, '.pdp-rich-root {')
    .replace(/\bbody\s*\{/gi, '.pdp-rich.nexum-product-doc {')
}

/** True when the body has review cards, not only CSS definitions in <style>. */
export function bodyHasReviewMarkup(mainHtml) {
  if (!mainHtml) return false
  return (
    mainHtml.includes('reviews-grid') ||
    /class="[^"]*\breview-card\b/.test(mainHtml) ||
    /<section[^>]*id="(?:resenas|reviews)"/i.test(mainHtml)
  )
}

/**
 * @param {string} rawHtml
 * @returns {{
 *   styles: string,
 *   mainHtml: string,
 *   descriptionSection: string,
 *   reviewsSection: string,
 *   hasReviews: boolean,
 *   isFullDocument: boolean,
 * }}
 */
/** Remove embedded review markup when live Supabase reviews are shown. */
export function stripReviewsFromMainHtml(mainHtml) {
  const section = extractReviewsSection(mainHtml)
  if (!section) return mainHtml
  return String(mainHtml).replace(section, '').trim()
}

export function parseProductTranslationHtml(rawHtml) {
  const html = stripScripts(String(rawHtml || '').trim())
  if (!html) {
    return {
      styles: '',
      mainHtml: '',
      descriptionSection: '',
      reviewsSection: '',
      hasReviews: false,
      isFullDocument: false,
    }
  }

  const isFullDocument = /<html[\s>]/i.test(html) || /<body[\s>]/i.test(html)
  const styles = isFullDocument ? extractStyles(html) : ''
  const bodyInner = isFullDocument ? extractBodyInner(html) : html
  const mainHtml = extractMainInner(bodyInner) || bodyInner

  const descriptionSection = extractSectionById(mainHtml, 'descripcion')
  const reviewsSection = extractReviewsSection(mainHtml)
  const hasReviews = bodyHasReviewMarkup(reviewsSection || mainHtml)

  return {
    styles,
    mainHtml,
    descriptionSection: descriptionSection || mainHtml,
    reviewsSection,
    hasReviews,
    isFullDocument,
  }
}