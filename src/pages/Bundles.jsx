import { CataloguePage } from './Shop'
import { useT } from '../i18n/LocaleContext'

export default function Bundles() {
  const t = useT()
  return (
    <CataloguePage
      meta={{
        title: `${t('common.nav.bundles')} — ${t('common.brand')}`,
        description: t('footer.buildStack'),
        bodyClass: 'page-shop page-shop-listing page-bundles',
      }}
      catalogMode="pack"
      listingHero
      heroVariant="bundles"
      eyebrow={t('common.nav.bundles')}
      title={t('common.nav.bundles')}
      lead={t('bundles.lead')}
    />
  )
}