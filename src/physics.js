// Earliest intersection fraction on a finite segment. Infinity means a miss.
export function segmentHit(from, to, center, radius) {
  const d = to.clone().sub(from),
    offset = from.clone().sub(center);
  const a = d.lengthSq(),
    b = offset.dot(d),
    c = offset.lengthSq() - radius * radius;
  if (c <= 0) return 0;
  if (a === 0 || b >= 0) return Infinity;
  const discriminant = b * b - a * c;
  if (discriminant < 0) return Infinity;
  const t = (-b - Math.sqrt(discriminant)) / a;
  return t <= 1 ? t : Infinity;
}
