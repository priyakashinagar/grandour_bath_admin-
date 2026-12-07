// Small CSV reader for product import (handles quotes, commas and new lines inside quotes)
export function parseCsv(text) {
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  const src = text.replace(/^﻿/, '')
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"'
        i++
      } else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(cell)
      cell = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += c
  }
  if (cell || row.length) {
    row.push(cell)
    rows.push(row)
  }
  const [head = [], ...body] = rows.filter((r) => r.some((x) => x.trim()))
  const keys = head.map((h) => h.trim())
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])))
}

// Columns of the import template. Lists (images, highlights) use | between items; dims is L|W|H in mm.
export const IMPORT_COLUMNS = ['code', 'name', 'brand', 'group', 'cat', 'type', 'mrp', 'price', 'stock', 'material', 'color', 'size', 'capacity', 'dims', 'weight', 'warranty', 'images', 'description', 'highlights', 'tag', 'showOnWebsite']

// Turns a CSV row into the shape the backend import expects; empty cells are left out
export function rowToProduct(r) {
  const p = {}
  for (const [k, v] of Object.entries(r)) {
    if (v === '' || !IMPORT_COLUMNS.includes(k)) continue
    if (['images', 'highlights'].includes(k)) p[k] = v.split('|').map((x) => x.trim()).filter(Boolean)
    else if (k === 'dims') p[k] = v.split(/[|x×]/).map((x) => Number(x.trim()))
    else if (k === 'showOnWebsite') p[k] = /^(1|true|yes|y)$/i.test(v)
    else p[k] = v
  }
  return p
}
