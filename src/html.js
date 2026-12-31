import React from "react"
import PropTypes from "prop-types"

// Roda antes da primeira pintura para a página não piscar no tema errado.
const themeScript = `
(function () {
  var saved
  try { saved = localStorage.getItem("theme") } catch (err) {}
  window.__setTheme = function (theme) {
    document.body.className = theme
    try { localStorage.setItem("theme", theme) } catch (err) {}
  }
  document.body.className = saved === "light" ? "light" : "dark"
})()
`

const HTML = (props) => (
  <html lang="pt-BR" {...props.htmlAttributes}>
    <head>
      <meta charSet="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      {props.headComponents}
      <script
        async
        src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9399633570489186"
        crossOrigin="anonymous"
      />
    </head>
    <body {...props.bodyAttributes} className="dark">
      <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      {props.preBodyComponents}
      <div
        key="body"
        id="___gatsby"
        dangerouslySetInnerHTML={{ __html: props.body }}
      />
      {props.postBodyComponents}
    </body>
  </html>
)

HTML.propTypes = {
  htmlAttributes: PropTypes.object,
  headComponents: PropTypes.array,
  bodyAttributes: PropTypes.object,
  preBodyComponents: PropTypes.array,
  body: PropTypes.string,
  postBodyComponents: PropTypes.array,
}

export default HTML
