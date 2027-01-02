import React from "react"

import { categories } from "../data/categories"

const Category = ({ id }) => {
  const { label, color } = categories[id] || { label: id, color: "#8899a6" }

  return (
    <span className="category">
      <span
        aria-hidden="true"
        className="category__mark"
        style={{ backgroundColor: color }}
      />
      {label}
    </span>
  )
}

export default Category
