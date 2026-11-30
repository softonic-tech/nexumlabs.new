import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useT } from '../i18n/LocaleContext'
import ContentPage from '../components/ContentPage'
import LegalDocument from '../components/LegalDocument'

export default function Privacy() {
  const t = useT()
  const doc = t('legal.privacy')

  useDocumentMeta({
    title: doc.title,
    description: doc.description,
    bodyClass: 'page-content',
  })

  return (
    <ContentPage title={doc.title} lead={doc.description}>
      {doc.updatedAt && <p className="micro-note">{doc.updatedAt}</p>}
      <LegalDocument document={doc} />
    </ContentPage>
  )
}