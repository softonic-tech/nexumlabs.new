import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useT } from '../i18n/LocaleContext'
import ContentPage from '../components/ContentPage'
import LegalDocument from '../components/LegalDocument'

export default function Shipping() {
  const t = useT()
  const doc = t('legal.shipping')

  useDocumentMeta({
    title: doc.title,
    description: doc.description,
    bodyClass: 'page-content',
  })

  return (
    <ContentPage title={doc.title} lead={doc.description}>
      <LegalDocument document={doc} />
    </ContentPage>
  )
}