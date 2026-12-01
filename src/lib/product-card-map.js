/** Map nexum catalogue `group` rows into the peplab-style card product shape. */

/** Pull dose from product image filename (e.g. `rt-10mg.png`, `bac-water-10ml`). */
export function extractDosageFromImageUrl(imageUrl) {
  const raw = String(imageUrl || '').trim()
  if (!raw) return null

  let filename = raw
  try {
    filename = (raw.includes('://') ? new URL(raw).pathname : raw).split('/').pop() || raw
  } catch {
    filename = raw.split('/').pop() || raw
  }
  filename = decodeURIComponent(filename).split('?')[0].split('#')[0]
  const m = filename.match(/(\d+(?:\.\d+)?)\s*[-_.]?\s*(mg|mcg|iu|ml)\b/i)
  if (!m) return null

  const unit = m[2].toLowerCase()
  const mg = parseFloat(m[1])
  if (!Number.isFinite(mg)) return null

  return {
    mg,
    unit,
    sizeLabel: `${m[1]} ${unit}`,
    hasNumericDose: true,
  }
}

function parseDosageMg(size) {
  const raw = String(size || '').trim()
  const m = raw.match(/([\d.]+)\s*(mg|mcg|iu|ml)\b/i)
  if (m) {
    const unit = m[2].toLowerCase()
    return {
      mg: parseFloat(m[1]),
      unit,
      sizeLabel: raw,
      hasNumericDose: true,
    }
  }
  return {
    mg: null,
    unit: null,
    sizeLabel: raw || '—',
    hasNumericDose: false,
  }
}

function dosageToNum(d) {
  if (!d?.hasNumericDose) return Number.POSITIVE_INFINITY
  const n = typeof d?.mg === 'number' ? d.mg : parseFloat(String(d?.mg))
  return Number.isFinite(n) ? n : Number.POSITIVE_INFINITY
}

export function sortDosagesForCard(dosages) {
  return [...dosages].sort((a, b) => {
    const an = dosageToNum(a)
    const bn = dosageToNum(b)
    if (Number.isFinite(an) && Number.isFinite(bn) && an !== bn) return an - bn
    if (Number.isFinite(an) && !Number.isFinite(bn)) return -1
    if (!Number.isFinite(an) && Number.isFinite(bn)) return 1
    return String(a.sizeLabel).localeCompare(String(b.sizeLabel), undefined, { numeric: true })
  })
}

export function variantDisplayLabel(dosage) {
  if (!dosage) return ''
  return String(dosage.sizeLabel || '').trim() || formatDosageLabel(dosage.mg, dosage.unit)
}

export function getDefaultStorefrontDosage(dosages) {
  if (!dosages?.length) return null
  const isMgUnit = (d) => d.hasNumericDose && (d.unit ?? 'mg') === 'mg'
  const fiveMg = dosages.find((d) => d.inStock && isMgUnit(d) && dosageToNum(d) === 5)
  if (fiveMg) return fiveMg
  const inStockSorted = dosages.filter((d) => d.inStock).sort((a, b) => dosageToNum(a) - dosageToNum(b))
  if (inStockSorted.length > 0) return inStockSorted[0]
  return [...dosages].sort((a, b) => dosageToNum(a) - dosageToNum(b))[0] ?? null
}

export function formatDosageLabel(mg, unit) {
  if (mg == null || mg === '') return ''
  if (typeof mg === 'string' && !unit) return mg
  if (typeof mg === 'number' && Number.isFinite(mg) && unit) return `${mg} ${unit}`
  if (typeof mg === 'number' && Number.isFinite(mg)) return `${mg} mg`
  return String(mg)
}

export function mapGroupToCardProduct(group) {
  const first = group.variants?.[0]
  const variantList = group.variants || []
  const singleVariant = variantList.length === 1

  const dosages = variantList.map((v) => {
    const imageUrl = v.image || group.image || ''
    const parsed = parseDosageMg(v.size)
    const fromImage = singleVariant ? extractDosageFromImageUrl(imageUrl) : null
    const dose = fromImage || parsed
    const stock = v.stock ?? 100
    return {
      variantId: v.id,
      sizeLabel: dose.sizeLabel,
      mg: dose.mg,
      unit: dose.unit,
      hasNumericDose: dose.hasNumericDose,
      inStock: Number(stock) > 0,
      originalPrice: Number(v.price) || 0,
      imageUrl,
    }
  })

  const bundleEligible = group.variants?.some((v) => v.bundleEligible !== false) && !group.variants?.every((v) => v.kind === 'PACK')

  return {
    id: group.slug || group.dbId || first?.slug,
    slug: group.slug || group.dbId,
    name: group.compound || first?.compound || first?.name,
    image: group.image || first?.image || '',
    categoryName: first?.categoryLabel || first?.category || '',
    category: group.bestseller || first?.bestseller ? 'best-seller' : undefined,
    dosages,
    singleVariant,
    bundlePricing: bundleEligible ? [{ q: 2 }, { q: 3 }] : [],
    excludeVolumeBundle: !bundleEligible,
  }
}

export function getStorefrontBundleUnitPrice(originalPrice, enabled, linePct, bundlePct) {
  const base = enabled ? originalPrice * (1 - linePct / 100) : originalPrice
  return Math.round(base * (1 - bundlePct / 100) * 100) / 100
}

export function getStorefrontBundleTotal(originalPrice, qty, enabled, linePct, bundlePct) {
  const unit = getStorefrontBundleUnitPrice(originalPrice, enabled, linePct, bundlePct)
  return Math.round(unit * qty * 100) / 100
}