import React, { useState } from "react"
import { DiscussionEmbed } from "disqus-react"

// O Disqus é pesado e insere anúncios em volta dos comentários, então só
// carrega quando o leitor pede.
const Comments = ({ slug, title }) => {
  const [open, setOpen] = useState(false)

  // Sem encodeURI: é o identificador dos comentários que já existem.
  const url = `https://thiagoalexandria.com.br${slug}`

  return (
    <section className="comments">
      <h2>Comentários</h2>
      {open ? (
        <DiscussionEmbed
          shortname="thiagoalexandria"
          config={{ url, identifier: url, title, language: "pt_BR" }}
        />
      ) : (
        <>
          <p>
            Os comentários ficam no Disqus, um serviço externo que pode exibir
            anúncios.
          </p>
          <button
            type="button"
            className="button-outline"
            onClick={() => setOpen(true)}
          >
            Ver e escrever comentários
          </button>
        </>
      )}
    </section>
  )
}

export default Comments
