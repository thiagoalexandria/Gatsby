import React from "react"
import { Link } from "gatsby"

import Layout from "../components/Layout"
import Seo from "../components/Seo"

const NotFoundPage = () => (
  <Layout>
    <div className="page">
      <h1>Esta página não existe</h1>
      <p>O endereço pode ter mudado. Procure o artigo pelo assunto.</p>
      <p className="intro__links">
        <Link to="/search/" className="button">
          Pesquisar no blog
        </Link>
        <Link to="/">Voltar para o início</Link>
      </p>
    </div>
  </Layout>
)

export const Head = () => (
  <Seo title="Página não encontrada" pathname="/404/">
    <meta name="robots" content="noindex" />
  </Seo>
)

export default NotFoundPage
