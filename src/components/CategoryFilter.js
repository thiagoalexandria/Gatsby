import React from "react"
import { graphql, Link, useStaticQuery } from "gatsby"

import { categories } from "../data/categories"

const CategoryFilter = ({ current }) => {
  const { allMarkdownRemark } = useStaticQuery(graphql`
    {
      allMarkdownRemark {
        totalCount
        group(field: { frontmatter: { category: SELECT } }) {
          fieldValue
          totalCount
        }
      }
    }
  `)

  const counts = Object.fromEntries(
    allMarkdownRemark.group.map((item) => [item.fieldValue, item.totalCount])
  )
  const options = [
    { to: "/#artigos", label: "Todos", count: allMarkdownRemark.totalCount },
    ...Object.entries(categories)
      .filter(([id]) => counts[id])
      .map(([id, { label }]) => ({
        id,
        to: `/categoria/${id}/`,
        label,
        count: counts[id],
      })),
  ]

  return (
    <nav aria-label="Filtrar por categoria" className="filter">
      {options.map(({ id, to, label, count }) => (
        <Link
          key={to}
          to={to}
          className={
            id === current ? "filter__item is-current" : "filter__item"
          }
          aria-current={id === current ? "true" : undefined}
        >
          {label} {count}
        </Link>
      ))}
    </nav>
  )
}

export default CategoryFilter
