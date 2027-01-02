import React, { useEffect, useRef } from "react"

// O HTML vem pronto do Markdown, então o botão é colocado depois de montar.
const addCopyButtons = (root) => {
  const timers = []

  root.querySelectorAll(".gatsby-highlight").forEach((block) => {
    const code = block.querySelector("code")
    if (!code || block.querySelector(".copy")) return

    const button = document.createElement("button")
    button.type = "button"
    button.className = "copy"
    button.textContent = "Copiar"
    button.setAttribute("aria-live", "polite")
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(code.textContent)
        button.textContent = "Copiado"
      } catch (err) {
        button.textContent = "Não foi possível copiar"
      }
      timers.push(setTimeout(() => (button.textContent = "Copiar"), 2000))
    })
    block.appendChild(button)
  })

  // Tabelas largas rolam na horizontal em vez de estourar a página
  root.querySelectorAll("table").forEach((table) => {
    if (table.parentElement.classList.contains("table-scroll")) return
    const wrapper = document.createElement("div")
    wrapper.className = "table-scroll"
    wrapper.tabIndex = 0
    table.replaceWith(wrapper)
    wrapper.appendChild(table)
  })

  return () => timers.forEach(clearTimeout)
}

const PostBody = ({ html }) => {
  const ref = useRef(null)

  useEffect(() => addCopyButtons(ref.current), [html])

  return (
    <div
      ref={ref}
      className="prose"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}

export default React.memo(PostBody)
