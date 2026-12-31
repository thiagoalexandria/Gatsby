import React from "react"
import { Link } from "gatsby"

import { social } from "../data/social"

const Footer = () => (
  <footer className="footer container">
    <p>Thiago Alexandria, João Pessoa</p>
    <nav aria-label="Rodapé">
      {social.map(({ label, url }) => (
        <a key={url} href={url}>
          {label}
        </a>
      ))}
      <a href="/rss.xml">RSS</a>
      <Link to="/donate/">Apoiar o blog com Pix</Link>
    </nav>
  </footer>
)

export default Footer
