import React, { useState } from "react"
import { Link } from "gatsby"

import { CloseIcon, MenuIcon, SearchIcon } from "./Icons"

const links = [
  { label: "Artigos", to: "/#artigos" },
  { label: "Séries", to: "/series/" },
  { label: "Sobre mim", to: "/about/" },
]

const toggleTheme = () =>
  window.__setTheme(document.body.className === "light" ? "dark" : "light")

const Header = () => {
  const [open, setOpen] = useState(false)

  return (
    <header className="header container">
      <Link to="/" className="header__name">
        Thiago Alexandria
      </Link>

      <div className="header__actions">
        <nav
          id="menu"
          aria-label="Principal"
          className={open ? "header__nav header__nav--open" : "header__nav"}
        >
          {links.map(({ label, to }) => (
            <Link
              key={to}
              to={to}
              activeClassName={to.includes("#") ? undefined : "is-active"}
              onClick={() => setOpen(false)}
            >
              {label}
            </Link>
          ))}
        </nav>

        <Link to="/search/" className="icon-button" aria-label="Pesquisar">
          <SearchIcon />
        </Link>

        <button
          type="button"
          className="button-small theme-toggle"
          onClick={toggleTheme}
        >
          <span className="when-dark">
            <span className="wide-only">Tema </span>claro
          </span>
          <span className="when-light">
            <span className="wide-only">Tema </span>escuro
          </span>
        </button>

        <button
          type="button"
          className="icon-button header__menu"
          aria-label={open ? "Fechar menu" : "Abrir menu"}
          aria-expanded={open}
          aria-controls="menu"
          onClick={() => setOpen(!open)}
        >
          {open ? <CloseIcon /> : <MenuIcon />}
        </button>
      </div>
    </header>
  )
}

export default Header
