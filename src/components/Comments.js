import React, { useEffect, useRef, useState } from "react"
import { DiscussionEmbed } from "disqus-react"

// O Disqus é pesado: só carrega quando o leitor chega perto do fim do post.
const Comments = ({ slug, title }) => {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: "600px" }
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])

  // Sem encodeURI: é o identificador dos comentários que já existem.
  const url = `https://thiagoalexandria.com.br${slug}`

  return (
    <section ref={ref} className="comments">
      <h2>Comentários</h2>
      {visible && (
        <DiscussionEmbed
          shortname="thiagoalexandria"
          config={{ url, identifier: url, title, language: "pt_BR" }}
        />
      )}
    </section>
  )
}

export default Comments
