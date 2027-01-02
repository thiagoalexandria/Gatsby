import React from "react"
import { graphql } from "gatsby"

import CategoryFilter from "./CategoryFilter"
import Pagination from "./Pagination"
import PostItem from "./PostItem"

const PostList = ({
  heading: Heading = "h2",
  title = "Artigos",
  posts,
  category,
  pageContext,
}) => (
  <section id="artigos" className="section">
    <div className="section__header">
      <Heading>{title}</Heading>
      <CategoryFilter current={category} />
    </div>
    {posts.map(({ fields, frontmatter, timeToRead }) => (
      <PostItem
        key={fields.slug}
        slug={fields.slug}
        timeToRead={timeToRead}
        {...frontmatter}
      />
    ))}
    <Pagination {...pageContext} />
  </section>
)

export const query = graphql`
  fragment PostListItem on MarkdownRemark {
    fields {
      slug
    }
    frontmatter {
      category
      date(locale: "pt-br", formatString: "D MMM YYYY")
      description
      title
    }
    timeToRead
  }
`

export default PostList
