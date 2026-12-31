const path = require("path")
const { createFilePath } = require("gatsby-source-filesystem")

const { categories } = require("./src/data/categories")
const { series } = require("./src/data/series")

const POSTS_PER_PAGE = 8

exports.createSchemaCustomization = ({ actions }) => {
  actions.createTypes(`
    type MarkdownRemarkFrontmatter {
      image: String
      title: String
      description: String
      date: Date @dateformat
      category: String
      background: String
      tags: [String]
    }
    type MarkdownRemark implements Node {
      frontmatter: MarkdownRemarkFrontmatter
    }
  `)
}

// O slug é o nome do arquivo sem a data: 2026-03-20-meu-post.md => /meu-post/
exports.onCreateNode = ({ node, getNode, actions }) => {
  if (node.internal.type !== "MarkdownRemark") return

  const filePath = createFilePath({ node, getNode, basePath: "pages" })
  actions.createNodeField({
    node,
    name: "slug",
    value: `/${filePath.slice(12)}`,
  })
}

exports.createPages = async ({ graphql, actions, reporter }) => {
  const { createPage } = actions

  const result = await graphql(`
    {
      allMarkdownRemark(sort: { frontmatter: { date: DESC } }) {
        nodes {
          fields {
            slug
          }
          frontmatter {
            title
            category
          }
        }
      }
    }
  `)

  if (result.errors) {
    reporter.panicOnBuild("Erro ao consultar os posts.", result.errors)
    return
  }

  const posts = result.data.allMarkdownRemark.nodes
  const slugs = new Set(posts.map((post) => post.fields.slug))

  series.forEach(({ title, posts: parts }) =>
    parts
      .filter((slug) => !slugs.has(slug))
      .forEach((slug) =>
        reporter.panicOnBuild(`Série "${title}": o post ${slug} não existe.`)
      )
  )

  posts.forEach((post, index) => {
    createPage({
      path: post.fields.slug,
      component: path.resolve("./src/templates/blog-post.js"),
      context: {
        slug: post.fields.slug,
        seriesSlugs:
          series.find(({ posts: parts }) => parts.includes(post.fields.slug))
            ?.posts || [],
        previousPost: posts[index + 1] || null,
        nextPost: posts[index - 1] || null,
      },
    })
  })

  const createList = ({ total, basePath, component, context }) => {
    const numPages = Math.ceil(total / POSTS_PER_PAGE)
    Array.from({ length: numPages }).forEach((_, index) => {
      createPage({
        path: index === 0 ? basePath : `${basePath}page/${index + 1}/`,
        component: path.resolve(component),
        context: {
          ...context,
          basePath,
          limit: POSTS_PER_PAGE,
          skip: index * POSTS_PER_PAGE,
          numPages,
          currentPage: index + 1,
        },
      })
    })
  }

  createList({
    total: posts.length,
    basePath: "/",
    component: "./src/templates/blog-list.js",
    context: { seriesSlugs: series[0].posts },
  })

  posts
    .filter((post) => !categories[post.frontmatter.category])
    .forEach((post) =>
      reporter.warn(
        `${post.fields.slug}: categoria "${post.frontmatter.category}" não está em src/data/categories.js`
      )
    )

  Object.keys(categories).forEach((category) =>
    createList({
      total: posts.filter((post) => post.frontmatter.category === category)
        .length,
      basePath: `/categoria/${category}/`,
      component: "./src/templates/category-list.js",
      context: { category },
    })
  )
}
