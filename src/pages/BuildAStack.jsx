import { Link } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useLocale, useT } from '../i18n/LocaleContext'
import ContentPage from '../components/ContentPage'

export default function BuildAStack() {
  const t = useT()
  const { messages } = useLocale()
  const stackBody =
    messages.landing?.categories?.find((category) => category.key === 'stacks')?.body ?? t('shop.lead')

  useDocumentMeta({
    title: `${t('common.nav.buildStack')} — ${t('common.brand')}`,
    description: t('footer.buildStack'),
    bodyClass: 'page-content',
  })

  return (
    <ContentPage
      eyebrow={t('common.nav.bundles') ?? t('common.shopCategories.stacks')}
      title={t('common.nav.buildStack')}
      lead={stackBody}
    >
      <p>
        <Link className="button" to="/bundles">
          {t('common.nav.bundles')}
        </Link>
        {' '}
        <Link className="button" to="/">
          {t('shop.allProducts')}
        </Link>
      </p>
    </ContentPage>
  )
}