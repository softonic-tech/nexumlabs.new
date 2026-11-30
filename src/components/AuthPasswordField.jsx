import { useState } from 'react'

export default function AuthPasswordField({
  label,
  labelExtra,
  value,
  onChange,
  autoComplete = 'current-password',
  required = true,
  minLength,
  hint,
  id,
}) {
  const [visible, setVisible] = useState(false)
  const inputId = id || `auth-pass-${autoComplete}`

  return (
    <div className="auth-field">
      {(label || labelExtra) && (
        <div className="auth-field__label-row">
          {label ? (
            <label className="auth-field__label" htmlFor={inputId}>
              {label}
            </label>
          ) : (
            <span />
          )}
          {labelExtra}
        </div>
      )}
      <span className="auth-field__control">
        <input
          id={inputId}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          required={required}
          minLength={minLength}
          value={value}
          onChange={onChange}
        />
        <button
          type="button"
          className="auth-field__toggle"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </span>
      {hint ? <span className="auth-field__hint">{hint}</span> : null}
    </div>
  )
}
