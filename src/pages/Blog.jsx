import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useT } from '../i18n/LocaleContext'
import ContentPage from '../components/ContentPage'

export default function Blog() {
  const t = useT()
  const blog = t('blog')

  useDocumentMeta({
    title: typeof blog.indexTitle === 'string' ? blog.indexTitle : 'Blog',
    description: typeof blog.indexLede === 'string' ? blog.indexLede : undefined,
    bodyClass: 'page-content',
  })

  return (
    <ContentPage
      eyebrow={blog.homeEyebrow}
      title={blog.indexTitle}
      lead={blog.indexLede}
    >
      <p className="lead">{blog.empty}</p>
    </ContentPage>
  )
}