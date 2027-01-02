import React from "react"

import Footer from "./Footer"
import Header from "./Header"

const Layout = ({ children }) => (
  <>
    <a href="#conteudo" className="skip-link">
      Pular para o conteúdo
    </a>
    <Header />
    <main id="conteudo" className="container">
      {children}
    </main>
    <Footer />
  </>
)

export default Layout
