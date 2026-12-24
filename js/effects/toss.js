'use strict';

/* ---------- Mode 4: crumple and throw. A small 3D mesh folds into a ball, then plain projectile physics. ---------- */
function Toss(snap) {
  const texScale = snap.tex.width / snap.w;
  const meshCols = 12;
  const meshRows = clamp(Math.round((meshCols * snap.h) / snap.w), 9, 18);
  const ballRadius = clamp(Math.min(snap.w, snap.h) * 0.13, 36, 60);
  const centreX = snap.x + snap.w / 2;
  const centreY = snap.y + snap.h / 2;
  const GRAVITY = 1500;
  const vertices = [];
  const triangles = [];
  const n1 = valueNoise(5);
  const n2 = valueNoise(5);
  const shadow = makeShadow(snap.w, snap.h);
  const backColour = hexToRgb(cssVar('--paper2'))
    .map((v) => (v * 0.93) | 0)
    .join();
  const inkColour = cssVar('--ink');
  for (let j = 0; j <= meshRows; j++) {
    for (let i = 0; i <= meshCols; i++) {
      const ju = i && i < meshCols ? random(-0.3, 0.3) : 0;
      const jv = j && j < meshRows ? random(-0.3, 0.3) : 0;
      const u = (i + ju) / meshCols;
      const v = (j + jv) / meshRows;
      const a = u * 2 - 1;
      const b = v * 2 - 1;
      const q = Math.min(1, Math.hypot(a, b) / 1.42);
      const th = Math.atan2(b, a) + (n1(u, v) - 0.5) * 1.6;
      const ph = q * Math.PI * 0.96;
      const rr = ballRadius * random(0.8, 1.08);
      vertices.push({
        u: u * snap.w * texScale,
        v: v * snap.h * texScale,
        x: (u - 0.5) * snap.w,
        y: (v - 0.5) * snap.h,
        q,
        cz: (n2(u, v) - 0.5) * 2 + random(-0.45, 0.45),
        X: Math.sin(ph) * Math.cos(th) * rr,
        Y: Math.sin(ph) * Math.sin(th) * rr,
        Z: Math.cos(ph) * rr,
        sx: 0,
        sy: 0,
        sz: 0,
      });
    }
  }
  for (let j = 0; j < meshRows; j++) {
    for (let i = 0; i < meshCols; i++) {
      const a = j * (meshCols + 1) + i;
      const b = a + 1;
      const c = a + meshCols + 1;
      const e = c + 1;
      (i + j) % 2 ? triangles.push([a, b, c], [b, e, c]) : triangles.push([a, b, e], [a, e, c]);
    }
  }
  const FLAT_LIGHT = 0.77;
  const drawMesh = (g, k) => {
    // k: 0 = flat sheet, 1 = ball
    for (const p of vertices) {
      const e = ease(clamp(k * 1.7 - (1 - p.q) * 0.7, 0, 1));
      const w = p.cz * Math.sin(Math.min(1, k * 1.15) * Math.PI) * snap.w * 0.1;
      p.sx = lerp(p.x, p.X, e) + w * 0.35;
      p.sy = lerp(p.y, p.Y, e) + w * 0.25;
      p.sz = lerp(0, p.Z, e) + w;
    }
    triangles.sort(
      (a, b) =>
        vertices[a[0]].sz +
        vertices[a[1]].sz +
        vertices[a[2]].sz -
        vertices[b[0]].sz -
        vertices[b[1]].sz -
        vertices[b[2]].sz,
    );
    for (const f of triangles) {
      const A = vertices[f[0]];
      const B = vertices[f[1]];
      const C = vertices[f[2]];
      const ux = B.sx - A.sx;
      const uy = B.sy - A.sy;
      const uz = B.sz - A.sz;
      const vx = C.sx - A.sx;
      const vy = C.sy - A.sy;
      const vz = C.sz - A.sz;
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      const front = nz > 0;
      const s = ((front ? 1 : -1) * (nx * -0.42 + ny * -0.48 + nz * FLAT_LIGHT)) / l;
      const mx = (A.sx + B.sx + C.sx) / 3;
      const my = (A.sy + B.sy + C.sy) / 3;
      g.save();
      g.beginPath();
      for (const p of [A, B, C]) {
        const ex = p.sx - mx;
        const ey = p.sy - my;
        const h = 1 + 0.8 / (Math.hypot(ex, ey) + 0.1);
        g.lineTo(mx + ex * h, my + ey * h);
      }
      g.closePath();
      if (front) {
        g.clip();
        const du1 = B.u - A.u;
        const dv1 = B.v - A.v;
        const du2 = C.u - A.u;
        const dv2 = C.v - A.v;
        const D = du1 * dv2 - du2 * dv1;
        const a = (ux * dv2 - vx * dv1) / D;
        const b = (uy * dv2 - vy * dv1) / D;
        const c = (vx * du1 - ux * du2) / D;
        const e = (vy * du1 - uy * du2) / D;
        g.save();
        g.transform(a, b, c, e, A.sx - a * A.u - c * A.v, A.sy - b * A.u - e * A.v);
        const u0 = Math.max(0, Math.min(A.u, B.u, C.u) - 3);
        const v0 = Math.max(0, Math.min(A.v, B.v, C.v) - 3);
        const uw = Math.min(snap.tex.width, Math.max(A.u, B.u, C.u) + 3) - u0;
        const vh = Math.min(snap.tex.height, Math.max(A.v, B.v, C.v) + 3) - v0;
        g.drawImage(snap.tex, u0, v0, uw, vh, u0, v0, uw, vh);
        g.restore();
      } else {
        g.fillStyle = `rgb(${backColour})`;
        g.fill();
      }
      const m = (FLAT_LIGHT - s) * Math.min(1, k * 5);
      g.fillStyle =
        m > 0
          ? `rgba(58,34,16,${Math.min(0.62, m * 0.6).toFixed(3)})`
          : `rgba(255,255,255,${Math.min(0.4, -m * 1.3).toFixed(3)})`;
      g.beginPath();
      g.moveTo(A.sx, A.sy);
      g.lineTo(B.sx, B.sy);
      g.lineTo(C.sx, C.sy);
      g.fill();
      g.restore();
    }
  };
  const SQUEEZE_TIMES = [0.2, 0.62, 1.02, 1.4];
  const SQUEEZE_LEVELS = [0.3, 0.58, 0.82, 1];
  const crumpleLevel = () => {
    let k = 0;
    SQUEEZE_TIMES.forEach((a, i) => {
      k += (SQUEEZE_LEVELS[i] - (SQUEEZE_LEVELS[i - 1] || 0)) * ease((time - a) / 0.26);
    });
    return k;
  };
  const binWidth = ballRadius * 2 + 46;
  const binHeight = binWidth * 1.12;
  const binX = Math.min(
    viewWidth - binWidth / 2 - 14,
    snap.x + snap.w + Math.min(100, binWidth * 0.7),
  );
  const floorY = viewHeight - 12;
  const rimY = floorY - binHeight;
  const ball = { x: centreX, y: centreY, vx: 0, vy: 0, a: 0, va: 0 };
  let time = 0;
  let squeezesDone = 0;
  let ph = 'crumple';
  let ballSprite = null;
  let holdTime = 0;
  let held = null;
  let airTime = 0;
  let restTime = 0;
  let willLand = false;
  let binShake = 0;
  let landedAt = 0;
  const bakeBall = () => {
    const m = ballRadius * 2 + 30;
    const q = pixelRatio();
    ballSprite = makeCanvas(m * q, m * q);
    const g = ballSprite.getContext('2d');
    g.scale(q, q);
    g.translate(m / 2, m / 2);
    drawMesh(g, 1);
    g.globalCompositeOperation = 'source-atop';
    const o = g.createRadialGradient(
      -ballRadius * 0.35,
      -ballRadius * 0.4,
      ballRadius * 0.2,
      0,
      0,
      ballRadius * 1.15,
    );
    o.addColorStop(0, 'rgba(255,255,255,.18)');
    o.addColorStop(0.55, 'rgba(60,35,15,0)');
    o.addColorStop(1, 'rgba(50,28,12,.42)');
    g.fillStyle = o;
    g.fillRect(-m, -m, m * 2, m * 2);
    snap.tex.width = 0;
  };
  const throwAtBin = () => {
    const top = Math.max(ballRadius + 8, Math.min(ball.y, rimY) - 130);
    const up = Math.max(20, ball.y - top);
    const vy = Math.sqrt(2 * GRAVITY * up);
    const time = vy / GRAVITY + Math.sqrt((2 * (rimY - ball.y + up)) / GRAVITY);
    ball.vy = -vy;
    ball.vx = (binX - ball.x) / time;
    ball.va = ball.vx > 0 ? 7 : -7;
    ph = 'fly';
    willLand = true;
    airTime = restTime = 0;
    Sound.crinkle(0.35);
  };
  return {
    done: false,
    pointer(x, y, move) {
      if (ph !== 'hold' && ph !== 'fly') {
        return;
      }
      if (held) {
        held.x = x;
        held.y = y;
        return;
      }
      if (!move) {
        if (Math.hypot(x - ball.x, y - ball.y) < ballRadius * 1.9) {
          held = { x, y };
          ph = 'fly';
          willLand = false;
        } else if (ph === 'hold') {
          throwAtBin();
        }
      }
    },
    release() {
      if (!held) {
        return;
      }
      held = null;
      const v = Math.hypot(ball.vx, ball.vy);
      if (v < 160) {
        return throwAtBin();
      }
      const k = Math.min(1, 2300 / v);
      ball.vx *= k;
      ball.vy *= k;
      ball.va = ball.vx / 70;
      airTime = restTime = 0;
    },
    step(dt) {
      time += dt;
      while (squeezesDone < SQUEEZE_TIMES.length && time > SQUEEZE_TIMES[squeezesDone]) {
        Sound.crinkle(1);
        squeezesDone++;
      }
      if (ph === 'crumple' && time > 1.75) {
        bakeBall();
        ph = 'hold';
      }
      if (ph === 'hold') {
        holdTime += dt;
        ball.y = centreY + Math.sin(holdTime * 4) * 5;
        ball.a = Math.sin(holdTime * 3) * 0.12;
        if (holdTime > 1.7) {
          throwAtBin();
        }
      }
      if (ph === 'fly' && held) {
        const nx = lerp(ball.x, held.x, Math.min(1, dt * 28));
        const ny = lerp(ball.y, held.y, Math.min(1, dt * 28));
        ball.vx = lerp(ball.vx, (nx - ball.x) / dt, 0.4);
        ball.vy = lerp(ball.vy, (ny - ball.y) / dt, 0.4);
        ball.x = nx;
        ball.y = ny;
      } else if (ph === 'fly') {
        for (let i = 0; i < 4 && ph === 'fly'; i++) {
          const h = dt / 4;
          const oy = ball.y;
          airTime += h;
          ball.vy += GRAVITY * h;
          ball.x += ball.vx * h;
          ball.y += ball.vy * h;
          ball.a += ball.va * h;
          if (
            oy <= rimY &&
            ball.y > rimY &&
            Math.abs(ball.x - binX) < binWidth / 2 - ballRadius * 0.35
          ) {
            ph = 'in';
            binShake = 1;
            ball.vx = 0;
            Sound.thud();
            Sound.crinkle(0.5);
            landedAt = time + 1;
            break;
          }
          if (willLand) {
            continue;
          }
          if (ball.x < ballRadius || ball.x > viewWidth - ballRadius) {
            ball.x = clamp(ball.x, ballRadius, viewWidth - ballRadius);
            ball.vx *= -0.6;
            Sound.thud(0.3);
          }
          const gap = ball.x - binX;
          if (ball.y > rimY && Math.abs(gap) < binWidth / 2 + ballRadius * 0.7) {
            const s = gap < 0 ? -1 : 1;
            ball.x = binX + s * (binWidth / 2 + ballRadius * 0.7);
            if (ball.vx * s < 0) {
              ball.vx *= -0.5;
              binShake = 0.6;
              Sound.thud(0.4);
            }
          }
          if (ball.y > floorY - ballRadius * 0.9) {
            ball.y = floorY - ballRadius * 0.9;
            if (ball.vy > 120) {
              Sound.thud(Math.min(0.5, ball.vy / 2400));
            }
            ball.vy *= -0.42;
            ball.vx *= 0.78;
            ball.va = ball.vx / ballRadius;
            if (Math.hypot(ball.vx, ball.vy) < 90) {
              restTime += h;
            }
          }
          if (restTime > 0.12 || airTime > 5) {
            throwAtBin();
          }
        }
      }
      if (ph === 'in') {
        ball.vy = Math.min(ball.vy, 700);
        ball.y = Math.min(ball.y + ball.vy * dt, rimY + binHeight * 0.6);
        ball.x += (binX - ball.x) * Math.min(1, dt * 12);
        binShake = Math.max(0, binShake - dt * 1.6);
      } else {
        binShake = Math.max(0, binShake - dt * 2);
      }
      if (landedAt && time > landedAt + 0.7) {
        this.done = true;
      }
    },
    draw(g) {
      const inn = ease((time - 1) / 0.6);
      const fade = landedAt ? 1 - ease((time - landedAt) / 0.7) : 1;
      const by = (1 - inn) * (binHeight + 40);
      if (time < 0.4) {
        g.globalAlpha = 1 - ease(time / 0.4);
        g.drawImage(shadow.c, snap.x - shadow.m, snap.y - shadow.m);
      }
      g.globalAlpha = fade;
      g.save();
      g.translate(binX, floorY + by);
      g.rotate(Math.sin(time * 42) * binShake * 0.05);
      g.fillStyle = 'rgba(40,18,8,.22)';
      g.beginPath();
      g.ellipse(0, 0, binWidth * 0.5, 9, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#1d242b';
      g.beginPath();
      g.ellipse(0, -binHeight, binWidth / 2, binWidth * 0.13, 0, 0, TAU);
      g.fill();
      g.restore();
      if (ph === 'crumple') {
        g.save();
        g.translate(centreX, centreY);
        const k = crumpleLevel();
        if (k < 0.002) {
          g.drawImage(snap.tex, -snap.w / 2, -snap.h / 2, snap.w, snap.h);
        } else {
          drawMesh(g, k);
        }
        g.restore();
      } else if (ballSprite) {
        const m = ballRadius * 2 + 30;
        const up = clamp((floorY - ball.y) / viewHeight, 0, 1);
        if (ph !== 'in') {
          g.globalAlpha = 0.26 * (1 - up) * fade;
          g.fillStyle = '#2a120a';
          g.beginPath();
          g.ellipse(ball.x, floorY, ballRadius * (1 + up * 0.5), 7, 0, 0, TAU);
          g.fill();
          g.globalAlpha = 1;
        }
        if (ph !== 'in' || ball.y < rimY + binHeight * 0.55) {
          g.save();
          g.translate(ball.x, ball.y);
          g.rotate(ball.a);
          g.drawImage(ballSprite, -m / 2, -m / 2, m, m);
          g.restore();
        }
        if (ph === 'hold') {
          g.globalAlpha = ease(holdTime / 0.3);
          g.fillStyle = inkColour;
          g.font = '600 17px Figtree,system-ui,sans-serif';
          g.textAlign = 'center';
          g.fillText('Flick it at the bin, or just watch', centreX, centreY + ballRadius + 44);
        }
      }
      g.globalAlpha = fade;
      g.save();
      g.translate(binX, floorY + by);
      g.rotate(Math.sin(time * 42) * binShake * 0.05);
      const side = (q) => {
        g.beginPath();
        g.moveTo(-binWidth / 2, -binHeight);
        g.ellipse(0, -binHeight, binWidth / 2, binWidth * 0.13, 0, Math.PI, 0, true);
        g.lineTo(binWidth * 0.37, -6);
        g.ellipse(0, -6, binWidth * 0.37, 8, 0, 0, Math.PI);
        g.closePath();
      };
      const bg = g.createLinearGradient(-binWidth / 2, 0, binWidth / 2, 0);
      [
        [0, '#4d5b69'],
        [0.3, '#8496a8'],
        [0.55, '#64768a'],
        [1, '#36424e'],
      ].forEach((c) => bg.addColorStop(...c));
      side();
      g.fillStyle = bg;
      g.fill();
      g.save();
      side();
      g.clip();
      g.strokeStyle = 'rgba(20,28,36,.28)';
      g.lineWidth = 3;
      for (let i = -4; i <= 4; i++) {
        g.beginPath();
        g.moveTo(i * binWidth * 0.11, -binHeight);
        g.lineTo(i * binWidth * 0.082, 4);
        g.stroke();
      }
      g.restore();
      g.strokeStyle = '#b9c6d2';
      g.lineWidth = 4;
      g.beginPath();
      g.ellipse(0, -binHeight, binWidth / 2, binWidth * 0.13, 0, 0, Math.PI);
      g.stroke();
      g.restore();
      g.globalAlpha = 1;
    },
    stop() {
      snap.tex.width = 0;
      if (ballSprite) {
        ballSprite.width = 0;
      }
    },
  };
}
