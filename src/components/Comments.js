import React, { useEffect, useState } from "react"
import Giscus from "@giscus/react"

import { giscus } from "../data/giscus"

const currentTheme = () =>
  document.body.className === "light" ? "light" : "dark"

const Comments = ({ slug }) => {
  const [theme, setTheme] = useState(null)

  // O tema só é conhecido no navegador e pode mudar com a página aberta.
  useEffect(() => {
    const update = () => setTheme(currentTheme())
    const observer = new MutationObserver(update)

    update()
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["class"],
    })

    return () => observer.disconnect()
  }, [])

  if (!giscus.categoryId) return null

  return (
    <section className="comments">
      <h2>Comentários</h2>
      <p>Para comentar, entre com a sua conta do GitHub.</p>
      {theme && (
        <Giscus
          {...giscus}
          mapping="specific"
          term={slug}
          strict="1"
          reactionsEnabled="1"
          emitMetadata="0"
          inputPosition="top"
          theme={theme}
          lang="pt"
          loading="lazy"
        />
      )}
    </section>
  )
}

export default Comments
