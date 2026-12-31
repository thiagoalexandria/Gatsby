import React from "react"
import { graphql } from "gatsby"

import Layout from "../components/Layout"
import PostList from "../components/PostList"
import Seo from "../components/Seo"
import { categories } from "../data/categories"

const CategoryList = ({ data, pageContext }) => (
  <Layout>
    <PostList
      heading="h1"
      title={categories[pageContext.category].label}
      posts={data.allMarkdownRemark.nodes}
      category={pageContext.category}
      pageContext={pageContext}
    />
  </Layout>
)

export const Head = ({ location, pageContext }) => {
  const { label } = categories[pageContext.category]
  const page = pageContext.currentPage

  return (
    <Seo
      title={`Artigos sobre ${label}${page > 1 ? `, página ${page}` : ""}`}
      description={`Todos os artigos do blog na categoria ${label}.`}
      pathname={location.pathname}
    />
  )
}

export const query = graphql`
  query CategoryList($category: String!, $skip: Int!, $limit: Int!) {
    allMarkdownRemark(
      sort: { frontmatter: { date: DESC } }
      filter: { frontmatter: { category: { eq: $category } } }
      limit: $limit
      skip: $skip
    ) {
      nodes {
        ...PostListItem
      }
    }
  }
`

export default CategoryList
