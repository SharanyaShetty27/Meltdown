'use strict';

/* ---------- Sound: everything synthesized with Web Audio ---------- */
const Sound = (() => {
  let audio;
  let master;
  let muted = false;
  let noiseBuffers = {};
  const noise = (kind) => {
    const n = (audio.sampleRate * 3) | 0;
    const b = audio.createBuffer(1, n, audio.sampleRate);
    const d = b.getChannelData(0);
    let l = 0;
    let p = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'white') {
        d[i] = w;
      } else if (kind === 'brown') {
        l = (l + 0.02 * w) / 1.02;
        d[i] = l * 3.5;
      } else {
        p[0] = 0.99765 * p[0] + w * 0.099046;
        p[1] = 0.963 * p[1] + w * 0.2965164;
        p[2] = 0.57 * p[2] + w * 1.0526913;
        d[i] = (p[0] + p[1] + p[2] + w * 0.1848) * 0.2;
      }
    }
    for (let i = 0; i < 2000; i++) {
      const k = i / 2000;
      d[i] = d[i] * k + d[n - 2000 + i] * (1 - k);
    } // soften the loop seam
    return b;
  };
  const open = () => {
    // must run inside a click
    if (!audio) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) {
        return false;
      }
      audio = new AC();
      master = audio.createGain();
      master.gain.value = muted ? 0 : 0.8;
      const c = audio.createDynamicsCompressor();
      master.connect(c);
      c.connect(audio.destination);
      for (const k of ['white', 'pink', 'brown']) {
        noiseBuffers[k] = noise(k);
      }
    }
    if (audio.state !== 'running') {
      audio.resume().catch(() => {});
    }
    return true;
  };
  const filter = (type, f, q = 0.7) => {
    const n = audio.createBiquadFilter();
    n.type = type;
    n.frequency.value = f;
    n.Q.value = q;
    return n;
  };
  const chain = (...n) => {
    for (let i = 1; i < n.length; i++) {
      n[i - 1].connect(n[i]);
    }
    return n[n.length - 1];
  };
  const gain = (v) => {
    const g = audio.createGain();
    g.gain.value = v;
    return g;
  };
  const loopNoise = (k) => {
    const s = audio.createBufferSource();
    s.buffer = noiseBuffers[k];
    s.loop = true;
    s.start(0, Math.random() * 2.5);
    return s;
  };
  const oscillator = (type, f) => {
    const o = audio.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.start();
    return o;
  };
  const burst = (k, type, f, q, vol, len) => {
    // one short filtered noise burst
    if (!audio || muted || audio.state !== 'running') {
      return;
    }
    const t = audio.currentTime;
    const s = audio.createBufferSource();
    const g = gain(0);
    s.buffer = noiseBuffers[k];
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    chain(s, filter(type, f, q), g, master);
    s.start(t, Math.random() * 2.5, len + 0.02);
  };
  const soundBed = (make) => {
    // a looping bed with fade in and out
    if (!audio) {
      return { set() {}, stop() {} };
    }
    const out = gain(0);
    const live = [];
    out.connect(master);
    const set = make(out, live) || (() => {});
    out.gain.setTargetAtTime(1, audio.currentTime, 0.15);
    let dead = false;
    return {
      set,
      stop(f = 0.35) {
        if (dead) {
          return;
        }
        dead = true;
        const t = audio.currentTime;
        out.gain.cancelScheduledValues(t);
        out.gain.setTargetAtTime(0, t, f / 3);
        for (const s of live) {
          s.stop(t + f + 0.3);
        }
        setTimeout(() => out.disconnect(), (f + 0.5) * 1000);
      },
    };
  };
  return {
    open,
    get muted() {
      return muted;
    },
    mute(m) {
      muted = m;
      if (audio) {
        master.gain.setTargetAtTime(m ? 0 : 0.8, audio.currentTime, 0.03);
      }
    },
    pause(p) {
      if (audio) {
        (p ? audio.suspend() : audio.resume()).catch(() => {});
      }
    },
    shredder: () =>
      soundBed((out, live) => {
        const a = oscillator('sawtooth', 40);
        const b = oscillator('sawtooth', 61);
        const c = oscillator('square', 20);
        const lp = filter('lowpass', 520, 1.2);
        const m = gain(0.13);
        a.connect(lp);
        b.connect(lp);
        c.connect(lp);
        chain(lp, m, out);
        const whir = loopNoise('pink');
        chain(whir, filter('bandpass', 950, 3), gain(0.22), out);
        const tear = loopNoise('white');
        const tg = gain(0);
        const chop = gain(0.55);
        const lfo = oscillator('square', 31);
        const lg = gain(0.45);
        chain(lfo, lg, chop.gain);
        chain(tear, filter('bandpass', 2700, 0.8), chop, tg, out);
        live.push(a, b, c, whir, tear, lfo);
        return (motor, cut) => {
          const t = audio.currentTime;
          a.frequency.setTargetAtTime(38 + 58 * motor, t, 0.12);
          b.frequency.setTargetAtTime(57 + 88 * motor, t, 0.12);
          c.frequency.setTargetAtTime(20 + 28 * motor, t, 0.12);
          m.gain.setTargetAtTime(0.13 * motor, t, 0.1);
          tg.gain.setTargetAtTime(0.2 * cut, t, 0.05);
        };
      }),
    fire: () =>
      soundBed((out, live) => {
        const r = loopNoise('brown');
        const rg = gain(0.5);
        const l = oscillator('sine', 0.7);
        const lg = gain(0.16);
        chain(l, lg, rg.gain);
        chain(r, filter('lowpass', 420), rg, out);
        const h = loopNoise('pink');
        const hg = gain(0.12);
        chain(h, filter('bandpass', 1300, 0.5), hg, out);
        live.push(r, l, h);
        return (k) => {
          const t = audio.currentTime;
          rg.gain.setTargetAtTime(0.15 + 0.6 * k, t, 0.2);
          hg.gain.setTargetAtTime(0.03 + 0.16 * k, t, 0.2);
        };
      }),
    rain: () =>
      soundBed((out, live) => {
        const p = loopNoise('pink');
        const g = gain(0.1);
        chain(p, filter('highpass', 700), filter('lowpass', 6500), g, out);
        const b = loopNoise('brown');
        const bg = gain(0.12);
        chain(b, filter('lowpass', 500), bg, out);
        live.push(p, b);
        return (k) => {
          const t = audio.currentTime;
          g.gain.setTargetAtTime(0.02 + 0.24 * k, t, 0.3);
          bg.gain.setTargetAtTime(0.2 * k, t, 0.3);
        };
      }),
    crackle() {
      burst(
        'white',
        'bandpass',
        random(900, 5200),
        random(1, 6),
        random(0.12, 0.6) * (Math.random() < 0.12 ? 1.7 : 1),
        random(0.008, 0.05),
      );
    },
    crunch() {
      burst('white', 'bandpass', random(1500, 3200), 1.4, 0.16, 0.05);
    },
    crinkle(k = 1) {
      for (let i = 0; i < 9 * k; i++) {
        setTimeout(
          () =>
            burst(
              'white',
              'bandpass',
              random(1800, 6500),
              random(0.8, 3),
              random(0.08, 0.4) * k,
              random(0.012, 0.06),
            ),
          random(0, 260),
        );
      }
    },
    thud(k = 1) {
      if (!audio || muted || audio.state !== 'running') {
        return;
      }
      const t = audio.currentTime;
      const o = audio.createOscillator();
      const g = gain(0);
      o.frequency.setValueAtTime(170, t);
      o.frequency.exponentialRampToValueAtTime(70, t + 0.12);
      g.gain.setValueAtTime(0.35 * k, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      chain(o, g, master);
      o.start(t);
      o.stop(t + 0.22);
      burst('pink', 'bandpass', 900, 1, 0.35 * k, 0.09);
    },
    drop() {
      if (!audio || muted || audio.state !== 'running') {
        return;
      }
      if (Math.random() < 0.65) {
        return burst('pink', 'bandpass', random(900, 2600), 2.5, random(0.1, 0.35), 0.045);
      }
      const t = audio.currentTime;
      const o = audio.createOscillator();
      const g = gain(0);
      const f = random(700, 1700);
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.05);
      g.gain.setValueAtTime(random(0.012, 0.04), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      chain(o, g, master);
      o.start(t);
      o.stop(t + 0.1);
    },
    chime() {
      if (!audio || muted) {
        return;
      }
      const t = audio.currentTime + 0.1;
      [
        [261.6, 0.1],
        [392, 0.07],
        [523.3, 0.04],
      ].forEach(([f, v], i) => {
        const o = audio.createOscillator();
        const g = gain(0);
        const s = t + i * 0.16;
        o.frequency.value = f;
        g.gain.setValueAtTime(0, s);
        g.gain.linearRampToValueAtTime(v, s + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, s + 3);
        chain(o, g, master);
        o.start(s);
        o.stop(s + 3.1);
      });
    },
  };
})();
