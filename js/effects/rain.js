'use strict';

/* ---------- Mode 3: rain. Ink leaves the page where it is wet, then diffuses and runs down a small fluid grid. ---------- */
function Rain(snap) {
  const sound = Sound.rain();
  const cellSize = Math.max(2, Math.sqrt((snap.w * snap.h) / 85000));
  const cols = Math.ceil(snap.w / cellSize);
  const rows = Math.ceil(snap.h / cellSize);
  const cellCount = cols * rows;
  const texScale = pixelRatio();
  const inkColour = hexToRgb(cssVar('--pen'));
  const wetCanvas = makeCanvas(cols, rows);
  const wetContext = wetCanvas.getContext('2d', { willReadFrequently: true });
  wetContext.imageSmoothingQuality = 'high';
  wetContext.drawImage(snap.ink, 0, 0, cols, rows);
  const originalInk = new Float32Array(cellCount);
  const dryInk = new Float32Array(cellCount).fill(1);
  const wetness = new Float32Array(cellCount);
  const runSpeed = new Float32Array(cols);
  let looseInk = new Float32Array(cellCount);
  let nextInk = new Float32Array(cellCount);
  {
    const p = wetContext.getImageData(0, 0, cols, rows).data;
    for (let i = 0; i < cellCount; i++) {
      originalInk[i] = p[i * 4 + 3] / 255;
    }
  }
  const a = valueNoise(34);
  const b = valueNoise(9);
  for (let x = 0; x < cols; x++) {
    const v = a(x / cols, 0.3);
    runSpeed[x] = (12 + 26 * b(x / cols, 0.6) + 620 * Math.max(0, v - 0.6)) / cellSize;
  }
  const wetImage = wetContext.createImageData(cols, rows);
  const wetPixels = wetImage.data;
  const washedCanvas = makeCanvas(cols, rows);
  const washedContext = washedCanvas.getContext('2d');
  const washedImage = washedContext.createImageData(cols, rows);
  const washedPixels = washedImage.data;
  const inkCanvas = makeCanvas(snap.w * texScale, snap.h * texScale);
  const inkContext = inkCanvas.getContext('2d');
  const shadow = makeShadow(snap.w, snap.h);
  const drops = [];
  const rings = [];
  const beads = [];
  let time = 0;
  let dropsDue = 0;
  let dry = 0;
  const RAIN_SECONDS = 7.4;
  const splash = (x, y, R) => {
    const px = (x - snap.x) / cellSize;
    const py = (y - snap.y) / cellSize;
    const r = R / cellSize;
    const ph = random(0, TAU);
    const m = (r * 1.4) | 0;
    for (let j = Math.max(0, (py - m) | 0); j < Math.min(rows, py + m); j++) {
      for (let k = Math.max(0, (px - m) | 0); k < Math.min(cols, px + m); k++) {
        const dx = k - px;
        const dy = j - py;
        const q = Math.atan2(dy, dx);
        const e = r * (1 + 0.08 * Math.sin(q * 2 + ph) + 0.05 * Math.sin(q * 5 + ph * 2));
        const v = 1 - Math.hypot(dx, dy) / e;
        if (v > 0) {
          const i = j * cols + k;
          wetness[i] = Math.min(1, wetness[i] + Math.min(1, v * 2.6) * 0.85);
        }
      }
    }
    rings.push({ x, y, l: 1, r: R });
    if (Math.random() < 0.35) {
      beads.push({ x, y, r: random(1.6, 3.6), v: random(6, 46), l: random(1.2, 3) });
    }
  };
  const fall = () => {
    const hit = Math.random() < 0.62;
    const x = hit ? snap.x + Math.random() * snap.w : Math.random() * viewWidth;
    const y = hit ? snap.y + Math.random() * snap.h : random(viewHeight * 0.3, viewHeight);
    drops.push({ x: x + y * 0.06, y: random(-160, -20), tx: x, ty: y, hit, v: random(1050, 1500) });
  };
  return {
    done: false,
    pointer(x, y, move) {
      splash(x, y, move ? 20 : 44);
      if (!move) {
        Sound.drop();
      }
    }, // drag to smear it yourself
    step(dt) {
      time += dt;
      const pour = ease(time / 1.4) * (1 - ease((time - RAIN_SECONDS + 1.3) / 1.3));
      sound.set(pour);
      dropsDue += dt * (12 + 82 * pour) * (time < RAIN_SECONDS - 0.5 ? 1 : 0);
      while (dropsDue > 1) {
        dropsDue--;
        fall();
      }
      let j = 0;
      for (const p of drops) {
        p.y += p.v * dt;
        p.x -= p.v * dt * 0.06;
        if (p.y < p.ty) {
          drops[j++] = p;
        } else if (p.hit) {
          splash(p.tx, p.ty, random(9, 34));
          if (Math.random() < 0.5) {
            Sound.drop();
          }
        } else {
          rings.push({ x: p.tx, y: p.ty, l: 0.8, r: 8, d: 1 });
        }
      }
      drops.length = j;
      j = 0;
      for (const p of rings) {
        if ((p.l -= dt * 2.6) > 0) {
          rings[j++] = p;
        }
      }
      rings.length = j;
      j = 0;
      for (const p of beads) {
        p.l -= dt;
        p.y += p.v * dt;
        p.v *= 1 + dt * 0.8;
        if (p.l > 0 && p.y < snap.y + snap.h - 3) {
          beads[j++] = p;
        }
      }
      beads.length = j;
      const soak = time > 4 ? dt * 0.55 : 0;
      const fade = dt * (time > 5.2 ? 0.3 + (time - 5.2) * 1.3 : 0.05);
      dry = ease((time - RAIN_SECONDS + 0.4) / 1.5);
      for (let y = 0, i = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++, i++) {
          let w = wetness[i];
          if (y > 0) {
            const u = wetness[i - cols];
            if (u > w + 0.02) {
              w += (u - w) * dt * 1.5;
            }
          }
          if (soak) {
            w = Math.min(1, w + soak);
          }
          wetness[i] = w;
          if (w < 0.004 && looseInk[i] < 0.002) {
            nextInk[i] = looseInk[i];
            continue;
          }
          if (dryInk[i] > 0) {
            const k = Math.min(dryInk[i], dryInk[i] * w * dt * 4.5 + (time > 5 ? dt * 0.5 : 0));
            dryInk[i] -= k;
            looseInk[i] += originalInk[i] * k;
          }
          const fy = Math.max(0, y - runSpeed[x] * w * dt * (0.75 + looseInk[i] * 0.8));
          const y0 = fy | 0;
          const f = fy - y0;
          const q = y0 * cols + x;
          const s = y
            ? looseInk[q] * (1 - f) + (y0 < rows - 1 ? looseInk[q + cols] : 0) * f
            : looseInk[i] * (1 - w * dt * 3);
          const lf = x ? looseInk[i - 1] : s;
          const rt = x < cols - 1 ? looseInk[i + 1] : s;
          const up = y ? looseInk[i - cols] : s;
          const dn = y < rows - 1 ? looseInk[i + cols] : s;
          nextInk[i] = Math.max(
            0,
            (s + ((lf + rt + up + dn) * 0.25 - s) * Math.min(0.8, w * dt * 5)) * (1 - fade * w) -
              dt * (time > 5 ? 0.03 : 0.004),
          );
        }
      }
      const z = looseInk;
      looseInk = nextInk;
      nextInk = z;
      for (let i = 0, p = 0; i < cellCount; i++, p += 4) {
        const k = Math.min(1, looseInk[i] * 1.5);
        const w = wetness[i] * (1 - dry) * 0.09;
        const A = k + w * (1 - k);
        const q = A ? k / A : 0;
        wetPixels[p] = (inkColour[0] + 34 * (1 - k)) * q + 60 * (1 - q);
        wetPixels[p + 1] = (inkColour[1] + 48 * (1 - k)) * q + 78 * (1 - q);
        wetPixels[p + 2] = (inkColour[2] + 70 * (1 - k)) * q + 110 * (1 - q);
        wetPixels[p + 3] = A * 255;
        washedPixels[p + 3] = (1 - dryInk[i]) * 255;
      }
      wetContext.putImageData(wetImage, 0, 0);
      washedContext.putImageData(washedImage, 0, 0);
      if (time > RAIN_SECONDS + 2.4) {
        this.done = true;
      }
    },
    draw(g) {
      const e = ease(time / 1) * (1 - ease((time - RAIN_SECONDS - 0.4) / 1.6));
      const sheetFade = 1 - ease((time - RAIN_SECONDS - 1.6) / 0.8);
      g.fillStyle = `rgba(22,36,58,${(0.4 * e).toFixed(3)})`;
      g.fillRect(-5, -5, viewWidth + 10, viewHeight + 10);
      g.globalAlpha = sheetFade;
      g.drawImage(shadow.c, snap.x - shadow.m, snap.y - shadow.m);
      g.drawImage(snap.paper, snap.x, snap.y, snap.w, snap.h);
      inkContext.globalCompositeOperation = 'source-over';
      inkContext.clearRect(0, 0, inkCanvas.width, inkCanvas.height);
      inkContext.drawImage(snap.ink, 0, 0, inkCanvas.width, inkCanvas.height);
      inkContext.globalCompositeOperation = 'destination-out';
      inkContext.drawImage(washedCanvas, 0, 0, inkCanvas.width, inkCanvas.height);
      g.drawImage(inkCanvas, snap.x, snap.y, snap.w, snap.h);
      g.imageSmoothingQuality = 'high';
      g.drawImage(wetCanvas, snap.x, snap.y, snap.w, snap.h);
      for (const p of rings) {
        const k = 1 - p.l;
        g.globalAlpha = p.l * (p.d ? 0.35 : 0.5) * sheetFade;
        g.strokeStyle = p.d ? '#dfe9f5' : '#6f87a8';
        g.lineWidth = 1.1;
        g.beginPath();
        g.ellipse(
          p.x,
          p.y,
          p.r * (0.2 + 0.75 * k),
          p.r * (0.2 + 0.75 * k) * (p.d ? 0.35 : 0.85),
          0,
          0,
          TAU,
        );
        g.stroke();
      }
      for (const p of beads) {
        g.globalAlpha = Math.min(1, p.l * 2) * sheetFade;
        g.fillStyle = 'rgba(80,104,140,.45)';
        g.beginPath();
        g.ellipse(p.x, p.y, p.r, p.r * 1.35, 0, 0, TAU);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,.85)';
        g.beginPath();
        g.arc(p.x - p.r * 0.3, p.y - p.r * 0.45, p.r * 0.32, 0, TAU);
        g.fill();
      }
      g.globalAlpha = 0.5;
      g.strokeStyle = '#e6eef8';
      g.lineWidth = 1.3;
      g.lineCap = 'round';
      g.beginPath();
      for (const p of drops) {
        g.moveTo(p.x, p.y);
        g.lineTo(p.x + 1.5, p.y - 24);
      }
      g.stroke();
      g.globalAlpha = 1;
    },
    lite() {
      if (inkCanvas.width > snap.w + 1) {
        inkCanvas.width = snap.w;
        inkCanvas.height = snap.h;
      }
    },
    stop() {
      sound.stop(1.2);
      for (const q of [snap.paper, snap.ink, inkCanvas, wetCanvas, washedCanvas]) {
        q.width = 0;
      }
      originalInk.fill(0);
      looseInk.fill(0);
      nextInk.fill(0);
    },
  };
}
