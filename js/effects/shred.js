'use strict';

/* ---------- Mode 1: cross-cut shredder ---------- */
function Shred(snap) {
  const stripCount = 18;
  const sound = Sound.shredder();
  const texScale = snap.tex.width / snap.w;
  const stripWidth = snap.w / stripCount;
  const slotY = Math.round(viewHeight * 0.44);
  const exitY = slotY + 82;
  const machineDepth = 50;
  const floorY = viewHeight - 4;
  const machineWidth = Math.min(snap.w + 110, viewWidth - 6);
  const machineLeft = snap.x + snap.w / 2 - machineWidth / 2;
  const spare = (machineWidth - snap.w) / 2; // less room beside the paper on phones
  const lip = Math.min(14, spare - 6);
  const slope = clamp(spare - 20, 2, 18);
  const feedTime = clamp(snap.h / 170, 2.8, 4.2);
  const speed = (snap.h + machineDepth) / feedTime;
  const pieces = [];
  const dust = [];
  const columnWidth = 22;
  const pileHeights = new Float32Array(Math.ceil(viewWidth / columnWidth) + 2);
  const pileHeight = Math.min(300, viewHeight - exitY);
  const pile = makeCanvas(viewWidth * pixelRatio(), pileHeight * pixelRatio());
  const pileContext = pile.getContext('2d');
  pileContext.scale(pixelRatio(), pixelRatio());
  pileContext.translate(0, -(viewHeight - pileHeight));
  for (let i = 0; i < stripCount; i++) {
    for (let a = 0; a < snap.h;) {
      let L = random(80, 150);
      if (snap.h - a - L < 45) {
        L = snap.h - a;
      }
      pieces.push({ i, a, L, st: 0, ph: random(0, TAU), bend: random(-1, 1) });
      a += L;
    }
  }
  let time = 0;
  let fed = 0;
  let tail = 0;
  let motor = 0;
  let settled = 0;
  let wobble = 0;
  const shadow = makeShadow(snap.w, snap.h);
  // Draw one ribbon as short textured slices along a curve. Angle 0 hangs straight down.
  const ribbon = (g, f, x, y, ang, curl, len, fromTop) => {
    const n = Math.max(3, Math.round(len / 13));
    const sl = len / n;
    const sy = snap.h - f.a - len;
    const pts = [];
    let px = 0;
    let py = 0;
    let ax = 0;
    let ay = 0;
    for (let k = 0; k < n; k++) {
      const a = ang + curl * ((k + 0.5) / n - (fromTop ? 0 : 0.5));
      pts.push([px, py, a]);
      ax += px;
      ay += py;
      px += Math.sin(a) * sl;
      py += Math.cos(a) * sl;
    }
    ax = fromTop ? 0 : (ax + px) / (n + 1);
    ay = fromTop ? 0 : (ay + py) / (n + 1);
    pts.forEach(([qx, qy, a], k) => {
      g.save();
      g.translate(x + qx - ax, y + qy - ay);
      g.rotate(-a);
      g.drawImage(
        snap.tex,
        f.i * stripWidth * texScale,
        Math.max(0, (sy + k * sl) * texScale),
        stripWidth * texScale,
        sl * texScale,
        -stripWidth / 2 + 0.5,
        0,
        stripWidth - 1,
        sl + 0.9,
      );
      g.fillStyle = `rgba(60,35,15,${(0.05 + 0.2 * Math.abs(curl) * (0.5 + 0.5 * Math.sin(f.ph + k * 0.8))).toFixed(3)})`;
      g.fillRect(-stripWidth / 2 + 0.5, 0, stripWidth - 1, sl + 0.9);
      g.restore();
    });
  };
  const stripX = (i) => snap.x + (i + 0.5) * stripWidth;
  return {
    done: false,
    pointer(x, y) {
      for (const f of pieces) {
        if (f.st === 2) {
          const dx = f.x - x;
          const dy = f.y - y;
          const q = Math.hypot(dx, dy);
          if (q < 130) {
            f.vx += (dx / (q + 8)) * 220;
            f.vy -= 140;
            f.va += random(-4, 4);
          }
        }
      }
    },
    step(dt) {
      time += dt;
      const feeding = time > 0.9 && fed < snap.h + machineDepth;
      motor += ((time > 0.25 && tail < 0.7 ? 1 : 0) - motor) * Math.min(1, dt * 5);
      if (feeding) {
        fed += speed * dt * (0.86 + 0.24 * Math.sin(time * 9) * Math.sin(time * 3.1) + 0.1);
        if (Math.random() < dt * 20) {
          Sound.crunch();
        }
        if (dust.length < 90) {
          dust.push({
            x: snap.x + Math.random() * snap.w,
            y: exitY,
            vx: random(-30, 30),
            vy: random(20, 120),
            r: random(1, 2.4),
            l: random(0.6, 1.4),
          });
        }
      } else if (fed > 0) {
        tail += dt;
      }
      sound.set(motor, feeding ? 1 : 0);
      wobble = feeding ? Math.sin(time * 90) * 0.7 : 0;
      const out = fed - machineDepth;
      for (const f of pieces) {
        if (f.st === 0 && out > f.a) {
          f.st = 1;
        }
        if (f.st === 1 && out >= f.a + f.L) {
          f.st = 2;
          f.ang = Math.sin(time * 5 + f.i) * 0.09 + (f.i - 8.5) * 0.012;
          f.x = stripX(f.i);
          f.y = exitY + f.L / 2;
          f.vx = (f.i - 8.5) * 5 + random(-34, 34);
          f.vy = speed;
          f.va = random(-1.6, 1.6);
          f.curl = f.bend * 0.35;
          f.age = 0;
        }
        if (f.st === 2) {
          f.age += dt;
          f.vy += (760 - f.vy * 1.75) * dt;
          f.vx += (Math.sin(f.age * 6 + f.ph) * 320 - f.vx * 1.3) * dt;
          f.va += (Math.cos(f.age * 5 + f.ph) * 7 - f.va * 1.2) * dt;
          f.x = clamp(f.x + f.vx * dt, 14, viewWidth - 14);
          f.y += f.vy * dt;
          f.ang += f.va * dt;
          f.curl += (f.bend * 1.5 - f.curl) * dt * 2.2;
          const c = (f.x / columnWidth) | 0;
          if (f.y > floorY - pileHeights[c] - 8) {
            f.st = 3;
            f.s = 0;
            f.a0 = f.ang;
            const k = Math.round(f.ang / Math.PI - 0.5) + 0.5;
            f.a1 = k * Math.PI + random(-0.38, 0.38);
            f.y0 = f.y;
            f.y1 = floorY - pileHeights[c] - random(5, 9);
            for (let j = -3; j <= 3; j++) {
              if (pileHeights[c + j] !== undefined) {
                pileHeights[c + j] = Math.min(
                  pileHeights[c + j] + 5.2 * (1 - Math.abs(j) / 4.5),
                  pileHeight - 70,
                );
              }
            }
          }
        }
        if (f.st === 3) {
          f.s += dt / 0.3;
          const e = ease(f.s);
          f.ang = lerp(f.a0, f.a1, e);
          f.y = lerp(f.y0, f.y1, e);
          if (f.s >= 1) {
            f.st = 4;
            settled++;
            ribbon(pileContext, f, f.x, f.y, f.ang, f.curl, f.L, false);
          }
        }
      }
      for (const p of dust) {
        p.l -= dt;
        p.vy += 260 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      if (settled === pieces.length && !this.end) {
        this.end = time + 0.7;
      }
      if (this.end && time > this.end + 1.1) {
        this.done = true;
      }
    },
    draw(g) {
      const slideIn = ease(time / 0.7);
      const fade = this.end ? 1 - ease((time - this.end) / 1.1) : 1;
      const machineY = slotY + (1 - slideIn) * (viewHeight - slotY + 140) + wobble;
      const top = lerp(snap.y, slotY - snap.h, slideIn) + fed;
      if (time < 0.7) {
        g.globalAlpha = 1 - slideIn;
        g.drawImage(shadow.c, snap.x - shadow.m, lerp(snap.y, slotY - snap.h, slideIn) - shadow.m);
        g.globalAlpha = 1;
      }
      g.globalAlpha = fade;
      g.drawImage(pile, 0, viewHeight - pileHeight + (1 - fade) * 14, viewWidth, pileHeight);
      g.save();
      g.beginPath();
      g.rect(0, exitY - 6, viewWidth, viewHeight);
      g.clip();
      for (const f of pieces) {
        if (f.st === 1) {
          const len = Math.min(f.L, fed - machineDepth - f.a);
          if (len > 1) {
            ribbon(
              g,
              f,
              stripX(f.i),
              exitY - 2,
              Math.sin(time * 5 + f.i) * 0.09 + (f.i - 8.5) * 0.012,
              (f.bend * 0.35 * len) / f.L,
              len,
              true,
            );
          }
        } else if (f.st === 2 || f.st === 3) {
          ribbon(g, f, f.x, f.y, f.ang, f.curl, f.L, false);
        }
      }
      g.fillStyle = cssVar('--paper');
      for (const p of dust) {
        if (p.l > 0) {
          g.globalAlpha = Math.min(1, p.l * 2) * fade;
          g.fillRect(p.x, p.y, p.r, p.r);
        }
      }
      g.restore();
      g.globalAlpha = fade;
      // machine: top plate, paper going in, then the front
      const metal = g.createLinearGradient(machineLeft, 0, machineLeft + machineWidth, 0);
      [
        [0, '#7d8288'],
        [0.12, '#d9dde0'],
        [0.35, '#b4babf'],
        [0.6, '#eceff0'],
        [0.85, '#a9afb5'],
        [1, '#6d7278'],
      ].forEach((c) => metal.addColorStop(...c));
      g.fillStyle = metal;
      g.beginPath();
      g.moveTo(machineLeft + slope, machineY - 15);
      g.lineTo(machineLeft + machineWidth - slope, machineY - 15);
      g.lineTo(machineLeft + machineWidth, machineY + 14);
      g.lineTo(machineLeft, machineY + 14);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.35)';
      g.fillRect(machineLeft + slope, machineY - 15, machineWidth - slope * 2, 1.5);
      g.fillStyle = '#17191b';
      g.beginPath();
      g.roundRect(snap.x - lip, machineY - 5, snap.w + lip * 2, 9, 4.5);
      g.fill();
      if (top < slotY) {
        g.save();
        g.beginPath();
        g.rect(0, -10, viewWidth, (time < 0.7 ? viewHeight : machineY) + 10);
        g.clip();
        g.drawImage(snap.tex, snap.x, top, snap.w, snap.h);
        if (slideIn >= 1) {
          const q = g.createLinearGradient(0, machineY - 26, 0, machineY);
          q.addColorStop(0, 'rgba(30,20,10,0)');
          q.addColorStop(1, 'rgba(30,20,10,.38)');
          g.fillStyle = q;
          g.fillRect(snap.x, Math.max(top, machineY - 26), snap.w, 26);
        }
        g.restore();
      }
      g.fillStyle = '#4b4f54';
      g.fillRect(snap.x - 10, machineY, snap.w + 20, 3);
      g.fillStyle = metal;
      g.beginPath();
      g.roundRect(machineLeft, machineY + 12, machineWidth, 70, [3, 3, 14, 14]);
      g.fill();
      const v = g.createLinearGradient(0, machineY + 12, 0, machineY + 82);
      v.addColorStop(0, 'rgba(255,255,255,.4)');
      v.addColorStop(0.12, 'rgba(255,255,255,0)');
      v.addColorStop(0.6, 'rgba(0,0,0,.05)');
      v.addColorStop(1, 'rgba(0,0,0,.42)');
      g.fillStyle = v;
      g.beginPath();
      g.roundRect(machineLeft, machineY + 12, machineWidth, 70, [3, 3, 14, 14]);
      g.fill();
      g.fillStyle = 'rgba(20,22,25,.5)';
      for (let k = 0; k < 7; k++) {
        g.beginPath();
        g.roundRect(machineLeft + 26 + k * 9, machineY + 34, 3.5, 22, 2);
        g.fill();
      }
      g.fillStyle = '#1b1d20';
      g.beginPath();
      g.roundRect(snap.x - 8, machineY + 74, snap.w + 16, 8, 3);
      g.fill();
      g.fillStyle = '#2b2e32';
      g.beginPath();
      g.arc(machineLeft + machineWidth - 34, machineY + 45, 11, 0, TAU);
      g.fill();
      g.fillStyle = motor > 0.5 && !this.end ? '#59d97c' : '#7a3b34';
      g.beginPath();
      g.arc(machineLeft + machineWidth - 34, machineY + 45, 4.5, 0, TAU);
      g.fill();
      g.globalAlpha = 1;
    },
    stop() {
      sound.stop();
      snap.tex.width = pile.width = 0;
      pieces.length = 0;
    },
  };
}
