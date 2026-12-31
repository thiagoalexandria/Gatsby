import React, { useEffect, useState } from "react"

import Layout from "../components/Layout"
import Search from "../components/Search"
import Seo from "../components/Seo"

const algolia = {
  appId: process.env.GATSBY_ALGOLIA_APP_ID,
  searchKey: process.env.GATSBY_ALGOLIA_SEARCH_KEY,
  indexName: process.env.GATSBY_ALGOLIA_INDEX_NAME,
}
const configured = Object.values(algolia).every(Boolean)

const SearchPage = () => {
  // A busca só faz sentido no navegador, então não entra no HTML do build.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  return (
    <Layout>
      <div className="page page--wide search">
        <h1>Pesquisar</h1>
        {configured ? (
          mounted && <Search {...algolia} />
        ) : (
          <p>
            Busca desligada: faltam as variáveis GATSBY_ALGOLIA_* no ambiente.
          </p>
        )}
      </div>
    </Layout>
  )
}

export const Head = ({ location }) => (
  <Seo
    title="Pesquisar"
    description="Pesquise nos artigos do blog."
    pathname={location.pathname}
  />
)

export default SearchPage
