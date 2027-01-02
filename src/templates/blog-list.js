import React from "react"
import { graphql, Link } from "gatsby"
import { StaticImage } from "gatsby-plugin-image"

import Layout from "../components/Layout"
import PostList from "../components/PostList"
import Seo from "../components/Seo"
import SeriesSteps from "../components/SeriesSteps"
import { series } from "../data/series"
import { sortSeries } from "../utils/sort-series"

const Intro = () => (
  <section className="intro">
    <div className="intro__text">
      <h1>AWS, Kubernetes e Terraform explicados em português</h1>
      <p>
        Sou o Thiago, Staff Infrastructure Engineer na Livelo e AWS Community
        Builder. Escrevo aqui desde 2020 sobre o que aprendo operando
        infraestrutura, com comandos e exemplos para você testar.
      </p>
      <div className="intro__links">
        <a href="#artigos" className="button">
          Ler os artigos
        </a>
        <Link to="/about/">Sobre mim</Link>
      </div>
    </div>
    <StaticImage
      src="../../static/assets/img/0.jpg"
      alt="Thiago Alexandria"
      className="intro__photo"
      width={340}
      height={340}
      quality={80}
      placeholder="blurred"
      loading="eager"
    />
  </section>
)

const Latest = ({ post }) => (
  <article className="latest">
    <p>Artigo mais recente, {post.frontmatter.longDate}</p>
    <h2>
      <Link to={post.fields.slug}>{post.frontmatter.title}</Link>
    </h2>
    <p className="latest__description">{post.frontmatter.description}</p>
    <p>{post.timeToRead} min de leitura</p>
  </article>
)

const BlogList = ({ data, pageContext }) => {
  const posts = data.posts.nodes
  const isHome = pageContext.currentPage === 1

  return (
    <Layout>
      {isHome && (
        <>
          <Intro />
          <section className="highlights">
            <Latest post={posts[0]} />
            <div className="panel">
              <h2>Série: {series[0].title}</h2>
              <SeriesSteps posts={sortSeries(series[0], data.series.nodes)} />
              <Link to="/series/" className="text-link">
                Ver todas as séries
              </Link>
            </div>
          </section>
        </>
      )}
      <PostList
        heading={isHome ? "h2" : "h1"}
        posts={isHome ? posts.slice(1) : posts}
        pageContext={pageContext}
      />
    </Layout>
  )
}

export const Head = ({ location, pageContext }) => (
  <Seo
    title={
      pageContext.currentPage === 1
        ? undefined
        : `Artigos, página ${pageContext.currentPage}`
    }
    pathname={location.pathname}
  />
)

export const query = graphql`
  query BlogList($skip: Int!, $limit: Int!, $seriesSlugs: [String]) {
    posts: allMarkdownRemark(
      sort: { frontmatter: { date: DESC } }
      limit: $limit
      skip: $skip
    ) {
      nodes {
        ...PostListItem
        frontmatter {
          longDate: date(locale: "pt-br", formatString: "D [de] MMMM [de] YYYY")
        }
      }
    }
    series: allMarkdownRemark(
      filter: { fields: { slug: { in: $seriesSlugs } } }
    ) {
      nodes {
        ...PostListItem
      }
    }
  }
`

export default BlogList
