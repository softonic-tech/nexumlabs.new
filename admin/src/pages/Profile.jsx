import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Profile() {
  const { user, logout } = useAuth()

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="kicker">Account</p>
          <h1>Profile</h1>
          <p className="page-sub muted">Signed-in admin identity</p>
        </div>
      </header>

      <section className="panel profile-card">
        <div className="profile-avatar" aria-hidden="true">
          {(user?.email || 'A').charAt(0).toUpperCase()}
        </div>
        <div className="profile-meta">
          <span className="muted">Email</span>
          <strong>{user?.email || '—'}</strong>
          <span className="muted" style={{ marginTop: 12, display: 'block' }}>
            Role
          </span>
          <strong>Administrator</strong>
        </div>
        <div className="profile-actions">
          <Link className="btn-ghost" to="/settings">
            Settings
          </Link>
          <button type="button" className="btn-danger" onClick={logout}>
            Sign out
          </button>
        </div>
      </section>
    </div>
  )
}
