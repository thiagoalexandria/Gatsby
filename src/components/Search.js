import React, { useMemo } from "react"
import { liteClient } from "algoliasearch/lite"
import {
  InstantSearch,
  useHits,
  useInstantSearch,
  useSearchBox,
} from "react-instantsearch"

import PostItem from "./PostItem"

const Box = () => {
  const { query, refine } = useSearchBox()

  return (
    <form role="search" onSubmit={(event) => event.preventDefault()}>
      <label htmlFor="busca">O que você procura?</label>
      <input
        id="busca"
        type="search"
        autoComplete="off"
        placeholder="Ex.: Karpenter, Terraform, Nginx"
        value={query}
        onChange={(event) => refine(event.target.value)}
      />
    </form>
  )
}

const Results = () => {
  const { items, results } = useHits()
  const { status, error, indexUiState } = useInstantSearch({ catchError: true })

  if (error) {
    return (
      <p role="alert">
        A busca não respondeu. Tente de novo em alguns minutos ou navegue pelas
        categorias na página inicial.
      </p>
    )
  }
  if (status === "stalled" || !results || results.__isArtificial) {
    return <p role="status">Buscando...</p>
  }
  if (!items.length) {
    return (
      <p role="status">
        Nenhum artigo encontrado para "{indexUiState.query}". Tente uma palavra
        mais curta ou o nome da ferramenta.
      </p>
    )
  }

  return (
    <>
      <p role="status">
        {results.nbHits} {results.nbHits === 1 ? "artigo" : "artigos"}
      </p>
      {items.map((hit) => (
        <PostItem
          key={hit.objectID}
          slug={hit.fields.slug}
          category={hit.category}
          date={hit.date}
          timeToRead={hit.timeToRead}
          title={hit.title}
          description={hit.description}
        />
      ))}
    </>
  )
}

const Search = ({ appId, searchKey, indexName }) => {
  const client = useMemo(() => liteClient(appId, searchKey), [appId, searchKey])

  return (
    <InstantSearch
      searchClient={client}
      indexName={indexName}
      future={{ preserveSharedStateOnUnmount: true }}
    >
      <Box />
      <Results />
    </InstantSearch>
  )
}

export default Search
