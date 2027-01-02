import React from "react"
import { graphql, useStaticQuery } from "gatsby"

const DEFAULT_IMAGE = "/assets/img/template.png"

// Usado dentro do export Head de cada página (Gatsby Head API).
const Seo = ({ title, description, image, pathname, article, children }) => {
  const { site } = useStaticQuery(graphql`
    {
      site {
        siteMetadata {
          title
          description
          author
          siteUrl
        }
      }
    }
  `)
  const meta = site.siteMetadata

  const fullTitle = title ? `${title.trim()} | ${meta.title}` : meta.title
  const text = description || meta.description
  const url = encodeURI(meta.siteUrl + (pathname || "/"))

  // O frontmatter pode vir como ../static/assets/... por causa do
  // gatsby-remark-relative-images
  const imagePath = (image || DEFAULT_IMAGE)
    .replace("../static", "")
    .replace(/^\/?/, "/")
  const imageUrl = encodeURI(meta.siteUrl + imagePath)

  return (
    <>
      <title>{fullTitle}</title>
      <meta name="description" content={text} />
      <link rel="canonical" href={url} />
      <meta property="og:site_name" content={meta.title} />
      <meta property="og:locale" content="pt_BR" />
      <meta property="og:type" content={article ? "article" : "website"} />
      <meta property="og:title" content={title || meta.title} />
      <meta property="og:description" content={text} />
      <meta property="og:url" content={url} />
      <meta property="og:image" content={imageUrl} />
      <meta property="og:image:alt" content={title || meta.title} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:creator" content={meta.author} />
      {article && (
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            headline: title,
            description: text,
            image: imageUrl,
            datePublished: article.date,
            inLanguage: "pt-BR",
            mainEntityOfPage: url,
            author: {
              "@type": "Person",
              name: meta.title,
              url: `${meta.siteUrl}/about/`,
            },
          })}
        </script>
      )}
      {children}
    </>
  )
}

export default Seo
