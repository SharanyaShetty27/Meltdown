'use strict';

/* Used when the device asks for reduced motion. */
const Fade = (snap) => {
  let time = 0;
  return {
    done: false,
    pointer() {},
    step(dt) {
      time += dt;
      this.done = time > 1.3;
    },
    draw(g) {
      g.globalAlpha = 1 - ease(time / 1.2);
      g.drawImage(snap.tex, snap.x, snap.y, snap.w, snap.h);
      g.globalAlpha = 1;
    },
    stop() {
      snap.tex.width = 0;
    },
  };
};
