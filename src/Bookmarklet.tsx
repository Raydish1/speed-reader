import { useEffect, useRef } from 'react'
import { bookmarkletHref } from './pageImport'

export function Bookmarklet() {
  const link = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    link.current?.setAttribute('href', bookmarkletHref(new URL(import.meta.env.BASE_URL, window.location.origin).href.replace(/\/$/, '')))
  }, [])

  return (
    <section className="bookmarklet">
      <a ref={link} className="btn bookmarklet-btn" onClick={(e) => e.preventDefault()} title="Drag me to your bookmarks bar">
        Speed read this
      </a>
      <p className="muted small">
        Drag this button to your bookmarks bar. On any article, click the bookmark and it opens here with just the
        article, no ads or menus.
      </p>
    </section>
  )
}
