// The hero story: a pen writes it word by word, and beside each line a pencil sketch draws itself.
//   Strategy points one way.                 a pencil arrow, one way
//   Brand pulls another.                      a second arrow, another way
//   Growth stalls in the gap.                 a small seedling between them
//   We bring them into line,                  the two arrows swing round to point the same way
//   so every move pushes the same way.        a bold pen arrow joins them
//   That's when growth compounds.             the seedling grows up into the arrow
//   Every business has a missing link.        the logo, sketched in pencil
//   We find yours, and stay till it works.    the real logo inks over the sketch in the brand colours
// The wording lives in index.html (.story-line); this file only times it.
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent = null) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// points along an SVG path (one subpath), optionally mapped into the sketch's coordinates
function samplePath(measure, d, step, map) {
  const p = el('path', { d }, measure);
  const L = p.getTotalLength();
  const pts = [];
  for (let s = 0; s < L; s += step) { const q = p.getPointAtLength(s); pts.push(map ? map(q.x, q.y) : [q.x, q.y]); }
  const q = p.getPointAtLength(L);
  pts.push(map ? map(q.x, q.y) : [q.x, q.y]);
  p.remove();
  return pts;
}

// A hand-drawn version of some strokes: each stroke wobbles a little off true and is drawn in a few passes.
function sketchy(measure, ds, { passes = 2, jitter = 1.4, width = 2.2, pen = false, map = null, step = 4 } = {}) {
  const g = el('g', { class: pen ? 'sk-pen' : 'sk-pencil' });
  for (const d of [].concat(ds)) {
    const base = samplePath(measure, d, step, map);
    for (let k = 0; k < passes; k++) {
      const ph = [Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3];
      const off = (k - (passes - 1) / 2) * jitter * 0.8;
      let out = '', len = 0, prev = null;
      base.forEach((p, i) => {
        const a = base[Math.max(0, i - 1)], b = base[Math.min(base.length - 1, i + 1)];
        let nx = -(b[1] - a[1]), ny = b[0] - a[0];
        const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
        const t = (i * step) / 40;
        const o = (Math.sin(t * 0.9 + ph[0]) * 0.6 + Math.sin(t * 2.3 + ph[1]) * 0.3 + Math.sin(t * 5.7 + ph[2]) * 0.15) * jitter + off;
        const x = p[0] + nx * o, y = p[1] + ny * o;
        if (prev) len += Math.hypot(x - prev[0], y - prev[1]);
        out += `${i ? ' L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
        prev = [x, y];
      });
      const path = el('path', {
        d: out, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        'stroke-width': (width * (0.85 + Math.random() * 0.3)).toFixed(2),
      }, g);
      // a gap longer than the stroke, so nothing (not even a round cap) shows before it is drawn
      path.style.strokeDasharray = `${len.toFixed(1)} ${(len + 40).toFixed(1)}`;
      path.style.strokeDashoffset = `${(len + 20).toFixed(1)}`;
    }
  }
  return g;
}

// a slightly bowed arrow from (x1, y1) to (x2, y2)
function arrow(x1, y1, x2, y2, bend = 0.08, head = 18) {
  const dx = x2 - x1, dy = y2 - y1;
  const cx = (x1 + x2) / 2 - dy * bend, cy = (y1 + y2) / 2 + dx * bend;
  const a = Math.atan2(y2 - cy, x2 - cx);
  const wing = (s) => `M${x2} ${y2} L${(x2 - Math.cos(a + s) * head).toFixed(1)} ${(y2 - Math.sin(a + s) * head).toFixed(1)}`;
  return [`M${x1} ${y1} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2} ${y2}`, wing(0.5), wing(-0.5)];
}

// the mark, from the #ml-mark sprite (viewBox 0 0 100 50)
const MARK = {
  left: 'M36.5 15.5 L29 8 Q25 4 21 8 L8 21 Q4 25 8 29 L21 42 Q25 46 29 42 L36.5 34.5',
  right: 'M63.5 34.5 L71 42 Q75 46 79 42 L92 29 Q96 25 92 21 L79 8 Q75 4 71 8 L63.5 15.5',
  stitches: ['M38.25 30.35 L43.35 36.05', 'M41.93 27.07 L47.03 32.77', 'M45.61 23.79 L50.71 29.49', 'M49.29 20.51 L54.39 26.21', 'M52.97 17.23 L58.07 22.93', 'M56.65 13.95 L61.75 19.65'],
};
const LOGO_X = 70, LOGO_Y = 150, LOGO_S = 4.6; // where the mark sits in the 600 x 520 sketch

export function createStory({ story, sketch, onDone = () => {} }) {
  // split every line into words; a .key span (one or two words) is written as one unit
  const lines = [...story.querySelectorAll('.story-line')];
  lines.forEach((line) => {
    [...line.childNodes].forEach((node) => {
      if (node.nodeType === 3) {
        const frag = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(part));
          else { const w = document.createElement('span'); w.className = 'w'; w.textContent = part; frag.appendChild(w); }
        });
        node.replaceWith(frag);
      } else if (node.nodeType === 1) node.classList.add('w');
    });
  });
  const words = lines.map((line) => [...line.querySelectorAll('.w')]);

  const measure = el('g', { visibility: 'hidden' }, sketch);
  const layer = el('g', { class: 'sk-layer' }, sketch);
  let run = 0;
  let parts = null;

  function build() {
    layer.textContent = '';
    const label = (text, x, y, cls) => { const t = el('text', { x, y, class: `sk-label ${cls}` }, layer); t.textContent = text; return t; };
    const strat = el('g', { class: 'sk-move sk-strat' }, layer);
    strat.appendChild(sketchy(measure, arrow(300, 300, 168, 168, 0.1)));
    const brand = el('g', { class: 'sk-move sk-brand' }, layer);
    brand.appendChild(sketchy(measure, arrow(300, 300, 505, 322, -0.1)));
    const seed = sketchy(measure, ['M300 470 Q296 454 302 438', 'M301 450 Q286 440 280 447 Q290 456 301 450', 'M301 446 Q314 434 321 440 Q312 450 301 446'], { width: 2 });
    layer.appendChild(seed);
    const labels = { strat: label('strategy', 118, 150, 'lb-strat'), brand: label('brand', 468, 360, 'lb-brand'), growth: label('growth', 318, 494, 'lb-growth') };
    const one = sketchy(measure, arrow(300, 326, 300, 70, 0, 26), { pen: true, width: 4.2, jitter: 1.1 });
    layer.appendChild(one);
    const plant = sketchy(measure, [
      'M300 470 C 296 430 305 380 300 330',
      'M300 440 Q276 424 264 434 Q280 450 300 440', 'M300 440 Q324 424 336 434 Q320 450 300 440',
      'M300 400 Q278 386 268 396 Q284 410 300 400', 'M300 396 Q322 382 332 392 Q316 406 300 396',
      'M300 360 Q282 348 274 356 Q288 368 300 360', 'M300 358 Q318 346 326 354 Q312 366 300 358',
    ], { pen: true, width: 2.6, jitter: 0.9 });
    layer.appendChild(plant);
    const map = (x, y) => [LOGO_X + x * LOGO_S, LOGO_Y + y * LOGO_S];
    const logoSketch = sketchy(measure, [MARK.left, MARK.right, ...MARK.stitches], { map, jitter: 2, width: 2.4, passes: 3 });
    logoSketch.classList.add('sk-logo-sketch');
    layer.appendChild(logoSketch);
    // the real mark, inked in the brand gradients over the sketch
    const logo = el('g', { class: 'sk-logo', transform: `translate(${LOGO_X} ${LOGO_Y}) scale(${LOGO_S})` }, layer);
    el('path', { class: 'lg-l', pathLength: 1, d: MARK.left, fill: 'none', stroke: 'url(#mlg-l)', 'stroke-width': 9.5, 'stroke-linejoin': 'round' }, logo);
    el('path', { class: 'lg-r', pathLength: 1, d: MARK.right, fill: 'none', stroke: 'url(#mlg-r)', 'stroke-width': 9.5, 'stroke-linejoin': 'round' }, logo);
    const st = el('g', { class: 'lg-s', fill: 'none', stroke: 'url(#mlg-s)', 'stroke-width': 2.3, 'stroke-linecap': 'round' }, logo);
    MARK.stitches.forEach((d) => el('path', { d }, st));
    parts = { strat, brand, seed, labels, one, plant, logoSketch, logo };
  }

  function draw(g, dur, instant) {
    const ps = [...g.querySelectorAll('path')];
    ps.forEach((p, k) => {
      p.style.transition = instant ? 'none' : `stroke-dashoffset ${dur}ms cubic-bezier(.45,.05,.3,1) ${Math.round((k % 3) * dur * 0.2)}ms`;
      p.getBoundingClientRect();
      p.style.strokeDashoffset = '0';
    });
    return instant ? null : sleep(dur * 1.4);
  }
  async function write(i, instant) {
    lines.forEach((l, k) => l.classList.toggle('is-past', k < i));
    lines[i].classList.add('is-on');
    for (const w of words[i]) {
      const ms = Math.max(170, w.textContent.length * 55);
      w.style.setProperty('--d', `${instant ? 0 : ms}ms`);
      w.classList.add('on');
      if (!instant) await sleep(ms + 70);
    }
  }

  async function play(instant = false) {
    const me = ++run;
    const live = () => me === run;
    const pause = (ms) => (instant ? null : sleep(ms));
    build();
    lines.forEach((l) => l.classList.remove('is-on', 'is-past'));
    words.flat().forEach((w) => w.classList.remove('on'));
    sketch.classList.remove('is-aligned', 'is-one', 'is-logo', 'is-inked');
    story.classList.remove('is-done');
    const P = parts;
    const steps = [
      async () => { await write(0, instant); await draw(P.strat, 750, instant); P.labels.strat.classList.add('on'); },
      async () => { await write(1, instant); await draw(P.brand, 750, instant); P.labels.brand.classList.add('on'); },
      async () => { await write(2, instant); await draw(P.seed, 650, instant); P.labels.growth.classList.add('on'); },
      async () => { await write(3, instant); sketch.classList.add('is-aligned'); await pause(1300); },
      async () => { await write(4, instant); sketch.classList.add('is-one'); await draw(P.one, 800, instant); },
      async () => { await write(5, instant); await draw(P.plant, 1100, instant); },
      async () => { await write(6, instant); sketch.classList.add('is-logo'); await draw(P.logoSketch, 1300, instant); },
      async () => { await write(7, instant); sketch.classList.add('is-inked'); await pause(1500); },
    ];
    for (const s of steps) {
      if (!live()) return;
      await s();
      if (!live()) return;
      await pause(320);
    }
    lines.forEach((l) => l.classList.remove('is-past'));
    story.classList.add('is-done');
    onDone();
  }

  return { play, finish: () => play(true) };
}
