import React from "react"

import Layout from "../components/Layout"
import Seo from "../components/Seo"

const DonatePage = () => (
  <Layout>
    <div className="page prose">
      <h1>Apoiar o blog</h1>
      <p>
        O blog surgiu da necessidade de compartilhar conhecimento sobre Linux,
        DevOps, infraestrutura e automação com quem prefere ler em português.
      </p>
      <p>
        Se o material ajuda no seu desenvolvimento, contribua com qualquer valor
        e ajude a manter o blog no ar.
      </p>
      <h2>Pix</h2>
      <p>Abra o app do seu banco e leia o QR code:</p>
      <img
        src="/assets/img/pix.jpeg"
        alt="QR code do Pix para apoiar o blog"
        width="280"
        height="272"
      />
    </div>
  </Layout>
)

export const Head = ({ location }) => (
  <Seo
    title="Apoiar o blog"
    description="Saiba como colaborar com o blog."
    pathname={location.pathname}
  />
)

export default DonatePage
