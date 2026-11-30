import { useEffect, useMemo, useState } from 'react'
import {
  fetchServicePoints,
  formatOpeningHours,
  formatServicePointLocality,
  formatServicePointStreet,
} from '../lib/shipping'
import { useT } from '../i18n/LocaleContext'

const LOAD_DEBOUNCE_MS = 400

/**
 * Nexum Labs–style pickup point picker (SendCloud via our API).
 * Owns loading only — parent owns selection + submit gating.
 */
export default function ServicePointPicker({
  rateId,
  countryCode,
  postalCode,
  city,
  selectedId,
  onSelect,
}) {
  const t = useT()
  const copy = t('checkout.form.servicePoint') || {}
  const [state, setState] = useState({ kind: 'idle' })
  const [attempt, setAttempt] = useState(0)

  const trimmedPostcode = String(postalCode || '').trim()
  const trimmedCity = String(city || '').trim()

  useEffect(() => {
    if (!countryCode || !trimmedPostcode) {
      setState({ kind: 'idle' })
      return undefined
    }

    const controller = new AbortController()
    setState({ kind: 'loading' })
    const timer = setTimeout(() => {
      fetchServicePoints(
        {
          rateId,
          countryCode,
          postalCode: trimmedPostcode,
          city: trimmedCity || null,
        },
        { signal: controller.signal },
      )
        .then((response) => {
          if (controller.signal.aborted) return
          switch (response.status) {
            case 'OK':
              setState(
                response.points?.length
                  ? { kind: 'ok', points: response.points }
                  : { kind: 'noneNearby' },
              )
              break
            case 'ADDRESS_NOT_FOUND':
              setState({ kind: 'addressNotFound' })
              break
            case 'NONE_NEARBY':
              setState({ kind: 'noneNearby' })
              break
            default:
              setState({ kind: 'unavailable' })
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) setState({ kind: 'unavailable' })
        })
    }, LOAD_DEBOUNCE_MS)

    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [rateId, countryCode, trimmedPostcode, trimmedCity, attempt])

  const dayLabels = useMemo(
    () => ({
      monday: copy.days?.monday || 'Mon',
      tuesday: copy.days?.tuesday || 'Tue',
      wednesday: copy.days?.wednesday || 'Wed',
      thursday: copy.days?.thursday || 'Thu',
      friday: copy.days?.friday || 'Fri',
      saturday: copy.days?.saturday || 'Sat',
      sunday: copy.days?.sunday || 'Sun',
    }),
    [copy.days],
  )

  const selected =
    state.kind === 'ok' ? state.points.find((point) => point.id === selectedId) : undefined
  const selectedHours = selected ? formatOpeningHours(selected.openingHours, dayLabels) : ''

  return (
    <fieldset className="service-point-picker" data-state={state.kind}>
      <legend>{copy.heading || 'Pickup point'}</legend>
      <p className="checkout-hint">{copy.helper || 'Choose your pickup point to confirm the order'}</p>

      <div className="service-point-status" role="status" aria-live="polite">
        {state.kind === 'idle' && <p className="checkout-hint">{copy.needPostcode}</p>}
        {state.kind === 'loading' && <p className="checkout-hint">{copy.loading}</p>}
        {state.kind === 'addressNotFound' && <p className="checkout-error">{copy.addressNotFound}</p>}
        {state.kind === 'noneNearby' && <p className="checkout-error">{copy.noneNearby}</p>}
        {state.kind === 'unavailable' && (
          <div className="service-point-unavailable">
            <p className="checkout-error">{copy.unavailable}</p>
            <button type="button" className="checkout-back" onClick={() => setAttempt((n) => n + 1)}>
              {copy.retry || 'Try again'}
            </button>
          </div>
        )}
      </div>

      {state.kind === 'ok' && (
        <>
          <select
            className="service-point-select"
            aria-label={copy.heading || 'Pickup point'}
            value={state.points.some((p) => p.id === selectedId) ? selectedId || '' : ''}
            onChange={(event) => {
              const point = state.points.find((p) => p.id === event.target.value)
              if (point) onSelect(point)
            }}
          >
            <option value="" disabled>
              {copy.placeholder || 'Select a pickup point'}
            </option>
            {state.points.map((point) => {
              const street = formatServicePointStreet(point)
              const km =
                point.distanceMeters == null
                  ? ''
                  : (copy.distance || '{km} km').replace(
                      '{km}',
                      (point.distanceMeters / 1000).toFixed(1),
                    )
              return (
                <option key={point.id} value={point.id}>
                  {[point.name, street, km].filter(Boolean).join(' · ')}
                </option>
              )
            })}
          </select>

          {selected && (
            <div className="service-point-selected">
              <strong>{selected.name}</strong>
              {formatServicePointStreet(selected) ? (
                <span>{formatServicePointStreet(selected)}</span>
              ) : null}
              {formatServicePointLocality(selected) ? (
                <span>{formatServicePointLocality(selected)}</span>
              ) : null}
              {selectedHours ? <span>{selectedHours}</span> : null}
              <em>
                {(copy.shopType && copy.shopType[selected.shopType]) ||
                  copy.shopType?.other ||
                  'Pickup point'}
              </em>
            </div>
          )}
        </>
      )}
    </fieldset>
  )
}
