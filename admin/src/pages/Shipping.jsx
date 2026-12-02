import { useEffect, useState } from 'react'
import ShortLabel from '../components/ShortLabel'
import { LoadingBlock } from '../components/ui'
import { supabase } from '../lib/supabase'

const COUNTRIES = [
  { value: 'BE', label: 'Belgium' },
  { value: 'FR', label: 'France' },
  { value: 'DE', label: 'Germany' },
  { value: 'IT', label: 'Italy' },
  { value: 'LU', label: 'Luxembourg' },
  { value: 'NL', label: 'Netherlands' },
  { value: 'PT', label: 'Portugal' },
  { value: 'ES', label: 'Spain' },
]

function blankRate() {
  return {
    id: `rate-${Date.now().toString(36)}`,
    name: 'New method',
    eta: '3-5 days after dispatch',
    price: 8.95,
    deliveryType: 'SERVICE_POINT',
    enabled: true,
    isActive: true,
    carrierPreset: 'pickup',
    strategy: 'FLAT',
  }
}

function blankZone() {
  return {
    id: `zone-${Date.now().toString(36)}`,
    name: 'New zone',
    countryCodes: [],
    sortOrder: 0,
    rates: [blankRate()],
  }
}

export default function Shipping() {
  const [rowId, setRowId] = useState(null)
  const [shipping, setShipping] = useState(null)
  const [zones, setZones] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  useEffect(() => {
    let alive = true
    ;(async () => {
      const { data, error: err } = await supabase.from('site_settings').select('*').limit(1).maybeSingle()
      if (!alive) return
      if (err) {
        setError(err.message)
        setLoading(false)
        return
      }
      setRowId(data?.id ?? 1)
      setShipping(data?.shipping || {})
      setZones(Array.isArray(data?.shipping?.zones) ? data.shipping.zones : [])
      setLoading(false)
    })()
    return () => {
      alive = false
    }
  }, [])

  const usedByOther = (zoneIndex, code) =>
    zones.some(
      (zone, index) => index !== zoneIndex && (zone.countryCodes || []).includes(code) && !zone.deletedAt,
    )

  const patchZone = (index, patch) => {
    setZones((prev) => prev.map((zone, i) => (i === index ? { ...zone, ...patch } : zone)))
    setOk('')
  }

  const toggleCountry = (index, code) => {
    const zone = zones[index]
    const has = (zone.countryCodes || []).includes(code)
    if (!has && usedByOther(index, code)) {
      setError(`${code} is already in another zone.`)
      return
    }
    setError('')
    const countryCodes = has
      ? zone.countryCodes.filter((item) => item !== code)
      : [...(zone.countryCodes || []), code]
    patchZone(index, { countryCodes })
  }

  const patchRate = (zoneIndex, rateIndex, key, value) => {
    setZones((prev) =>
      prev.map((zone, i) => {
        if (i !== zoneIndex) return zone
        const rates = [...(zone.rates || [])]
        rates[rateIndex] = { ...rates[rateIndex], [key]: value, isActive: key === 'enabled' ? value : rates[rateIndex].isActive }
        return { ...zone, rates }
      }),
    )
    setOk('')
  }

  const save = async () => {
    setSaving(true)
    setError('')
    setOk('')
    const nextShipping = {
      ...(shipping || {}),
      zones: zones.map((zone, index) => ({
        ...zone,
        sortOrder: Number(zone.sortOrder ?? index) || 0,
        countryCodes: [...new Set(zone.countryCodes || [])],
        rates: (zone.rates || []).map((rate) => ({
          ...rate,
          price: Math.max(0, Number(rate.price) || 0),
          isActive: rate.enabled !== false && rate.isActive !== false,
          enabled: rate.enabled !== false && rate.isActive !== false,
          strategy: 'FLAT',
          deliveryType: 'SERVICE_POINT',
        })),
      })),
    }
    const { error: err } = await supabase.from('site_settings').update({ shipping: nextShipping }).eq('id', rowId)
    setSaving(false)
    if (err) {
      setError(err.message)
      return
    }
    setShipping(nextShipping)
    setOk('Shipping zones saved. Checkout uses the zone that contains the customer country.')
  }

  if (loading) {
    return (
      <div className="page shipping-page">
        <LoadingBlock label="Loading shipping…" />
      </div>
    )
  }

  return (
    <div className="page shipping-page">
      <header className="page-head">
        <div>
          <p className="kicker">Fulfilment</p>
          <h1>Shipping zones</h1>
          <p className="page-sub muted">
            Same idea as the Nest dashboard: a country belongs to one zone, and that zone’s active rates are offered at checkout.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={() => setZones((prev) => [...prev, blankZone()])}>
          Add zone
        </button>
      </header>

      {error && <p className="form-error banner">{error}</p>}
      {ok && <p className="form-ok banner">{ok}</p>}

      {zones.length === 0 ? (
        <section className="panel">
          <p className="muted">
            No zones yet. Checkout keeps using the flat tariffs in Settings until you add a zone.
          </p>
        </section>
      ) : (
        zones.map((zone, zoneIndex) => (
          <section key={zone.id || zoneIndex} className="panel">
            <div className="panel-head">
              <h2>{zone.name || 'Zone'}</h2>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setZones((prev) => prev.filter((_, i) => i !== zoneIndex))}
              >
                Remove zone
              </button>
            </div>
            <div className="form-grid">
              <label className="settings-field">
                <span>Zone name</span>
                <input value={zone.name} onChange={(e) => patchZone(zoneIndex, { name: e.target.value })} />
              </label>
              <label className="settings-field">
                <span>Sort order</span>
                <input
                  type="number"
                  min={0}
                  value={zone.sortOrder ?? zoneIndex}
                  onChange={(e) => patchZone(zoneIndex, { sortOrder: Number(e.target.value) || 0 })}
                />
              </label>
            </div>
            <div className="shipping-zone-block">
              <p className="field-section-label">Countries</p>
              <div className="status-chips">
              {COUNTRIES.map((country) => {
                const on = (zone.countryCodes || []).includes(country.value)
                const taken = !on && usedByOther(zoneIndex, country.value)
                return (
                  <button
                    key={country.value}
                    type="button"
                    className={`status-chip${on ? ' active' : ''}`}
                    disabled={taken}
                    onClick={() => toggleCountry(zoneIndex, country.value)}
                    title={taken ? 'Already in another zone' : country.label}
                  >
                    {country.value}
                  </button>
                )
              })}
              </div>
            </div>

            <div className="rates-editor">
              {(zone.rates || []).map((rate, rateIndex) => (
                <article key={rate.id || rateIndex} className="rate-card">
                  <div className="rate-card-grid">
                    <label className="settings-field">
                      <span>Name</span>
                      <input value={rate.name} onChange={(e) => patchRate(zoneIndex, rateIndex, 'name', e.target.value)} />
                    </label>
                    <label className="settings-field">
                      <span>Price (€)</span>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={rate.price}
                        onChange={(e) => patchRate(zoneIndex, rateIndex, 'price', e.target.value)}
                      />
                    </label>
                    <label className="settings-field">
                      <span>ETA</span>
                      <input value={rate.eta || ''} onChange={(e) => patchRate(zoneIndex, rateIndex, 'eta', e.target.value)} />
                    </label>
                    <label className="settings-field">
                      <span>Carrier</span>
                      <select
                        value={rate.carrierPreset || 'pickup'}
                        onChange={(e) => patchRate(zoneIndex, rateIndex, 'carrierPreset', e.target.value)}
                      >
                        <option value="pickup">InPost</option>
                        <option value="ups">UPS</option>
                      </select>
                    </label>
                  </div>
                  <div className="rate-card-footer">
                    <label className="rate-switch">
                      <input
                        type="checkbox"
                        checked={rate.enabled !== false && rate.isActive !== false}
                        onChange={(e) => patchRate(zoneIndex, rateIndex, 'enabled', e.target.checked)}
                      />
                      <span>{rate.enabled !== false && rate.isActive !== false ? 'Active at checkout' : 'Inactive'}</span>
                    </label>
                    <button
                      type="button"
                      className="btn-ghost rate-remove"
                      onClick={() =>
                        patchZone(zoneIndex, {
                          rates: (zone.rates || []).filter((_, i) => i !== rateIndex),
                        })
                      }
                    >
                      Remove rate
                    </button>
                  </div>
                </article>
              ))}
              <button
                type="button"
                className="btn-ghost rates-editor-add"
                onClick={() => patchZone(zoneIndex, { rates: [...(zone.rates || []), blankRate()] })}
              >
                Add rate
              </button>
            </div>
          </section>
        ))
      )}

      <div className="settings-save-bar">
        <p className="muted">A country can belong to only one zone. Flat Settings tariffs stay as the fallback when no zones exist.</p>
        <button type="button" className="btn-primary" disabled={saving} onClick={save}>
          {saving ? 'Saving…' : <ShortLabel full="Save zones" short="Save" />}
        </button>
      </div>
    </div>
  )
}
