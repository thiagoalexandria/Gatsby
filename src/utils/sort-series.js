// Devolve os posts na ordem em que a série os lista.
export const sortSeries = (series, nodes) =>
  series.posts
    .map((slug) => nodes.find((node) => node.fields.slug === slug))
    .filter(Boolean)
