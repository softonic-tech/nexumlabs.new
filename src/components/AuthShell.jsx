export default function AuthShell({ eyebrow, title, lead, children, footer }) {
  return (
    <main id="content" className="auth-shell section-wrap">
      <div className="auth-shell__panel">
        <header className="auth-shell__head">
          {eyebrow ? <p className="auth-shell__eyebrow">{eyebrow}</p> : null}
          <h1 className="auth-shell__title">{title}</h1>
          {lead ? <p className="auth-shell__lead">{lead}</p> : null}
        </header>
        <div className="auth-shell__stack">{children}</div>
        {footer ? <footer className="auth-shell__foot">{footer}</footer> : null}
      </div>
    </main>
  )
}
