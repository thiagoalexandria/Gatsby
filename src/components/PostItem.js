import React from "react"
import { Link } from "gatsby"

import Category from "./Category"

const PostItem = ({ slug, category, date, timeToRead, title, description }) => (
  <article className="post-item">
    <div className="post-item__meta">
      <Category id={category} />
      <span>{date}</span>
      {/* Registros antigos do Algolia não têm o tempo de leitura */}
      {timeToRead ? <span>{timeToRead} min de leitura</span> : null}
    </div>
    <div className="post-item__text">
      <h3>
        <Link to={slug}>{title}</Link>
      </h3>
      <p>{description}</p>
    </div>
  </article>
)

export default PostItem
