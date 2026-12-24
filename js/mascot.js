'use strict';

/* ---------- Wick ---------- */
const WICK_SVG = `<svg viewBox="0 -20 120 172">
<ellipse class="pud" cx="60" cy="141" rx="40" ry="8" fill="#a92f18"/>
<g class="bod">
<path d="M60 60V46" stroke="#3a1a10" stroke-width="4" stroke-linecap="round"/>
<g class="flame">
<path d="M60 2c15 18 19 25 19 34a19 19 0 0 1-38 0C41 27 50 19 60 2z" fill="#ff9d1f"/>
<path d="M60 23c7 9 10 12 10 18a10 10 0 0 1-20 0c0-6 4-9 10-18z" fill="#ffe27a"/>
</g>
<path d="M28 112q-13-3-14-15" stroke="#c23c20" stroke-width="7" stroke-linecap="round" fill="none"/>
<path class="arm" d="M92 112q13-3 14-15" stroke="#c23c20" stroke-width="7" stroke-linecap="round" fill="none"/>
<path d="M28 66q0-9 32-9t32 9v68q0 9-32 9t-32-9z" fill="#dd4a2b"/>
<path d="M78 59q14 2 14 7v68q0 6-14 8z" fill="#b93819"/>
<path d="M28 66q0-9 32-9t32 9v17q0 6-5 6t-5-6v-4q0-5-5-5t-5 5v1q0 5-5 5t-5-5q0-5-6-5t-6 5v13q0 6-6 6t-6-6V81q0-4-3-4t-3 4z" fill="#ff8157"/>
<ellipse cx="60" cy="65" rx="25" ry="4.500" fill="#ffab86"/>
<g class="open" fill="#2e0f08">
<circle cx="49" cy="103" r="5.500"/>
<circle cx="71" cy="103" r="5.500"/>
<circle cx="51" cy="101" r="1.900" fill="#fff"/>
<circle cx="73" cy="101" r="1.900" fill="#fff"/>
</g>
<path class="shut" d="M43 102q6 6 12 0M65 102q6 6 12 0" stroke="#2e0f08" stroke-width="3.500" stroke-linecap="round" fill="none"/>
<path class="smile" d="M54 115q6 6 12 0" stroke="#2e0f08" stroke-width="3.500" stroke-linecap="round" fill="none"/>
<ellipse class="oh" cx="60" cy="118" rx="4.500" ry="5.500" fill="#2e0f08"/>
<ellipse cx="40" cy="113" rx="5" ry="3" fill="#ff8157"/>
<ellipse cx="80" cy="113" rx="5" ry="3" fill="#ff8157"/>
<path class="sweat" d="M99 66c5 7 6 9 6 12a6 6 0 0 1-12 0c0-3 1-5 6-12z" fill="#8fd0ff"/>
<g class="umb">
<path d="M107 98V-6" stroke="#3a1a10" stroke-width="4" stroke-linecap="round"/>
<path d="M6 10Q14-19 62-19t56 29q-9-7-19 0-9-7-19 0-9-7-18 0-9-7-19 0-9-7-19 0-9-7-18 0z" fill="#2f7fc4"/>
</g>
</g>
</svg>`;
$('wick').innerHTML = $('ring').innerHTML = WICK_SVG;
let saidKeepGoing = false;
const setMelt = (n) => {
  root.style.setProperty('--melt', Math.min(1, n / 500).toFixed(3));
  $('wick').classList.toggle('hot', n > 220);
  if (n > 220 && !saidKeepGoing) {
    saidKeepGoing = true;
    wickSays('Keep going. Let it all out.');
  }
  if (n === 0) {
    saidKeepGoing = false;
  }
};

/* ---------- What Wick says ---------- */
const WICK_LINES = {
  shred: 'Snip, snip, snip!',
  burn: 'Ooh, my favourite.',
  rain: 'Good thing I packed this.',
  toss: 'Aim for the bin!',
  again: 'Ready when you are.',
  empty: "There's nothing here yet.",
  poke: [
    'Hi again!',
    "I promise I can't read.",
    'You are doing fine.',
    'Careful, I am hot stuff.',
    'One thing at a time.',
  ],
};
let bubbleTimer;
let pokes = 0;
function wickSays(line, seconds = 3) {
  clearTimeout(bubbleTimer);
  $('bubble').textContent = line;
  $('bubble').classList.add('show');
  bubbleTimer = setTimeout(() => $('bubble').classList.remove('show'), seconds * 1000);
}
function wickWaves() {
  $('wick').classList.remove('greet');
  void $('wick').offsetWidth; // restarts the animation
  $('wick').classList.add('greet');
}
function wickSaysHello() {
  if (body.dataset.state !== 'write') {
    return; // already busy with a sheet
  }
  wickWaves();
  wickSays("Hi, I'm Wick!", 2.6);
  bubbleTimer = setTimeout(() => wickSays("Write it all down. I won't peek.", 3.4), 2700);
}
$('wick').addEventListener('click', () => {
  wickWaves();
  wickSays(WICK_LINES.poke[pokes++ % WICK_LINES.poke.length]);
});
/* His eyes follow the pointer. */
addEventListener('pointermove', (e) => {
  const r = $('wick').getBoundingClientRect();
  const dx = e.clientX - (r.left + r.width / 2);
  const dy = e.clientY - (r.top + r.height * 0.7);
  const far = Math.hypot(dx, dy) + 60;
  $('wick').style.setProperty('--look-x', `${((dx / far) * 4).toFixed(1)}px`);
  $('wick').style.setProperty('--look-y', `${((dy / far) * 3).toFixed(1)}px`);
});
