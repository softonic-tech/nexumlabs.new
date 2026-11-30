import { useEffect } from 'react'

export function useDocumentMeta({ title, description, bodyClass }) {
  useEffect(() => {
    if (title) document.title = title
    if (description) {
      let meta = document.querySelector('meta[name="description"]')
      if (!meta) {
        meta = document.createElement('meta')
        meta.setAttribute('name', 'description')
        document.head.appendChild(meta)
      }
      meta.setAttribute('content', description)
    }
    const prev = document.body.className
    if (bodyClass) document.body.className = bodyClass
    return () => {
      document.body.className = prev
    }
  }, [title, description, bodyClass])
}
