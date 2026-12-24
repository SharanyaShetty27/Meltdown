'use strict';

/* ---------- The writing pad ---------- */
const PLACEHOLDER = 'Dump whatever is stressing you out right now. Nobody will ever read this...';
let textarea;
let textSize = { fs: 22, lh: 35 }; // ta: the live textarea; T: its current type size
const sheetBox = () => {
  const w = sheet.clientWidth;
  const s = w < 480;
  return {
    w,
    h: sheet.clientHeight,
    top: s ? 46 : 60,
    left: s ? 46 : 76,
    right: s ? 16 : 34,
    bottom: 24,
  };
};
let grain;
const getGrain = () => {
  if (grain) {
    return grain;
  }
  grain = makeCanvas(160, 160);
  const g = grain.getContext('2d');
  for (let i = 0; i < 900; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(120,80,40,.05)' : 'rgba(255,255,255,.22)';
    g.fillRect(Math.random() * 160, Math.random() * 160, random(0.6, 2.4), random(0.5, 1.2));
  }
  return grain;
};
/* One painter for both the live pad and the sheet that gets destroyed, so the hand-over is invisible. */
function paintPaper(g, w, h, b, lh, off, holes) {
  const gr = g.createLinearGradient(0, 0, w * 0.4, h);
  gr.addColorStop(0, cssVar('--paper'));
  gr.addColorStop(1, cssVar('--paper2'));
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  g.fillStyle = g.createPattern(getGrain(), 'repeat');
  g.fillRect(0, 0, w, h);
  g.fillStyle = cssVar('--rule');
  for (let y = b.top + lh - off; y < h - 6; y += lh) {
    if (y > b.top - 6 && (holes || y > 0)) {
      g.fillRect(0, Math.round(y) - 3, w, 1);
    }
  }
  g.fillStyle = cssVar('--margin');
  g.fillRect(b.left - 14, 0, 1.5, h);
}
function drawPad() {
  const b = sheetBox();
  const d = pixelRatio();
  if (!b.w || !b.h) {
    return;
  }
  padCanvas.width = Math.round(b.w * d);
  padCanvas.height = Math.round(b.h * d);
  const g = padCanvas.getContext('2d');
  g.scale(d, d);
  paintPaper(g, b.w, b.h, b, textSize.lh, textarea.scrollTop, false);
}
function fitText() {
  // step the handwriting down before the sheet starts to scroll
  const b = sheetBox();
  Object.assign(textarea.style, {
    paddingTop: b.top + 'px',
    paddingLeft: b.left + 'px',
    paddingRight: b.right + 'px',
    paddingBottom: b.bottom + 'px',
  });
  for (const fs of [22, 20, 18, 16]) {
    textSize = { fs, lh: Math.round(fs * 1.6) };
    textarea.style.fontSize = fs + 'px';
    textarea.style.lineHeight = textSize.lh + 'px';
    if (textarea.scrollHeight <= textarea.clientHeight + 1) {
      break;
    }
  }
  drawPad();
}
function freshTextarea() {
  if (textarea) {
    textarea.value = '';
    textarea.remove();
  }
  textarea = document.createElement('textarea');
  textarea.id = 'dump';
  textarea.placeholder = PLACEHOLDER;
  textarea.setAttribute('aria-label', 'Brain dump');
  textarea.spellcheck = false; // some browsers send text to a server to check spelling
  for (const [k, v] of [
    ['autocomplete', 'off'],
    ['autocorrect', 'off'],
    ['data-gramm', 'false'],
    ['data-gramm_editor', 'false'],
    ['data-lt-active', 'false'],
    ['data-1p-ignore', ''],
  ]) {
    textarea.setAttribute(k, v);
  }
  textarea.addEventListener('input', () => {
    fitText();
    hint('');
    setMelt(textarea.value.length);
  });
  textarea.addEventListener('scroll', drawPad, { passive: true });
  sheet.append(textarea);
  fitText();
  setMelt(0);
}
let hintTimer;
const hint = (s) => {
  clearTimeout(hintTimer);
  $('hint').textContent = s;
  if (s) {
    hintTimer = setTimeout(() => hint(''), 3500);
  }
};

/* Ask the browser itself where each line wrapped, so the canvas text matches the textarea exactly. */
function readLines(text, b) {
  const m = document.createElement('div');
  m.id = 'mirror';
  m.style.cssText = `width:${textarea.clientWidth - b.left - b.right}px;font-size:${textSize.fs}px;line-height:${textSize.lh}px`;
  sheet.append(m);
  const out = [];
  const r = document.createRange();
  const paras = text.split('\n').map((p) => {
    const e = document.createElement('div');
    e.textContent = p || '\u200b';
    m.append(e);
    return [p, e];
  });
  for (const [p, e] of paras) {
    if (e.getBoundingClientRect().height < textSize.lh * 1.5) {
      out.push(p);
      continue;
    }
    const n = e.firstChild;
    const top = (i) => {
      r.setStart(n, i);
      r.setEnd(n, i + 1);
      const q = r.getClientRects();
      return q.length ? q[q.length - 1].top : -1e9;
    };
    let i = 0;
    while (i < p.length) {
      // binary search for the first character on the next line
      const y = top(i) + textSize.lh * 0.5;
      let lo = i + 1;
      let hi = p.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        top(mid) > y ? (hi = mid) : (lo = mid + 1);
      }
      out.push(p.slice(i, lo));
      i = lo;
    }
  }
  m.textContent = '';
  m.remove();
  return out;
}

/* Turn the textarea into pixels: { paper, ink, tex = both } plus where it sits on screen. */
function capture() {
  const b = sheetBox();
  const rc = sheet.getBoundingClientRect();
  let lines = readLines(textarea.value, b);
  const maxH = b.h * 2;
  const need = b.top + lines.length * textSize.lh + b.bottom;
  let scroll = textarea.scrollTop;
  if (need > maxH) {
    const cut = Math.ceil((need - maxH) / textSize.lh);
    lines = lines.slice(cut);
    scroll -= cut * textSize.lh;
  } // very long dumps: show the latest part, erase all of it
  const h = Math.max(b.h, b.top + lines.length * textSize.lh + b.bottom);
  const d = pixelRatio();
  scroll = clamp(scroll, 0, h - b.h);
  const paper = makeCanvas(b.w * d, h * d);
  const ink = makeCanvas(b.w * d, h * d);
  const tex = makeCanvas(b.w * d, h * d);
  let g = paper.getContext('2d');
  g.scale(d, d);
  paintPaper(g, b.w, h, b, textSize.lh, 0, true);
  g = ink.getContext('2d');
  g.scale(d, d);
  g.font = `400 ${textSize.fs}px ${getComputedStyle(textarea).fontFamily}`;
  g.fillStyle = cssVar('--pen');
  g.textBaseline = 'alphabetic';
  const mt = g.measureText('Hg');
  const asc = mt.fontBoundingBoxAscent ?? textSize.fs * 0.95;
  const dsc = mt.fontBoundingBoxDescent ?? textSize.fs * 0.35;
  const base = (textSize.lh - asc - dsc) / 2 + asc;
  lines.forEach((s, i) => g.fillText(s, b.left, b.top + i * textSize.lh + base));
  lines.length = 0;
  g = tex.getContext('2d');
  g.drawImage(paper, 0, 0);
  g.drawImage(ink, 0, 0);
  const s = b.h / h; // a sheet longer than the pad pulls back until all of it shows
  return {
    paper,
    ink,
    tex,
    from: { x: rc.left, y: rc.top, w: b.w, h: b.h, scroll, full: h },
    x: rc.left + (b.w * (1 - s)) / 2,
    y: rc.top,
    w: b.w * s,
    h: b.h,
    long: s < 0.995,
  };
}
