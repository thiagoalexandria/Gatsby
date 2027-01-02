import React, { useEffect, useState } from "react"

const TableOfContents = ({ items }) => {
  const [active, setActive] = useState(null)

  useEffect(() => {
    const headings = items
      .map(({ id }) => document.getElementById(id))
      .filter(Boolean)
    if (!headings.length) return undefined

    const update = () => {
      const passed = headings.filter(
        (heading) => heading.getBoundingClientRect().top < 140
      )
      setActive(passed.length ? passed[passed.length - 1].id : headings[0].id)
    }

    update()
    window.addEventListener("scroll", update, { passive: true })
    return () => window.removeEventListener("scroll", update)
  }, [items])

  const list = (
    <ul>
      {items.map(({ id, value }) => (
        <li key={id}>
          <a
            href={`#${id}`}
            aria-current={id === active ? "location" : undefined}
          >
            {value}
          </a>
        </li>
      ))}
    </ul>
  )

  return (
    <>
      <nav aria-label="Neste artigo" className="toc toc--side">
        <p>Neste artigo</p>
        {list}
      </nav>
      <details className="toc toc--inline">
        <summary>Neste artigo</summary>
        {list}
      </details>
    </>
  )
}

export default TableOfContents
