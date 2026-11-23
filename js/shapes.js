// Material 3 Expressive shapes as CSS polygons. Every shape has the same
// number of points, starting at the same angle, so clip-path can morph
// between any two of them with a plain CSS transition.

const N = 96;

function polygon(r) {
  const pts = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2 - Math.PI / 2;
    const k = r(t);
    pts.push(`${(50 + 50 * k * Math.cos(t)).toFixed(2)}% ${(50 + 50 * k * Math.sin(t)).toFixed(2)}%`);
  }
  return `polygon(${pts.join(',')})`;
}

// cookie: n soft lobes, depth d (0 = circle)
const cookie = (n, d) => polygon((t) => 1 - d + (d * (Math.cos(n * t) + 1)) / 2);

// superellipse: p = 2 circle, 4 squircle, larger = squarer
const superellipse = (p) => polygon((t) => {
  const c = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t));
  return Math.pow(Math.pow(c, p) + Math.pow(s, p), -1 / p);
});

// sunny: a star with rounded points
const sunny = (n, d) => polygon((t) => 1 - d * (1 - Math.abs(Math.cos((n * t) / 2))) ** 1.6);

export const shapes = {
  circle: superellipse(2),
  squircle: superellipse(4.5),
  square: superellipse(9),
  cookie4: cookie(4, 0.16),
  cookie7: cookie(7, 0.12),
  cookie9: cookie(9, 0.1),
  scallop: cookie(12, 0.07),
  sunny: sunny(8, 0.16),
  clover: cookie(4, 0.3),
};

export function installShapes(root = document.documentElement) {
  for (const [name, poly] of Object.entries(shapes)) root.style.setProperty(`--shape-${name}`, poly);
  const style = document.createElement('style');
  style.textContent = `@keyframes morph {
    0%, 100% { clip-path: ${shapes.cookie9}; } 25% { clip-path: ${shapes.sunny}; }
    50% { clip-path: ${shapes.clover}; } 75% { clip-path: ${shapes.squircle}; } }`;
  document.head.append(style);
}
