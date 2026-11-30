import { useFeedback } from '../context/FeedbackContext'

export default function FeedbackUI() {
  const { toasts, dismissToast, confirmState, closeConfirm } = useFeedback()

  return (
    <>
      <div className="app-toast-stack" aria-live="polite" aria-relevant="additions">
        {toasts.map((item) => (
          <div
            key={item.id}
            className={`app-toast app-toast--${item.type}`}
            role={item.type === 'error' ? 'alert' : 'status'}
          >
            <span className="app-toast__dot" aria-hidden="true" />
            <div className="app-toast__copy">
              {item.title ? <strong>{item.title}</strong> : null}
              {item.message ? <p>{item.message}</p> : null}
            </div>
            <button
              type="button"
              className="app-toast__close"
              aria-label="Dismiss"
              onClick={() => dismissToast(item.id)}
            >
              ×
            </button>
          </div>
        ))}
      </div>

      {confirmState && (
        <div className="app-confirm" role="presentation">
          <button
            type="button"
            className="app-confirm__backdrop"
            aria-label="Close dialog"
            onClick={() => closeConfirm(false)}
          />
          <div
            className="app-confirm__panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="app-confirm-title"
            aria-describedby={confirmState.message ? 'app-confirm-message' : undefined}
          >
            <h2 id="app-confirm-title">{confirmState.title}</h2>
            {confirmState.message ? (
              <p id="app-confirm-message">{confirmState.message}</p>
            ) : null}
            <div className="app-confirm__actions">
              <button
                type="button"
                className="app-confirm__cancel"
                onClick={() => closeConfirm(false)}
              >
                {confirmState.cancelLabel}
              </button>
              <button
                type="button"
                className={`app-confirm__ok${confirmState.danger ? ' is-danger' : ''}`}
                onClick={() => closeConfirm(true)}
                autoFocus
              >
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
