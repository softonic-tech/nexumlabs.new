import { CataloguePage } from './Shop'
import { useT } from '../i18n/LocaleContext'

export default function Home() {
  const t = useT()
  return (
    <CataloguePage
      meta={{
        title: t('meta.title'),
        description: t('meta.description'),
        bodyClass: 'page-shop',
      }}
      catalogMode="simple"
      enhanced
    />
  )
}
