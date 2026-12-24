'use strict';

/* ---------- Mode 2: fire. Every cell knows when the flames arrive; colour follows from how long ago that was. ---------- */
function Burn(snap) {
  const sound = Sound.fire();
  const cellSize = Math.max(2, Math.sqrt((snap.w * snap.h) / 95000));
  const cols = Math.ceil(snap.w / cellSize);
  const rows = Math.ceil(snap.h / cellSize);
  const cellCount = cols * rows;
  const texScale = pixelRatio();
  const arrival = new Float32Array(cellCount);
  const burnTime = new Float32Array(cellCount);
  const vein = new Float32Array(cellCount);
  const raggedness = new Float32Array(cellCount);
  const n1 = valueNoise(4);
  const n2 = valueNoise(11);
  const n3 = valueNoise(48);
  const n4 = valueNoise(26);
  let earliest = 1e9;
  let burnedOutAt = 0;
  for (let y = 0, i = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++, i++) {
      const u = x / cols;
      const v = y / rows;
      const f = n3(u, v);
      raggedness[i] = (n2(u, v) - 0.5) * 0.5 + (f - 0.5) * 0.2 + (Math.random() - 0.5) * 0.012;
      arrival[i] =
        (1 - v) * 5 + (n1(u, v) - 0.5) * 1.7 * Math.min(1, (1 - v) * 3 + 0.35) + raggedness[i];
      burnTime[i] = 0.75 + n2(v, u) * 0.8 + f * 0.3;
      const q = n4(
        u * 0.86 + n1(v, u) * 0.07 + n2(v, u) * 0.07,
        v * 0.86 + n1(u, v) * 0.07 + n2(u, v) * 0.07,
      );
      vein[i] = Math.max(0, 1 - Math.abs(q - 0.5) * 11);
      earliest = Math.min(earliest, arrival[i]);
    }
  }
  for (let i = 0; i < cellCount; i++) {
    arrival[i] -= earliest - 0.25;
    burnedOutAt = Math.max(burnedOutAt, arrival[i] + burnTime[i]);
  }
  const charCanvas = makeCanvas(cols, rows);
  const charContext = charCanvas.getContext('2d');
  const charImage = charContext.createImageData(cols, rows);
  const charPixels = charImage.data;
  const holeCanvas = makeCanvas(cols, rows);
  const holeContext = holeCanvas.getContext('2d');
  const holeImage = holeContext.createImageData(cols, rows);
  const holePixels = holeImage.data;
  const sheetCanvas = makeCanvas(snap.w * texScale, snap.h * texScale);
  const sheetContext = sheetCanvas.getContext('2d');
  const shadow = makeShadow(snap.w, snap.h);
  const flameSprite = sprite(64, [
    [0, 'rgba(255,225,140,.95)'],
    [0.25, 'rgba(255,160,40,.7)'],
    [0.6, 'rgba(230,70,8,.25)'],
    [1, 'rgba(160,20,0,0)'],
  ]);
  const emberSprite = sprite(32, [
    [0, 'rgba(255,240,190,1)'],
    [0.18, 'rgba(255,170,50,1)'],
    [0.45, 'rgba(255,90,10,.35)'],
    [1, 'rgba(255,60,0,0)'],
  ]);
  const smokeSprite = sprite(128, [
    [0, 'rgba(150,140,132,.5)'],
    [0.5, 'rgba(120,112,106,.2)'],
    [1, 'rgba(100,95,90,0)'],
  ]);
  const glowSprite = sprite(256, [
    [0, 'rgba(255,140,40,.5)'],
    [0.5, 'rgba(255,90,20,.14)'],
    [1, 'rgba(255,80,0,0)'],
  ]);
  const flameScale = clamp(snap.w / 480, 0.35, 1);
  let time = 0;
  let front = [];
  let crumbling = [];
  let heat = 0;
  let fireY = snap.y + snap.h;
  const flames = [];
  const embers = [];
  const smoke = [];
  const ashes = [];
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const cellX = (i) => snap.x + ((i % cols) + 0.5) * cellSize;
  const cellY = (i) => snap.y + (((i / cols) | 0) + 0.5) * cellSize;
  const live = (a, dt) => {
    let j = 0;
    for (const p of a) {
      if ((p.l -= dt) > 0) {
        a[j++] = p;
      }
    }
    a.length = j;
  };
  return {
    done: false,
    pointer(x, y) {
      // touch the paper to light it somewhere new
      const px = (x - snap.x) / cellSize;
      const py = (y - snap.y) / cellSize;
      if (px < 0 || py < 0 || px > cols || py > rows || time < 0.3) {
        return;
      }
      burnedOutAt = 0;
      for (let i = 0; i < cellCount; i++) {
        const q =
          (Math.hypot((i % cols) - px, ((i / cols) | 0) - py) * cellSize) / 95 +
          raggedness[i] * 0.9 +
          0.12;
        if (time + q < arrival[i]) {
          arrival[i] = time + Math.max(q, 0);
        }
        burnedOutAt = Math.max(burnedOutAt, arrival[i] + burnTime[i]);
      }
      for (let k = 0; k < 10; k++) {
        embers.push({
          x,
          y,
          vx: random(-70, 70),
          vy: random(-160, -40),
          l: random(0.6, 1.6),
          m: 1.6,
          r: random(3, 7),
          ph: random(0, 9),
        });
      }
      Sound.crackle();
    },
    step(dt) {
      time += dt;
      front.length = crumbling.length = 0;
      let sum = 0;
      let cnt = 0;
      const fk = time * 7;
      for (let i = 0, p = 0; i < cellCount; i++, p += 4) {
        const q = time - arrival[i];
        let r = 0;
        let g = 0;
        let b = 0;
        let a = 0;
        let m = 0;
        if (q > -0.42) {
          if (q < 0) {
            const k = 1 + q / 0.42;
            r = 84 - 50 * k;
            g = 42 - 26 * k;
            b = 12;
            a = k * k * 225;
          } else if (q < 0.13) {
            const k = q / 0.13;
            r = 255;
            g = 226 - 150 * k;
            b = 130 - 118 * k;
            a = 255;
            cnt++;
            sum += i;
            if ((i * 7 + ((time * 60) | 0)) % 23 === 0) {
              front.push(i);
            }
          } else {
            const e = burnTime[i] - q;
            const c = Math.max(0, 1 - (q - 0.13) * 2.2);
            const v =
              vein[i] *
              Math.max(0, 1 - (q - 0.13) * 0.85) *
              (0.65 + 0.35 * Math.sin(fk + i * 0.013 + (i % cols) * 0.05));
            const hot = Math.max(c * c * 0.8, v * 0.85);
            const gy = e < 0.3 ? (1 - e / 0.3) * 52 : 0;
            r = 26 + gy + 215 * hot;
            g = 22 + gy + 75 * hot * hot;
            b = 20 + gy;
            a = 243;
            if (e < 0) {
              m = Math.min(255, -e * 800);
              if (e > -0.03 && i % 31 === 0) {
                crumbling.push(i);
              }
            }
          }
        }
        charPixels[p] = r;
        charPixels[p + 1] = g;
        charPixels[p + 2] = b;
        charPixels[p + 3] = a;
        holePixels[p + 3] = m;
      }
      charContext.putImageData(charImage, 0, 0);
      holeContext.putImageData(holeImage, 0, 0);
      if (cnt) {
        fireY += (snap.y + (sum / cnt / cols) * cellSize - fireY) * Math.min(1, dt * 4);
      }
      heat += (Math.min(1, cnt / (cols * 5)) - heat) * Math.min(1, dt * 4);
      sound.set(heat);
      if (Math.random() < dt * (4 + 22 * heat)) {
        Sound.crackle();
      }
      if (front.length) {
        for (
          let k = 0, c = Math.min(9, front.length) * dt * 60 * (0.35 + 0.65 * flameScale);
          k < c && flames.length < 330;
          k++
        ) {
          const i = pick(front);
          const l = random(0.3, 0.75);
          flames.push({
            x: cellX(i),
            y: cellY(i) + 4,
            vx: random(-14, 14),
            vy: random(-130, -45),
            l,
            m: l,
            r: random(20, 52) * (0.4 + 0.6 * flameScale),
          });
        }
        if (Math.random() < dt * 48) {
          const i = pick(front);
          const l = random(1.2, 3.6);
          embers.push({
            x: cellX(i),
            y: cellY(i),
            vx: random(-40, 40),
            vy: random(-190, -60),
            l,
            m: l,
            r: random(3, 8),
            ph: random(0, 9),
          });
        }
        if (Math.random() < dt * 15) {
          const i = pick(front);
          const l = random(2.2, 3.8);
          smoke.push({
            x: cellX(i),
            y: cellY(i) - 20,
            vx: random(-12, 12),
            vy: random(-85, -45),
            l,
            m: l,
            r: random(45, 90),
          });
        }
      }
      if (crumbling.length && ashes.length < 150 && Math.random() < dt * 70) {
        const i = pick(crumbling);
        const l = random(1.2, 2.8);
        ashes.push({
          x: cellX(i),
          y: cellY(i),
          vx: random(-25, 25),
          vy: random(-50, 25),
          l,
          m: l,
          r: random(2, 6),
          a: random(0, 6),
          ph: random(0, 9),
        });
      }
      for (const p of flames) {
        p.x += p.vx * dt + Math.sin(time * 9 + p.y * 0.04) * 22 * dt;
        p.y += p.vy * dt;
      }
      for (const p of embers) {
        p.vx += Math.sin(time * 3.2 + p.ph + p.y * 0.02) * 150 * dt;
        p.vy -= 14 * dt;
        p.vx *= 1 - dt * 0.7;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      for (const p of smoke) {
        p.x += p.vx * dt + Math.sin(time + p.y * 0.01) * 14 * dt;
        p.y += p.vy * dt;
        p.r += 22 * dt;
      }
      for (const p of ashes) {
        p.vy += 70 * dt;
        p.vy *= 1 - dt * 0.9;
        p.x += (p.vx + Math.sin(time * 4 + p.ph) * 34) * dt;
        p.y += p.vy * dt;
        p.a += dt * 3;
      }
      live(flames, dt);
      live(embers, dt);
      live(smoke, dt);
      live(ashes, dt);
      if (time > burnedOutAt + 1.9) {
        this.done = true;
      }
    },
    draw(g) {
      const dimming = 1 - ease((time - burnedOutAt - 0.7) / 1.1);
      g.fillStyle = `rgba(14,7,4,${(0.7 * ease(time / 0.9) * dimming).toFixed(3)})`;
      g.fillRect(-5, -5, viewWidth + 10, viewHeight + 10); // the room dims
      g.globalAlpha = Math.max(0, 1 - time / 2.5);
      g.drawImage(shadow.c, snap.x - shadow.m, snap.y - shadow.m);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = heat * (0.8 + 0.1 * Math.sin(time * 13) + 0.08 * Math.sin(time * 21));
      const glowWidth = snap.w * 2.1;
      g.drawImage(
        glowSprite,
        snap.x + snap.w / 2 - glowWidth / 2,
        fireY - glowWidth * 0.36,
        glowWidth,
        glowWidth * 0.72,
      );
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      sheetContext.globalCompositeOperation = 'source-over';
      sheetContext.clearRect(0, 0, sheetCanvas.width, sheetCanvas.height);
      sheetContext.drawImage(snap.tex, 0, 0, sheetCanvas.width, sheetCanvas.height);
      sheetContext.imageSmoothingQuality = 'high';
      sheetContext.drawImage(charCanvas, 0, 0, sheetCanvas.width, sheetCanvas.height);
      sheetContext.globalCompositeOperation = 'destination-out';
      sheetContext.drawImage(holeCanvas, 0, 0, sheetCanvas.width, sheetCanvas.height);
      g.drawImage(sheetCanvas, snap.x, snap.y, snap.w, snap.h);
      for (const p of smoke) {
        const k = p.l / p.m;
        g.globalAlpha = Math.min(1, (1 - k) * 4) * k * 0.42;
        g.drawImage(smokeSprite, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      }
      for (const p of ashes) {
        g.globalAlpha = Math.min(1, p.l * 1.5);
        g.fillStyle = p.ph > 5 ? '#4d4742' : '#1d1917';
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.a);
        g.scale(1, 0.35 + 0.6 * Math.abs(Math.sin(p.a * 1.3)));
        g.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 0.8);
        g.restore();
      }
      g.globalCompositeOperation = 'lighter';
      for (const p of flames) {
        const k = p.l / p.m;
        const w = p.r * (0.35 + 0.65 * k);
        const h = w * (1.5 + (1 - k) * 1.3);
        g.globalAlpha = Math.min(1, (1 - k) * 6) * k * 0.52;
        g.drawImage(flameSprite, p.x - w / 2, p.y - h * 0.72, w, h);
      }
      for (const p of embers) {
        const k = p.l / p.m;
        g.globalAlpha = Math.min(1, k * 2) * (0.7 + 0.3 * Math.sin(time * 18 + p.ph * 5));
        g.drawImage(emberSprite, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      }
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
    },
    lite() {
      if (sheetCanvas.width > snap.w + 1) {
        sheetCanvas.width = snap.w;
        sheetCanvas.height = snap.h;
      }
    },
    stop() {
      sound.stop(0.8);
      for (const c of [snap.tex, sheetCanvas, charCanvas, holeCanvas]) {
        c.width = 0;
      }
    },
  };
}
