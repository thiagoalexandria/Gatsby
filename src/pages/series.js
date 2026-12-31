import React from "react"
import { graphql } from "gatsby"

import Layout from "../components/Layout"
import Seo from "../components/Seo"
import SeriesSteps from "../components/SeriesSteps"
import { series } from "../data/series"
import { sortSeries } from "../utils/sort-series"

const SeriesPage = ({ data }) => (
  <Layout>
    <div className="page page--wide">
      <h1>Séries</h1>
      <p>Artigos que continuam um no outro, na ordem de leitura.</p>
      <div className="series-grid">
        {series.map((item) => (
          <section key={item.id} id={item.id} className="panel">
            <h2>{item.title}</h2>
            <SeriesSteps
              posts={sortSeries(item, data.allMarkdownRemark.nodes)}
            />
          </section>
        ))}
      </div>
    </div>
  </Layout>
)

export const Head = ({ location }) => (
  <Seo
    title="Séries"
    description="Séries de artigos sobre Amazon EKS, Terraform, Nginx e arquitetura na AWS, em ordem de leitura."
    pathname={location.pathname}
  />
)

export const query = graphql`
  {
    allMarkdownRemark {
      nodes {
        fields {
          slug
        }
        frontmatter {
          title
        }
        timeToRead
      }
    }
  }
`

export default SeriesPage
