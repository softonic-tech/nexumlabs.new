/** Laboratory reconstitution math (planning aid — not medical advice). */

export function concentrationMgPerMl(vialMg, diluentMl) {
  const peptide = Number(vialMg)
  const volume = Number(diluentMl)
  if (!Number.isFinite(peptide) || !Number.isFinite(volume) || peptide <= 0 || volume <= 0) {
    return null
  }
  return peptide / volume
}

export function concentrationMcgPerMl(mgPerMl) {
  const c = Number(mgPerMl)
  if (!Number.isFinite(c) || c <= 0) return null
  return c * 1000
}

/** Volume (mL) to deliver a dose in µg at given mg/mL concentration. */
export function volumeMlForDose(doseMcg, mgPerMl) {
  const dose = Number(doseMcg)
  const conc = Number(mgPerMl)
  if (!Number.isFinite(dose) || !Number.isFinite(conc) || dose <= 0 || conc <= 0) {
    return null
  }
  return dose / (conc * 1000)
}

/** U-100 insulin syringe marks (100 units = 1 mL). */
export function syringeUnits(volumeMl, unitsPerMl = 100) {
  const v = Number(volumeMl)
  if (!Number.isFinite(v) || v < 0) return null
  return v * unitsPerMl
}

export function dosesPerVial(vialMg, doseMcg) {
  const peptide = Number(vialMg)
  const dose = Number(doseMcg)
  if (!Number.isFinite(peptide) || !Number.isFinite(dose) || peptide <= 0 || dose <= 0) {
    return null
  }
  return (peptide * 1000) / dose
}

export function roundDisplay(value, digits = 3) {
  if (value == null || !Number.isFinite(value)) return '—'
  const factor = 10 ** digits
  return (Math.round(value * factor) / factor).toString()
}