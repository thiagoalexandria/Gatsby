import React from "react"
import { Link } from "gatsby"

const pagePath = (basePath, page) =>
  page === 1 ? basePath : `${basePath}page/${page}/`

const Pagination = ({ basePath, currentPage, numPages }) => {
  if (numPages < 2) return null

  return (
    <nav aria-label="Páginas" className="pagination">
      {currentPage > 1 && (
        <Link
          to={pagePath(basePath, currentPage - 1)}
          rel="prev"
          className="button-outline"
        >
          Mais recentes
        </Link>
      )}
      {currentPage < numPages && (
        <Link
          to={pagePath(basePath, currentPage + 1)}
          rel="next"
          className="button-outline"
        >
          Mais antigos
        </Link>
      )}
      <span>
        Página {currentPage} de {numPages}
      </span>
    </nav>
  )
}

export default Pagination
