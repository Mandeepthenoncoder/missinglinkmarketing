// The hero story, in two voices.
// Handwritten notes, written crooked like rushed notes, with pencil marks on the words themselves:
//   Strategy points one way.                 an arrow shoots off one way
//   Brand pulls another.                      another arrow pulls off the other way
//   Growth stalls in the gap.                 "gap" is circled, with a "?"; a seedling appears in the sketch
// Then the answer, set in type, and the notes snap into line:
//   We bring them into line,                  the three notes straighten; the arrows and the circle go
//   so every move pushes the same way.        a pen bracket gathers the notes and points one way
//   That's when growth compounds.             the seedling grows into a tall plant
//   Every business has a missing link.        the headline; the mark is sketched in pencil
//   We find yours, and stay till it works.    the real mark inks over the sketch in the brand colours
// The wording lives in index.html (.story-line); this file only times it.
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent = null) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// points along an SVG path (one subpath), optionally mapped into other coordinates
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

// A hand-drawn version of some strokes: each wobbles a little off true and is drawn in a few passes.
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
function arrow(x1, y1, x2, y2, bend = 0.08, head = 14) {
  const dx = x2 - x1, dy = y2 - y1;
  const cx = (x1 + x2) / 2 - dy * bend, cy = (y1 + y2) / 2 + dx * bend;
  const a = Math.atan2(y2 - cy, x2 - cx);
  const wing = (s) => `M${x2.toFixed(1)} ${y2.toFixed(1)} L${(x2 - Math.cos(a + s) * head).toFixed(1)} ${(y2 - Math.sin(a + s) * head).toFixed(1)}`;
  return [`M${x1.toFixed(1)} ${y1.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`, wing(0.5), wing(-0.5)];
}

// the mark, from the #ml-mark sprite (viewBox 0 0 100 50)
const MARK = {
  left: 'M36.5 15.5 L29 8 Q25 4 21 8 L8 21 Q4 25 8 29 L21 42 Q25 46 29 42 L36.5 34.5',
  right: 'M63.5 34.5 L71 42 Q75 46 79 42 L92 29 Q96 25 92 21 L79 8 Q75 4 71 8 L63.5 15.5',
  stitches: ['M38.25 30.35 L43.35 36.05', 'M41.93 27.07 L47.03 32.77', 'M45.61 23.79 L50.71 29.49', 'M49.29 20.51 L54.39 26.21', 'M52.97 17.23 L58.07 22.93', 'M56.65 13.95 L61.75 19.65'],
};
const LOGO_X = 70, LOGO_Y = 150, LOGO_S = 4.6; // where the mark sits in the 600 x 520 sketch

export function createStory({ story, sketch, onDone = () => {} }) {
  // split every line into words; a span inside a line (a key word, "gap.") is written as one unit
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
  const notes = story.querySelector('.notes');
  const ink = notes.querySelector('.notes-ink');
  const noteLines = [...notes.querySelectorAll('.note')];

  const measure = el('g', { visibility: 'hidden' }, sketch);
  const layer = el('g', { class: 'sk-layer' }, sketch);
  let run = 0;
  let parts = null;

  // ---------- the sketch beside the story: seedling, plant, then the mark ----------
  function buildSketch() {
    layer.textContent = '';
    const seed = sketchy(measure, ['M300 470 Q296 454 302 438', 'M301 450 Q286 440 280 447 Q290 456 301 450', 'M301 446 Q314 434 321 440 Q312 450 301 446'], { width: 2 });
    layer.appendChild(seed);
    const growthLabel = el('text', { x: 318, y: 494, class: 'sk-label' }, layer);
    growthLabel.textContent = 'growth';
    const plant = sketchy(measure, [
      'M300 470 C 292 420 310 340 300 230',
      'M300 440 Q276 424 264 434 Q280 450 300 440', 'M301 432 Q324 416 336 426 Q320 442 301 432',
      'M302 392 Q278 376 268 386 Q284 402 302 392', 'M302 380 Q326 364 336 374 Q320 390 302 380',
      'M303 340 Q282 326 272 336 Q288 350 303 340', 'M303 330 Q324 316 333 326 Q318 340 303 330',
      'M301 290 Q284 278 276 286 Q290 298 301 290', 'M301 282 Q318 270 326 278 Q312 290 301 282',
      'M300 236 Q292 222 300 212 Q308 222 300 236',
    ], { pen: true, width: 2.6, jitter: 0.9 });
    layer.appendChild(plant);
    const map = (x, y) => [LOGO_X + x * LOGO_S, LOGO_Y + y * LOGO_S];
    const logoSketch = sketchy(measure, [MARK.left, MARK.right, ...MARK.stitches], { map, jitter: 2, width: 2.4, passes: 3 });
    logoSketch.classList.add('sk-logo-sketch');
    layer.appendChild(logoSketch);
    const logo = el('g', { class: 'sk-logo', transform: `translate(${LOGO_X} ${LOGO_Y}) scale(${LOGO_S})` }, layer);
    el('path', { class: 'lg-l', pathLength: 1, d: MARK.left, fill: 'none', stroke: 'url(#mlg-l)', 'stroke-width': 9.5, 'stroke-linejoin': 'round' }, logo);
    el('path', { class: 'lg-r', pathLength: 1, d: MARK.right, fill: 'none', stroke: 'url(#mlg-r)', 'stroke-width': 9.5, 'stroke-linejoin': 'round' }, logo);
    const st = el('g', { class: 'lg-s', fill: 'none', stroke: 'url(#mlg-s)', 'stroke-width': 2.3, 'stroke-linecap': 'round' }, logo);
    MARK.stitches.forEach((d) => el('path', { d }, st));
    parts = { seed, growthLabel, plant, logoSketch };
  }

  // ---------- pencil and pen marks on the notes themselves ----------
  let W = 0, room = 0;
  function sizeInk() {
    const r = notes.getBoundingClientRect();
    W = r.width;
    room = Math.max(0, Math.min(70, document.documentElement.clientWidth - r.right - 10)); // free space right of the notes
    ink.setAttribute('viewBox', `0 0 ${r.width.toFixed(1)} ${r.height.toFixed(1)}`);
  }
  function boxOf(node) {
    const r = node.getBoundingClientRect(), n = notes.getBoundingClientRect();
    return { l: r.left - n.left, t: r.top - n.top, r: r.right - n.left, b: r.bottom - n.top, w: r.width, h: r.height };
  }
  const lastWord = (line) => { const ws = line.querySelectorAll('.w'); return ws[ws.length - 1]; };
  const mark = (ds, opts) => { const g = sketchy(measure, ds, opts); ink.appendChild(g); return g; };
  const clampX = (x) => Math.min(x, W + room); // marks may run past the text into the gutter, never off screen

  function draw(g, dur, instant) {
    const ps = [...g.querySelectorAll('path')];
    ps.forEach((p, k) => {
      p.style.transition = instant ? 'none' : `stroke-dashoffset ${dur}ms cubic-bezier(.45,.05,.3,1) ${Math.round((k % 3) * dur * 0.18)}ms`;
      p.getBoundingClientRect();
      p.style.strokeDashoffset = '0';
    });
    return instant ? null : sleep(dur * 1.3);
  }
  async function write(i, instant, live) {
    lines.forEach((l, k) => l.classList.toggle('is-past', k < i && l.classList.contains('note')));
    lines[i].classList.add('is-on');
    for (const w of words[i]) {
      if (!live()) return;
      const ms = Math.max(90, w.textContent.length * 32);
      w.style.setProperty('--d', `${instant ? 0 : ms}ms`);
      w.classList.add('on');
      if (!instant) await sleep(ms + 30);
    }
  }

  async function play(instant = false) {
    const me = ++run;
    const live = () => me === run;
    const pause = (ms) => (instant ? null : sleep(ms));
    buildSketch();
    ink.textContent = '';
    lines.forEach((l) => l.classList.remove('is-on', 'is-past'));
    words.flat().forEach((w) => w.classList.remove('on'));
    sketch.classList.remove('is-grown', 'is-logo', 'is-inked');
    story.classList.remove('is-done');
    notes.classList.toggle('no-anim', instant);
    notes.classList.remove('aligned');
    sizeInk();
    const P = parts;
    const crooked = [];

    const steps = [
      async () => { // Strategy points one way: an arrow shoots off up and away
        await write(0, instant, live); if (!live()) return;
        const e = boxOf(lastWord(noteLines[0])), y = (e.t + e.b) / 2;
        const g = mark(arrow(e.r + 12, y, clampX(e.r + 92), y - 40, -0.12));
        crooked.push(g); await draw(g, 420, instant);
      },
      async () => { // Brand pulls another: another arrow pulls down and away
        await write(1, instant, live); if (!live()) return;
        const e = boxOf(lastWord(noteLines[1])), y = (e.t + e.b) / 2;
        const g = mark(arrow(e.r + 12, y + 4, clampX(e.r + 118), y + 16, 0.1));
        crooked.push(g); await draw(g, 420, instant);
      },
      async () => { // Growth stalls in the gap: circle the gap, add a question mark; a seedling waits
        await write(2, instant, live); if (!live()) return;
        const e = boxOf(noteLines[2].querySelector('.gap'));
        const cx = (e.l + e.r) / 2, cy = (e.t + e.b) / 2 + 2, rx = e.w / 2 + 12, ry = e.h / 2 + 2;
        const ring = `M${cx + rx} ${cy} A${rx} ${ry} 0 1 1 ${cx + rx * 0.95} ${cy - ry * 0.35}`;
        const q = `M${e.r + 22} ${cy - 12} Q${e.r + 34} ${cy - 22} ${e.r + 38} ${cy - 10} Q${e.r + 40} ${cy} ${e.r + 30} ${cy + 4} L${e.r + 30} ${cy + 9} M${e.r + 30} ${cy + 16} L${e.r + 30.5} ${cy + 17}`;
        const g = mark([ring, q], { width: 2 });
        crooked.push(g);
        draw(P.seed, 500, instant); P.growthLabel.classList.add('on');
        await draw(g, 520, instant);
      },
      async () => { // We bring them into line: the notes straighten, the gap closes
        notes.classList.add('aligned');
        crooked.forEach((g) => g.classList.add('gone'));
        await write(3, instant, live); if (!live()) return;
        await pause(250);
      },
      async () => { // so every move pushes the same way: a pen bracket gathers the notes and points one way
        await write(4, instant, live); if (!live()) return;
        sizeInk();
        const top = boxOf(noteLines[0]), bot = boxOf(noteLines[2]);
        const ends = noteLines.map((l) => boxOf(lastWord(l)).r);
        const x = Math.max(...ends) + 16, y1 = top.t + 4, y2 = bot.b - 4, ym = (y1 + y2) / 2;
        let g;
        if (x + 100 <= W + room) {
          g = mark([`M${x} ${y1} Q${x + 12} ${y1} ${x + 12} ${y1 + 14} L${x + 12} ${ym - 8} Q${x + 12} ${ym} ${x + 22} ${ym} Q${x + 12} ${ym} ${x + 12} ${ym + 8} L${x + 12} ${y2 - 14} Q${x + 12} ${y2} ${x} ${y2}`,
            ...arrow(x + 28, ym, clampX(x + 100), ym, 0, 12)], { pen: true, width: 2.8, jitter: 0.8 });
        } else { // no room on the right (phones): a pen rule down the margin instead
          g = mark(arrow(-12, y1, -12, y2 + 18, 0, 10), { pen: true, width: 2.8, jitter: 0.8 });
        }
        await draw(g, 600, instant);
      },
      async () => { // That's when growth compounds: the seedling grows into a tall plant
        await write(5, instant, live); if (!live()) return;
        sketch.classList.add('is-grown');
        await draw(P.plant, 900, instant);
      },
      async () => { // Every business has a missing link: the headline, and the mark sketched in pencil
        sketch.classList.add('is-logo');
        const drawing = draw(P.logoSketch, 1000, instant);
        await write(6, instant, live); if (!live()) return;
        await drawing;
      },
      async () => { // We find yours, and stay till it works: the mark is inked in the brand colours
        sketch.classList.add('is-inked');
        story.classList.add('is-done');
        await write(7, instant, live); if (!live()) return;
        await pause(900);
      },
    ];
    for (const s of steps) {
      if (!live()) return;
      await s();
      if (!live()) return;
      await pause(160);
    }
    lines.forEach((l) => l.classList.remove('is-past'));
    notes.classList.remove('no-anim');
    finished = true;
    onDone();
  }

  let finished = false;
  // the marks are placed from the words' positions, so redraw them if the layout changes
  let resizeT = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => { if (finished) play(true); }, 200);
  });
  return {
    play: () => { finished = false; return play(false); },
    finish: () => play(true),
    get done() { return finished; },
  };
}
