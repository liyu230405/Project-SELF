// A small cutout of each object as it appears in the cabin.
const inks = {
  b: '#483334',
  w: '#9d5734',
  s: '#c78241',
  u: '#47738a',
  d: '#203d50',
  l: '#9ac2c7',
  g: '#34705c',
  f: '#75a361',
  p: '#ffecc7',
  y: '#efad4c',
  r: '#a74b36',
  a: '#713e52',
}
const furnitureArt = {
  desk: {
    b: 'M2 11h20v2H2zm2 2h2v6H4zm14 0h2v6h-2zM7 3h11v7H7zm4 7h3v1h-3z',
    s: 'M2 11h20v1H2zM14 13h4v3h-4z',
    u: 'M8 4h9v5H8z',
    y: 'M9 7h2V6h3v1h2v1H9zM4 7h2v3H4z',
    p: 'M9 5h3v1H9z',
  },
  bed: {
    b: 'M2 5h2v13H2zm2 4h16v3h2v6h-2v-2H4z',
    p: 'M4 7h5v3H4zM4 10h16v3H4z',
    u: 'M10 9h10v6H10z',
    l: 'M10 9h2v6h-2zM10 12h10v1H10z',
    w: 'M3 14h7v1H3zm17-2h2v4h-2z',
  },
  tv: {
    b: 'M2 3h20v12H2zm4 12h2v2H6zm10 0h2v2h-2z',
    d: 'M3 4h14v10H3z',
    u: 'M4 5h12v8H4z',
    p: 'M5 7h4v1H5zm13-1h2v2h-2z',
    s: 'M18 10h2v2h-2z',
    y: 'M9 9h2v2H9z',
    g: 'M4 10h3V9h2v2h4v-1h3v3H4z',
  },
  lamp: {
    d: 'M11 8h2v9h-2zM8 17h8v2H8z',
    w: 'M9 1h6v2H9zM5 7h14v2H5z',
    y: 'M8 3h8v2h2v3H6V5h2z',
    p: 'M10 3h3v4h-3zM8 8h8v2H8z',
  },
  plant: {
    g: 'M11 5h2v8h-2zM4 4h4v1h2v3H6v-1H4zm10 1h2V3h4v4h-2v1h-4zM8 8h4v3H8z',
    f: 'M10 1h4v5h-4zM3 9h5v3H3zm11-1h5v3h-5z',
    w: 'M8 12h8v6H8z',
    s: 'M7 12h10v2H7zm2 2h4v3H9z',
  },
  chest: {
    b: 'M2 7h20v11H2zM4 5h16v2H4z',
    w: 'M3 8h18v3H3zm0 4h18v5H3z',
    s: 'M4 6h16v2H4z',
    d: 'M6 6h2v11H6zm10 0h2v11h-2z',
    y: 'M11 10h2v4h-2z',
  },
  radio: {
    b: 'M2 6h20v12H2zM6 3h12v3H6z',
    p: 'M8 4h8v2H8z',
    s: 'M3 7h18v10H3z',
    d: 'M4 8h10v8H4zM16 9h4v2h-4zm1 4h2v2h-2z',
    w: 'M5 9h8v1H5zm0 2h8v1H5zm0 2h8v1H5z',
  },
  seat: {
    b: 'M5 5h14v12H5zm1 12h2v2H6zm10 0h2v2h-2z',
    w: 'M6 4h12v10H6zM3 10h4v6H3zm14 0h4v6h-4z',
    s: 'M7 5h10v8H7zM4 10h2v4H4zm14 0h2v4h-2z',
    p: 'M8 7h8v5H8z',
    y: 'M7 12h10v3H7z',
  },
  rug: {
    a: 'M3 5h18v11H3z',
    s: 'M4 6h16v9H4zM1 6h2v2H1zm0 4h2v2H1zm0 4h2v2H1zm20-8h2v2h-2zm0 4h2v2h-2zm0 4h2v2h-2z',
    b: 'M5 7h14v7H5z',
    y: 'M11 7h2v1h2v1h2v3h-2v1h-2v1h-2v-1H9v-1H7V9h2V8h2z',
    d: 'M11 8h2v1h2v3h-2v1h-2v-1H9V9h2z',
  },
}
export function furnitureIcon(id) {
  const parts = furnitureArt[id]
  if (!parts) return ''
  return `<svg width="62" height="52" viewBox="0 0 24 20" shape-rendering="crispEdges" aria-hidden="true">${Object.entries(
    parts,
  )
    .map(([c, d]) => `<path d="${d}" fill="${inks[c]}"/>`)
    .join('')}</svg>`
}
