import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

const FeedbackContext = createContext(null)

let toastSeq = 0

export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const [confirmState, setConfirmState] = useState(null)
  const confirmResolver = useRef(null)

  const dismissToast = useCallback((id) => {
    setToasts((list) => list.filter((item) => item.id !== id))
  }, [])

  const toast = useCallback(
    ({ type = 'info', title, message, duration = 4200 } = {}) => {
      const id = ++toastSeq
      const item = {
        id,
        type,
        title: title || '',
        message: message || '',
      }
      setToasts((list) => [...list.slice(-3), item])
      if (duration > 0) {
        window.setTimeout(() => dismissToast(id), duration)
      }
      return id
    },
    [dismissToast],
  )

  const confirm = useCallback((options = {}) => {
    return new Promise((resolve) => {
      if (confirmResolver.current) {
        confirmResolver.current(false)
      }
      confirmResolver.current = resolve
      setConfirmState({
        title: options.title || 'Are you sure?',
        message: options.message || '',
        confirmLabel: options.confirmLabel || 'Confirm',
        cancelLabel: options.cancelLabel || 'Cancel',
        danger: Boolean(options.danger),
      })
    })
  }, [])

  const closeConfirm = useCallback((result) => {
    const resolve = confirmResolver.current
    confirmResolver.current = null
    setConfirmState(null)
    if (resolve) resolve(Boolean(result))
  }, [])

  useEffect(() => {
    if (!confirmState) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') closeConfirm(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [confirmState, closeConfirm])

  const value = useMemo(
    () => ({
      toast,
      confirm,
      toasts,
      dismissToast,
      confirmState,
      closeConfirm,
    }),
    [toast, confirm, toasts, dismissToast, confirmState, closeConfirm],
  )

  return <FeedbackContext.Provider value={value}>{children}</FeedbackContext.Provider>
}

export function useFeedback() {
  const ctx = useContext(FeedbackContext)
  if (!ctx) throw new Error('useFeedback must be used within FeedbackProvider')
  return ctx
}
