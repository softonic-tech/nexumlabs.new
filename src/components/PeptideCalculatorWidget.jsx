import { useMemo, useState } from 'react'
import { Calculator } from 'lucide-react'
import { useT } from '../i18n/LocaleContext'
import { tDefault } from '../i18n/translate'
import {
  concentrationMgPerMl,
  dosesPerVial,
  roundDisplay,
  syringeUnits,
  volumeMlForDose,
} from '../lib/peptide-calculator'

const QUICK_PRESETS = [
  { vialMg: 5, waterMl: 1, doseMcg: 250, label: '5mg + 1mL @ 250mcg' },
  { vialMg: 10, waterMl: 2, doseMcg: 500, label: '10mg + 2mL @ 500mcg' },
  { vialMg: 2, waterMl: 1, doseMcg: 100, label: '2mg + 1mL @ 100mcg' },
]

export default function PeptideCalculatorWidget({ idPrefix = 'calc', showHeader = true }) {
  const t = useT()
  const c = t('calculator')
  const ts = (key, fallback) => tDefault(t, `calculator.${key}`, fallback)

  const [vialMg, setVialMg] = useState('5')
  const [waterMl, setWaterMl] = useState('1')
  const [doseMg, setDoseMg] = useState('0.25')

  const doseMcg = useMemo(() => {
    const mg = Number(doseMg)
    if (!Number.isFinite(mg) || mg <= 0) return null
    return mg * 1000
  }, [doseMg])

  const mgPerMl = useMemo(() => concentrationMgPerMl(vialMg, waterMl), [vialMg, waterMl])
  const volumeMl = useMemo(() => volumeMlForDose(doseMcg, mgPerMl), [doseMcg, mgPerMl])
  const units = useMemo(() => syringeUnits(volumeMl), [volumeMl])
  const doses = useMemo(() => dosesPerVial(vialMg, doseMcg), [vialMg, doseMcg])

  const activePreset = useMemo(() => {
    return QUICK_PRESETS.find(
      (p) =>
        String(p.vialMg) === vialMg &&
        String(p.waterMl) === waterMl &&
        doseMcg != null &&
        p.doseMcg === doseMcg,
    )
  }, [vialMg, waterMl, doseMcg])

  const applyPreset = (preset) => {
    setVialMg(String(preset.vialMg))
    setWaterMl(String(preset.waterMl))
    setDoseMg(String(preset.doseMcg / 1000))
  }

  const dosesLabel =
    doses != null && Number.isFinite(doses)
      ? `${Math.round(doses)} ${ts('dosesUnit', 'doses')}`
      : '—'

  return (
    <div className="peptide-calc peptide-calc--nexum">
      <div className="peptide-calc__accent visible" aria-hidden="true" />

      {showHeader ? (
        <header className="peptide-calc__head">
          <span className="peptide-calc__head-icon" aria-hidden="true">
            <Calculator size={18} strokeWidth={2.2} />
          </span>
          <div className="peptide-calc__head-text">
            <h2 className="peptide-calc__head-title">{ts('cardTitle', 'Reconstitution calculator')}</h2>
            <p className="peptide-calc__head-sub">{ts('cardSubtitle', 'Calculate your dosing easily')}</p>
          </div>
        </header>
      ) : null}

      <form className="peptide-calc__inputs" onSubmit={(e) => e.preventDefault()}>
        <CalcField
          id={`${idPrefix}-vial`}
          label={ts('peptideAmount', 'Peptide amount')}
          unit="mg"
          value={vialMg}
          onChange={setVialMg}
        />
        <CalcField
          id={`${idPrefix}-water`}
          label={ts('bacWater', 'BAC water')}
          unit="mL"
          value={waterMl}
          onChange={setWaterMl}
        />
        <CalcField
          id={`${idPrefix}-dose`}
          label={ts('desiredDose', 'Desired dose')}
          unit="mg"
          value={doseMg}
          onChange={setDoseMg}
        />
      </form>

      <div className="peptide-calc__tiles" aria-live="polite">
        <ResultTile
          label={ts('concMg', 'Concentration')}
          value={mgPerMl != null ? `${roundDisplay(mgPerMl, 2)} mg/mL` : '—'}
        />
        <ResultTile
          label={ts('drawVolume', 'Volume to draw')}
          value={volumeMl != null ? `${roundDisplay(volumeMl, 3)} mL` : '—'}
        />
        <ResultTile
          label={ts('onSyringe', 'On syringe')}
          value={units != null ? `${roundDisplay(units, 1)} ${ts('unitsLabel', 'units')}` : '—'}
        />
        <ResultTile label={ts('totalDoses', 'Total doses')} value={dosesLabel} />
      </div>

      <div className="peptide-calc__quick">
        <span className="peptide-calc__quick-label">{ts('quickPresets', 'Quick presets')}:</span>
        <div className="peptide-calc__quick-btns" role="group" aria-label={ts('quickPresets', 'Quick presets')}>
          {QUICK_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className={`peptide-calc__quick-btn${activePreset === preset ? ' is-on' : ''}`}
              onClick={() => applyPreset(preset)}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <p className="peptide-calc__note">{c.disclaimer ?? ts('disclaimer', 'For laboratory planning only.')}</p>
    </div>
  )
}

function CalcField({ id, label, unit, value, onChange }) {
  return (
    <label className="peptide-calc__field" htmlFor={id}>
      <span className="peptide-calc__label">{label}</span>
      <span className="peptide-calc__input-wrap">
        <input
          id={id}
          className="peptide-calc__input"
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <span className="peptide-calc__unit">{unit}</span>
      </span>
    </label>
  )
}

function ResultTile({ label, value }) {
  return (
    <div className="peptide-calc__tile">
      <span className="peptide-calc__tile-label">{label}</span>
      <span className="peptide-calc__tile-value">{value}</span>
    </div>
  )
}
