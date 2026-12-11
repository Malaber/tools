// Plan coordinates are metres. Optional outlines are normalized to the item's bounding box.
export function footprint({x, y, w, d, outline, rotation = 0, asset, mirror = false}) {
  const shape = outline ?? (asset === 'loungeSofaCorner'
    ? [[0,0],[.40,0],[.40,.60],[1,.60],[1,1],[0,1]]
    : [[0,0],[1,0],[1,1],[0,1]]);
  const angle = rotation * Math.PI / 180;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return shape.map(([u, v]) => {
    const dx = (u - .5) * w * (mirror ? -1 : 1), dy = (v - .5) * d;
    return [x + w / 2 + dx * cos - dy * sin, y + d / 2 + dx * sin + dy * cos];
  });
}

// Ear clipping for simple outlines, including concave rooms. Collinear edges are permitted.
export function triangulate(outline) {
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const epsilon = 1e-9;
  const onSegment = (p, a, b) => Math.abs(cross(a, b, p)) < epsilon &&
    p.every((value, i) => value >= Math.min(a[i], b[i]) - epsilon && value <= Math.max(a[i], b[i]) + epsilon);
  for (const [i, a] of outline.entries()) {
    const b = outline[(i + 1) % outline.length];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < epsilon) throw new Error('Doppelter Eckpunkt im Boden.');
    for (let j = i + 2; j < outline.length; j++) {
      if (i === 0 && j === outline.length - 1) continue;
      const c = outline[j], d = outline[(j + 1) % outline.length];
      if ((cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) ||
          onSegment(a, c, d) || onSegment(b, c, d) || onSegment(c, a, b) || onSegment(d, a, b)) {
        throw new Error('Die Bodenkanten dürfen sich nicht kreuzen.');
      }
    }
  }

  const area = outline.reduce((sum, [x, y], i) => {
    const [nx, ny] = outline[(i + 1) % outline.length];
    return sum + x * ny - nx * y;
  }, 0);
  if (Math.abs(area) < epsilon) throw new Error('Ein Boden braucht eine Fläche.');
  const indices = outline.map((_, i) => i);
  if (area < 0) indices.reverse();
  const triangles = [];
  while (indices.length > 3) {
    const ear = indices.findIndex((b, i) => {
      const a = indices.at(i - 1), c = indices[(i + 1) % indices.length];
      if (cross(outline[a], outline[b], outline[c]) <= epsilon) return false;
      return !indices.some(p => p !== a && p !== b && p !== c &&
        cross(outline[a], outline[b], outline[p]) >= -epsilon &&
        cross(outline[b], outline[c], outline[p]) >= -epsilon &&
        cross(outline[c], outline[a], outline[p]) >= -epsilon);
    });
    if (ear < 0) throw new Error('Ungültiger Bodenumriss.');
    triangles.push([indices.at(ear - 1), indices[ear], indices[(ear + 1) % indices.length]]);
    indices.splice(ear, 1);
  }
  triangles.push(indices);
  return triangles;
}
