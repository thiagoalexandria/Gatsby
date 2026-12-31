import React from "react"
import { Link } from "gatsby"

// posts: nós com fields.slug, frontmatter.title e timeToRead, já em ordem
const SeriesSteps = ({ posts, current }) => (
  <ol className="steps">
    {posts.map(({ fields, frontmatter, timeToRead }) => (
      <li key={fields.slug}>
        <Link
          to={fields.slug}
          aria-current={fields.slug === current ? "page" : undefined}
        >
          {frontmatter.title.trim()}
        </Link>
        <span>
          {fields.slug === current
            ? "Você está aqui"
            : `${timeToRead} min de leitura`}
        </span>
      </li>
    ))}
  </ol>
)

export default SeriesSteps
