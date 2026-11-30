import PageIntroHero from './PageIntroHero'
import { useT } from '../i18n/LocaleContext'

export default function ShopListingHero({
  title,
  eyebrow,
  lead,
  compoundCount,
  variant = 'listing',
}) {
  const t = useT()
  const meta =
    compoundCount > 0
      ? variant === 'bundles'
        ? t('bundles.catalogMeta', { count: compoundCount })
        : t('shop.catalogMeta', { count: compoundCount })
      : ''

  return (
    <PageIntroHero
      variant={variant}
      titleId="shop-title"
      title={title}
      eyebrow={eyebrow}
      lead={lead}
      meta={meta || undefined}
    />
  )
}