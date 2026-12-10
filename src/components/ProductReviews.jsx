import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useReviews } from '../context/ReviewsContext'
import { applyReviewDisplayBoost } from '../lib/review-display-boost'
import { fetchProductReviews, upsertProductReview } from '../lib/reviews'
import { PREVIEW_REVIEWS } from '../lib/preview-reviews'
import { useLocale, useT } from '../i18n/LocaleContext'
import StarRating from './StarRating'

const REVIEWS_PAGE_SIZE = 10

function formatReviewDate(iso, locale) {
  if (!iso) return ''
  try {
    return new Intl.DateTimeFormat(locale || 'en', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso))
  } catch {
    return iso.slice(0, 10)
  }
}

/**
 * @param {{ productId: string, compound?: string, className?: string }} props
 */
export default function ProductReviews({ productId, compound = '', className = '' }) {
  const t = useT()
  const { locale } = useLocale()
  const copy = t('shop.reviews')
  const { user, profile } = useAuth()
  const { configured, getSummary, reload: reloadSummaries, displayCountOverrides } =
    useReviews()

  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitBusy, setSubmitBusy] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitOk, setSubmitOk] = useState(false)
  const [rating, setRating] = useState(5)
  const [body, setBody] = useState('')

  const [shown, setShown] = useState(REVIEWS_PAGE_SIZE)

  const visibleRows =
    !loading && rows.length === 0 && !configured ? PREVIEW_REVIEWS : rows
  const pageRows = visibleRows.slice(0, shown)
  const remaining = visibleRows.length - pageRows.length

  useEffect(() => {
    setShown(REVIEWS_PAGE_SIZE)
  }, [productId])

  const summary = useMemo(() => {
    const fromCtx = rows.length ? getSummary(productId) : null
    if (fromCtx?.count) return fromCtx
    if (!visibleRows.length) return null
    const sum = visibleRows.reduce((s, r) => s + (Number(r.rating) || 0), 0)
    return applyReviewDisplayBoost(
      productId,
      {
        count: visibleRows.length,
        avg: Math.round((sum / visibleRows.length) * 10) / 10,
      },
      displayCountOverrides,
    )
  }, [getSummary, productId, rows.length, visibleRows, displayCountOverrides])

  const displayAvg = summary?.avg ?? 0
  const displayCount = summary?.count ?? 0

  const loadReviews = useCallback(async () => {
    if (!productId || !configured) {
      setRows([])
      setLoading(false)
      return
    }
    setLoading(true)
    const list = await fetchProductReviews(productId, locale)
    setRows(list)
    setLoading(false)
  }, [productId, configured, locale])

  useEffect(() => {
    loadReviews()
  }, [loadReviews])

  const myReview = useMemo(
    () => (user ? rows.find((r) => r.user_id === user.id) : null),
    [rows, user],
  )

  useEffect(() => {
    if (myReview) {
      setRating(myReview.rating)
      setBody(myReview.body || '')
    }
  }, [myReview?.id, myReview?.rating, myReview?.body])

  const onSubmit = async (e) => {
    e.preventDefault()
    if (!user) return
    if (!body.trim()) {
      setSubmitError(copy.bodyRequired || 'Please write a short review.')
      return
    }
    setSubmitBusy(true)
    setSubmitError('')
    setSubmitOk(false)
    const name =
      profile?.full_name?.trim() ||
      user.user_metadata?.full_name ||
      user.email?.split('@')[0] ||
      'Customer'
    const result = await upsertProductReview({
      productId,
      userId: user.id,
      userName: name,
      rating,
      body,
      locale,
    })
    setSubmitBusy(false)
    if (!result.ok) {
      setSubmitError(result.error || copy.submitFailed)
      return
    }
    setSubmitOk(true)
    await Promise.all([loadReviews(), reloadSummaries()])
  }

  if (!productId) return null

  return (
    <section
      id="product-reviews"
      className={`product-reviews${className ? ` ${className}` : ''}`}
      aria-labelledby="product-reviews-title"
    >
      <header className="product-reviews__head">
        <h2 id="product-reviews-title" className="pdp-article__title">
          {copy.heading}
        </h2>
        {displayCount > 0 ? (
          <div className="product-reviews__summary">
            <StarRating value={displayAvg} count={displayCount} size="md" />
            <p className="product-reviews__summary-text">
              {copy.basedOn?.replace('{count}', String(displayCount)) ||
                `${displayCount} verified reviews`}
            </p>
          </div>
        ) : !loading ? (
          <p className="product-reviews__empty">{copy.empty}</p>
        ) : null}
      </header>

      {loading ? (
        <p className="product-reviews__loading">{t('shop.loading')}</p>
      ) : (
        <>
          <ul className="product-reviews__list">
            {pageRows.map((r) => (
              <li key={r.id} className="product-reviews__item">
                <div className="product-reviews__meta">
                  <StarRating value={r.rating} showValue={false} size="sm" />
                  <strong>{r.user_name || copy.anonymous}</strong>
                  <time dateTime={r.created_at}>{formatReviewDate(r.created_at, locale)}</time>
                </div>
                <p className="product-reviews__body">{r.body}</p>
              </li>
            ))}
          </ul>
          {visibleRows.length > REVIEWS_PAGE_SIZE ? (
            <div className="product-reviews__more">
              <p className="product-reviews__more-count">
                {(copy.showing || 'Showing {shown} of {total}')
                  .replace('{shown}', String(pageRows.length))
                  .replace('{total}', String(visibleRows.length))}
              </p>
              {remaining > 0 ? (
                <button
                  type="button"
                  className="product-reviews__more-btn"
                  onClick={() => setShown((n) => n + REVIEWS_PAGE_SIZE)}
                >
                  {(copy.showMore || 'Show more reviews ({count} left)').replace(
                    '{count}',
                    String(remaining),
                  )}
                </button>
              ) : null}
            </div>
          ) : null}
        </>
      )}

      <div className="product-reviews__form-wrap">
        <h3 className="product-reviews__form-title">
          {myReview ? copy.updateTitle : copy.writeTitle}
          {compound ? ` — ${compound}` : ''}
        </h3>
        {user ? (
          <form className="product-reviews__form" onSubmit={onSubmit}>
            <fieldset className="product-reviews__stars-input">
              <legend className="visually-hidden">{copy.ratingLabel}</legend>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`product-reviews__star-btn${rating >= n ? ' is-on' : ''}`}
                  aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`}
                  aria-pressed={rating >= n}
                  onClick={() => setRating(n)}
                >
                  ★
                </button>
              ))}
            </fieldset>
            <label className="product-reviews__field">
              <span>{copy.bodyLabel}</span>
              <textarea
                rows={4}
                value={body}
                onChange={(ev) => setBody(ev.target.value)}
                placeholder={copy.bodyPlaceholder}
                maxLength={2000}
                required
              />
            </label>
            {submitError ? <p className="product-reviews__error">{submitError}</p> : null}
            {submitOk ? <p className="product-reviews__success">{copy.submitThanks}</p> : null}
            <button type="submit" className="product-reviews__submit" disabled={submitBusy}>
              {submitBusy ? copy.submitting : myReview ? copy.submitUpdate : copy.submit}
            </button>
          </form>
        ) : (
          <p className="product-reviews__signin">
            {copy.signInPrompt}{' '}
            <Link to="/login">{copy.signInLink}</Link>
          </p>
        )}
      </div>
    </section>
  )
}