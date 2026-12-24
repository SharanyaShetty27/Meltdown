'use strict';

/* ---------- Shared drawing helpers ---------- */
const sprite = (size, stops) => {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => r.addColorStop(o, col));
  g.fillStyle = r;
  g.fillRect(0, 0, size, size);
  return c;
};
const makeShadow = (w, h) => {
  const m = 70;
  const c = makeCanvas(w + m * 2, h + m * 2);
  const g = c.getContext('2d');
  const s = cssVar('--shade');
  g.shadowColor = `rgba(${s},.34)`;
  g.shadowBlur = 36;
  g.shadowOffsetY = 16;
  g.fillStyle = '#000';
  g.fillRect(m, m, w, h);
  g.shadowColor = 'transparent';
  g.clearRect(m, m, w, h);
  return { c, m };
};
const valueNoise = (cells) => {
  // smooth 0..1 noise
  const n = cells + 2;
  const a = Float32Array.from({ length: n * n }, Math.random);
  return (u, v) => {
    u = u * cells;
    v = v * cells;
    const x = u | 0;
    const y = v | 0;
    let f = u - x;
    let g = v - y;
    f = f * f * (3 - 2 * f);
    g = g * g * (3 - 2 * g);
    const i = y * n + x;
    return (a[i] * (1 - f) + a[i + 1] * f) * (1 - g) + (a[i + n] * (1 - f) + a[i + n + 1] * f) * g;
  };
};
let viewWidth = 0;
let viewHeight = 0;
