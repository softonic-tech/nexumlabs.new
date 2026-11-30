import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

/**
 * Premium gold-glass dropdown used across the site.
 * - mode "menu": list of links (Shop nav) — stays open while interacting; closes on outside click / Escape / route change
 * - mode "select": selectable options (sort) — closes after a choice or outside click
 */
export default function PremiumDropdown({
  label,
  items = [],
  value,
  onChange,
  className = '',
  align = 'center',
  triggerClassName = '',
  menuClassName = '',
  openOnHover = false,
  ariaLabel,
  closeOnSelect = true,
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const leaveTimer = useRef(null)
  const listId = useId()
  const location = useLocation()
  const isSelect = typeof onChange === 'function'
  const selected = isSelect ? items.find((item) => item.value === value) : null
  const triggerText = selected?.label || label

  useEffect(() => {
    setOpen(false)
  }, [location.pathname, location.hash])

  useEffect(() => {
    if (!open) return undefined
    const onPointer = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => () => {
    if (leaveTimer.current) clearTimeout(leaveTimer.current)
  }, [])

  const clearLeaveTimer = () => {
    if (leaveTimer.current) {
      clearTimeout(leaveTimer.current)
      leaveTimer.current = null
    }
  }

  const hoverProps = openOnHover
    ? {
        onMouseEnter: () => {
          clearLeaveTimer()
          setOpen(true)
        },
        onMouseLeave: () => {
          clearLeaveTimer()
          // Delay so the pointer can move into the panel without an instant close
          leaveTimer.current = setTimeout(() => setOpen(false), 280)
        },
      }
    : {}

  return (
    <div
      ref={rootRef}
      className={`premium-dd${open ? ' is-open' : ''}${className ? ` ${className}` : ''}`}
      {...hoverProps}
    >
      <button
        type="button"
        className={`premium-dd-trigger${triggerClassName ? ` ${triggerClassName}` : ''}`}
        aria-haspopup={isSelect ? 'listbox' : 'menu'}
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel || label}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          clearLeaveTimer()
          setOpen((v) => !v)
        }}
      >
        <span>{triggerText}</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m7 10 5 5 5-5" />
        </svg>
      </button>

      <div
        id={listId}
        className={`premium-dd-panel align-${align}${menuClassName ? ` ${menuClassName}` : ''}`}
        role={isSelect ? 'listbox' : 'menu'}
        onMouseEnter={clearLeaveTimer}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {items.map((item) => {
          if (isSelect) {
            const active = item.value === value
            return (
              <button
                key={String(item.value)}
                type="button"
                role="option"
                aria-selected={active}
                className={`premium-dd-item${active ? ' is-active' : ''}${item.className ? ` ${item.className}` : ''}`}
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  onChange(item.value)
                  if (closeOnSelect) setOpen(false)
                }}
              >
                {item.label}
              </button>
            )
          }

          return (
            <Link
              key={item.to + item.label}
              role="menuitem"
              className={`premium-dd-item${item.className ? ` ${item.className}` : ''}`}
              to={item.to}
              onClick={(e) => {
                // Keep menu open while the click registers; route change closes it
                e.stopPropagation()
              }}
            >
              {item.label}
            </Link>
          )
        })}
      </div>
    </div>
  )
}
