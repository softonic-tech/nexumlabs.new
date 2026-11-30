export default function ContentPage({ eyebrow, title, lead, children }) {
  return (
    <>
      <a href="#content" className="skip">
        Skip to content
      </a>
      <main id="content" className="content-page section-wrap">
        {eyebrow && <p className="content-eyebrow">{eyebrow}</p>}
        {title && <h1 className="content-title">{title}</h1>}
        <div className="content-body">
          {lead && <p className="lead">{lead}</p>}
          {children}
        </div>
      </main>
    </>
  )
}