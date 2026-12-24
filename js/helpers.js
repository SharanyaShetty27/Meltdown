'use strict';

/* PRIVACY: no storage, cookies or network anywhere in this file. Hosts that hot-reload pages offer
   ways to carry typed text across a reload; this page deliberately does not use them. */
const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const body = document.body;
const sheet = $('sheet');
const padCanvas = $('pad');
const fxCanvas = $('fx');
const fxContext = fxCanvas.getContext('2d');
const TAU = Math.PI * 2;
const random = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const pixelRatio = () => Math.min(window.devicePixelRatio || 1, 2);
const cssVar = (n) => getComputedStyle(root).getPropertyValue(n).trim();
const makeCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};
const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
