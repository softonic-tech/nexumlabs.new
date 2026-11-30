import { useT } from '../i18n/LocaleContext'

function SpecTile({ label, value }) {
  if (!value) return null
  return (
    <div className="pdp-spec-tile">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

export default function ProductDetailSpecs({ meta, categoryLabel }) {
  const t = useT()
  if (!meta && !categoryLabel) return null

  const rows = [
    categoryLabel ? { label: t('shop.specCategory'), value: categoryLabel } : null,
    meta?.form ? { label: t('shop.specForm'), value: meta.form } : null,
    meta?.purity ? { label: t('shop.specPurity'), value: meta.purity } : null,
    meta?.reconstitution ? { label: t('shop.specReconstitution'), value: meta.reconstitution } : null,
    meta?.storageLyophilised
      ? { label: t('shop.specStorageLyophilised'), value: meta.storageLyophilised }
      : null,
    meta?.storageReconstituted
      ? { label: t('shop.specStorageReconstituted'), value: meta.storageReconstituted }
      : null,
  ].filter(Boolean)

  const focus = meta?.researchFocus?.length ? meta.researchFocus : meta?.perks?.length ? meta.perks : []

  if (!rows.length && !focus.length) return null

  return (
    <section className="pdp-specs" aria-labelledby="product-specs-title">
      <h2 id="product-specs-title" className="pdp-kicker">
        {t('shop.specHeading')}
      </h2>
      {rows.length > 0 && (
        <dl className="pdp-spec-tiles">
          {rows.map((row) => (
            <SpecTile key={row.label} label={row.label} value={row.value} />
          ))}
        </dl>
      )}
      {focus.length > 0 && (
        <ul className="pdp-focus">
          {focus.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </section>
  )
}