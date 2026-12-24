'use strict';

/* ---------- Running a sheet ---------- */
let scene = null;
let frameId = 0;
let lastFrameTime = 0;
let maxScale = 2;
let slowFrames = 0; // cap drops to 1 on machines that can't hold the frame rate
const effectScale = () => Math.min(pixelRatio(), maxScale);
const resizeEffectCanvas = () => {
  viewWidth = innerWidth;
  viewHeight = innerHeight;
  const d = effectScale();
  fxCanvas.width = viewWidth * d;
  fxCanvas.height = viewHeight * d;
  fxContext.setTransform(d, 0, 0, d, 0, 0);
};
const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)');
const setState = (s) => {
  body.dataset.state = s;
  $('skip').hidden = s !== 'run';
  $('done').hidden = s !== 'done';
};
function destroy(mode) {
  if (scene || body.dataset.state !== 'write') {
    return;
  }
  if (!textarea.value.trim()) {
    hint('The sheet is blank. Type something first, then let it go.');
    wickSays(WICK_LINES.empty);
    textarea.focus();
    return;
  }
  hint('');
  Sound.open();
  resizeEffectCanvas();
  const snap = capture();
  freshTextarea(); // from here on the words exist only as pixels
  const kind =
    reducedMotion.matches && !$('full').checked
      ? Fade
      : { shred: Shred, burn: Burn, rain: Rain, toss: Toss }[mode];
  if (kind !== Rain) {
    snap.ink.width = snap.paper.width = 0;
  } else {
    snap.tex.width = 0;
  }
  let zoom = snap.long && kind !== Fade ? 0 : 1;
  let effect = null;
  const wipePixels = () => {
    for (const c of [snap.tex, snap.ink, snap.paper]) {
      c.width = 0;
    }
  };
  scene = {
    get done() {
      return effect?.done;
    },
    pointer: (...a) => effect?.pointer(...a),
    release() {
      effect?.release?.();
    },
    lite() {
      effect?.lite?.();
    },
    step(dt) {
      if (zoom < 1) {
        zoom = Math.min(1, zoom + dt / 0.75);
        return;
      }
      (effect ??= kind(snap)).step(dt);
    },
    draw(g) {
      if (effect) {
        return effect.draw(g);
      }
      const e = ease(zoom);
      const f = snap.from;
      const k = f.w;
      const s = lerp(1, snap.w / k, e);
      const hh = f.full * s;
      g.save();
      g.beginPath();
      g.rect(0, f.y, viewWidth, f.h);
      g.clip();
      for (const c of kind === Rain ? [snap.paper, snap.ink] : [snap.tex]) {
        g.drawImage(c, f.x + (k * (1 - s)) / 2, f.y - lerp(f.scroll, 0, e), k * s, hh);
      }
      g.restore();
    },
    stop() {
      effect?.stop();
      wipePixels();
    },
  };
  scene.draw(fxContext);
  body.dataset.fx = mode;
  setState('run');
  wickSays(WICK_LINES[mode]);
  document.activeElement?.blur();
  lastFrameTime = performance.now();
  frameId = requestAnimationFrame(frame);
}
function frame(now) {
  const ms = now - lastFrameTime;
  const dt = Math.min(ms / 1000, 1 / 15);
  lastFrameTime = now;
  slowFrames = clamp(slowFrames + (ms > 25 ? 1 : -1), 0, 99);
  if (slowFrames > 12 && maxScale > 1) {
    maxScale = 1;
    const d = effectScale();
    fxCanvas.width = viewWidth * d;
    fxCanvas.height = viewHeight * d;
  }
  if (maxScale === 1) {
    scene.lite();
  }
  scene.step(dt);
  const d = effectScale();
  fxContext.setTransform(d, 0, 0, d, 0, 0);
  fxContext.clearRect(0, 0, viewWidth, viewHeight);
  if (scene.done) {
    return finish();
  }
  scene.draw(fxContext);
  frameId = requestAnimationFrame(frame);
}
function finish() {
  if (!scene) {
    return;
  }
  cancelAnimationFrame(frameId);
  scene.stop();
  scene = null;
  fxCanvas.width = fxCanvas.height = 1;
  setState('done');
  Sound.chime();
  $('again').focus({ preventScroll: true });
}

/* ---------- Controls ---------- */
document
  .querySelectorAll('[data-mode]')
  .forEach((b) => b.addEventListener('click', () => destroy(b.dataset.mode)));
$('skip').addEventListener('click', finish);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && scene) {
    finish();
  }
});
$('again').addEventListener('click', () => {
  setState('write');
  wickSays(WICK_LINES.again, 2.2);
  fitText();
  textarea.focus({ preventScroll: true });
});
fxCanvas.addEventListener('pointerdown', (e) => scene?.pointer(e.clientX, e.clientY, false));
fxCanvas.addEventListener('pointermove', (e) => {
  if (e.buttons) {
    scene?.pointer(e.clientX, e.clientY, true);
  }
});
for (const e of ['pointerup', 'pointercancel']) {
  addEventListener(e, () => scene?.release());
}
const setButtonLabel = (b, s) => {
  b.querySelector('.word').textContent = s;
  b.setAttribute('aria-label', s);
  b.title = s;
};
const setDesk = (v) => {
  root.dataset.desk = v;
  setButtonLabel($('desk'), v === 'dark' ? 'Warm paper' : 'Dark desk');
  if (textarea) {
    drawPad();
  }
};
$('desk').addEventListener('click', () => setDesk(root.dataset.desk === 'dark' ? 'light' : 'dark'));
const setMute = (m) => {
  Sound.mute(m);
  setButtonLabel($('mute'), m ? 'Unmute' : 'Mute');
  $('waves').style.display = m ? 'none' : '';
  $('cross').style.display = m ? '' : 'none';
};
$('mute').removeAttribute('aria-pressed');
$('mute').addEventListener('click', () => setMute(!Sound.muted));
$('noteT').addEventListener('click', () => {
  const o = $('noteB').hidden;
  $('noteB').hidden = !o;
  $('note').classList.toggle('shut', !o);
  $('noteT').setAttribute('aria-expanded', o);
  if (body.dataset.state === 'write') {
    fitText();
  }
  if (o) {
    $('step').focus();
  }
});
$('copy').addEventListener('click', async () => {
  const s = $('step');
  const say = (m) => {
    $('noteS').textContent = m;
    setTimeout(
      () => ($('noteS').textContent = 'Survives the shredder, not closing the tab.'),
      2500,
    );
  };
  if (!s.value.trim()) {
    return s.focus();
  }
  try {
    await navigator.clipboard.writeText(s.value);
    say('Copied.');
  } catch {
    s.select();
    say('Selected. Press Ctrl or Cmd + C.');
  }
});
const showMotionOption = () => {
  $('calm').hidden = !reducedMotion.matches;
};
reducedMotion.addEventListener?.('change', showMotionOption);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    Sound.pause(true);
  } else {
    Sound.pause(false);
    lastFrameTime = performance.now();
  }
});
/* Leaving the page wipes it, so Back can't bring the words up again from the browser's page cache. */
addEventListener('pagehide', () => {
  if (scene) {
    finish();
  }
  $('step').value = '';
  freshTextarea();
});
const resizeWatcher = new ResizeObserver(() => {
  if (body.dataset.state === 'write') {
    fitText();
  }
});

setDesk(
  (root.dataset.theme || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light')) ===
    'dark'
    ? 'dark'
    : 'light',
);
setMute(false);
showMotionOption();
freshTextarea();
$('step').value = '';
resizeWatcher.observe(sheet);
document.fonts?.ready.then(() => {
  if (body.dataset.state === 'write') {
    fitText();
  }
});
textarea.focus({ preventScroll: true });
setTimeout(wickSaysHello, 700);
