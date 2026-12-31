require("dotenv").config()

const queries = require("./src/utils/algolia_queries")

const siteUrl = "https://thiagoalexandria.com.br"

// O índice do Algolia é único (produção). Só o deploy de produção do Netlify
// pode gravar nele: build local, deploy preview e branch deploy ficam de fora.
const shouldIndex =
  process.env.CONTEXT === "production" && Boolean(process.env.ALGOLIA_ADMIN_KEY)

module.exports = {
  jsxRuntime: "automatic",
  siteMetadata: {
    title: "Thiago Alexandria",
    description:
      "Artigos em português sobre AWS, Kubernetes, Terraform, Linux e DevOps, com comandos e exemplos para você testar.",
    author: "@thiagoalexandria",
    siteUrl,
  },
  plugins: [
    // Precisa vir antes do gatsby-remark-images
    {
      resolve: "gatsby-source-filesystem",
      options: { name: "uploads", path: `${__dirname}/static/assets/img` },
    },
    {
      resolve: "gatsby-source-filesystem",
      options: { name: "posts", path: `${__dirname}/posts` },
    },
    {
      resolve: "gatsby-plugin-google-gtag",
      options: {
        trackingIds: ["G-880TTRV9WE"],
        pluginConfig: { head: true },
      },
    },
    {
      resolve: "gatsby-transformer-remark",
      options: {
        plugins: [
          {
            resolve: "gatsby-remark-relative-images",
            options: { name: "uploads" },
          },
          {
            resolve: "gatsby-remark-images",
            options: {
              maxWidth: 760,
              linkImagesToOriginal: false,
              quality: 75,
              withWebp: true,
              loading: "lazy",
              disableBgImageOnAlpha: true,
              backgroundColor: "transparent",
            },
          },
          // Precisa vir antes do gatsby-remark-prismjs
          {
            resolve: "gatsby-remark-autolink-headers",
            options: { icon: false },
          },
          {
            resolve: "gatsby-remark-prismjs",
            options: { aliases: { terraform: "hcl", Dockerfile: "docker" } },
          },
        ],
      },
    },
    "gatsby-plugin-image",
    "gatsby-plugin-sharp",
    "gatsby-transformer-sharp",
    ...(shouldIndex
      ? [
          {
            resolve: "gatsby-plugin-algolia-search",
            options: {
              appId: process.env.GATSBY_ALGOLIA_APP_ID,
              apiKey: process.env.ALGOLIA_ADMIN_KEY,
              indexName: process.env.GATSBY_ALGOLIA_INDEX_NAME,
              queries,
              chunkSize: 10000,
              enablePartialUpdates: true,
              // Sem isto o plugin compara "modified", que não existe nos
              // registros, e nunca atualiza um post que já foi indexado.
              matchFields: [
                "title",
                "description",
                "category",
                "date",
                "timeToRead",
                "excerpt",
              ],
            },
          },
        ]
      : []),
    {
      resolve: "gatsby-plugin-feed",
      options: {
        query: `{ site { siteMetadata { title description siteUrl site_url: siteUrl } } }`,
        feeds: [
          {
            title: "Thiago Alexandria",
            output: "/rss.xml",
            query: `{
              allMarkdownRemark(sort: { frontmatter: { date: DESC } }, limit: 30) {
                nodes {
                  fields { slug }
                  frontmatter { title description date }
                }
              }
            }`,
            serialize: ({ query: { site, allMarkdownRemark } }) =>
              allMarkdownRemark.nodes.map(({ fields, frontmatter }) => {
                const url = encodeURI(site.siteMetadata.siteUrl + fields.slug)
                return {
                  title: frontmatter.title.trim(),
                  description: frontmatter.description,
                  date: frontmatter.date,
                  url,
                  guid: url,
                }
              }),
          },
        ],
      },
    },
    "gatsby-plugin-sitemap",
    {
      resolve: "gatsby-plugin-manifest",
      options: {
        name: "Thiago Alexandria",
        short_name: "Thiago",
        lang: "pt-BR",
        start_url: "/",
        background_color: "#16202c",
        theme_color: "#16202c",
        display: "minimal-ui",
        icon: "static/assets/img/0.jpg",
        crossOrigin: "anonymous",
      },
    },
    "gatsby-plugin-offline",
  ],
}
