import React, { useMemo } from "react"
import { graphql, Link } from "gatsby"

import Category from "../components/Category"
import Comments from "../components/Comments"
import Layout from "../components/Layout"
import PostBody from "../components/PostBody"
import Seo from "../components/Seo"
import SeriesSteps from "../components/SeriesSteps"
import TableOfContents from "../components/TableOfContents"
import { series } from "../data/series"
import { sortSeries } from "../utils/sort-series"

const MIN_TOC_ITEMS = 3

// Os posts antigos misturam níveis de título. O índice começa pelo nível mais
// alto e só desce para o seguinte se ainda houver poucos itens, sem pular
// nenhum título acima dele.
const getTocItems = (headings) => {
  const valid = headings.filter(({ id, value }) => id && value)
  const depth = [1, 2, 3, 4].find(
    (level) => valid.filter((h) => h.depth <= level).length >= MIN_TOC_ITEMS
  )
  return depth ? valid.filter((h) => h.depth <= depth) : []
}

const BlogPost = ({ data, pageContext }) => {
  const { post, seriesPosts } = data
  const { frontmatter, fields } = post
  const { previousPost, nextPost } = pageContext

  const toc = useMemo(() => getTocItems(post.headings), [post.headings])
  const currentSeries = series.find((item) => item.posts.includes(fields.slug))

  return (
    <Layout>
      <header className="post-header">
        <div className="post-header__meta">
          <Link to={`/categoria/${frontmatter.category}/`}>
            <Category id={frontmatter.category} />
          </Link>
          <time dateTime={frontmatter.isoDate}>{frontmatter.date}</time>
          <span>{post.timeToRead} min de leitura</span>
        </div>
        <h1>{frontmatter.title}</h1>
        <p>{frontmatter.description}</p>
      </header>

      <div className={toc.length ? "post post--with-toc" : "post"}>
        {toc.length > 0 && <TableOfContents items={toc} />}
        <article className="post__content">
          <PostBody html={post.html} />

          {currentSeries && (
            <section className="panel">
              <h2>Série: {currentSeries.title}</h2>
              <SeriesSteps
                posts={sortSeries(currentSeries, seriesPosts.nodes)}
                current={fields.slug}
              />
            </section>
          )}

          <nav aria-label="Outros artigos" className="post-nav">
            {previousPost && (
              <Link to={previousPost.fields.slug} rel="prev">
                <span>Artigo anterior</span>
                {previousPost.frontmatter.title}
              </Link>
            )}
            {nextPost && (
              <Link to={nextPost.fields.slug} rel="next">
                <span>Próximo artigo</span>
                {nextPost.frontmatter.title}
              </Link>
            )}
          </nav>

          <Comments
            key={fields.slug}
            slug={fields.slug}
            title={frontmatter.title}
          />
        </article>
      </div>
    </Layout>
  )
}

export const Head = ({ data: { post } }) => (
  <Seo
    title={post.frontmatter.title}
    description={post.frontmatter.description}
    image={post.frontmatter.image}
    pathname={post.fields.slug}
    article={{ date: post.frontmatter.isoDate }}
  />
)

export const query = graphql`
  query BlogPost($slug: String!, $seriesSlugs: [String]) {
    post: markdownRemark(fields: { slug: { eq: $slug } }) {
      fields {
        slug
      }
      frontmatter {
        title
        description
        category
        image
        isoDate: date(formatString: "YYYY-MM-DD")
        date(locale: "pt-br", formatString: "D [de] MMMM [de] YYYY")
      }
      headings {
        id
        value
        depth
      }
      html
      timeToRead
    }
    seriesPosts: allMarkdownRemark(
      filter: { fields: { slug: { in: $seriesSlugs } } }
    ) {
      nodes {
        ...PostListItem
      }
    }
  }
`

export default BlogPost
