import RichContent from './RichContent'

function SectionBody({ section }) {
  if (Array.isArray(section.content)) {
    return <RichContent blocks={section.content} />
  }
  if (section.text) {
    return <p>{section.text}</p>
  }
  if (Array.isArray(section.paragraphs)) {
    return section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)
  }
  return null
}

export default function LegalDocument({ document }) {
  if (!document) return null

  return (
    <div className="content-body legal-document">
      {document.contents?.length > 0 && (
        <nav className="legal-contents" aria-label={document.contentsHeading ?? 'Contents'}>
          <p className="content-eyebrow">{document.contentsHeading ?? 'Contents'}</p>
          <ol>
            {document.contents.map((item) => (
              <li key={item.href}>
                <a href={item.href}>{item.label}</a>
              </li>
            ))}
          </ol>
        </nav>
      )}
      {document.sections?.map((section) => (
        <section key={section.id ?? section.heading} id={section.id} className="legal-section">
          <h2>{section.heading}</h2>
          <SectionBody section={section} />
        </section>
      ))}
    </div>
  )
}