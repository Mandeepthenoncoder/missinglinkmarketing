// The hero: a sum with a blank in it.
//   Strategy + Brand + ____ = Growth        the sum is set in type; a pencil rules the blank and adds a "?"
//   more ads / a new logo / ...             each usual fix is pencilled into the blank, crossed out,
//                                           and dropped into the "tried:" row underneath
//   the mark                                the Missing Link mark is sketched into the blank, then inked
//                                           in the brand colours; the sum closes up; "Growth" is underlined
//   Every business has a missing link.      the headline arrives
// The guesses are the items of the .tried list in index.html; this file only draws and times them.
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent = null) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// points along an SVG path (one subpath)
function samplePath(measure, d, step) {
  const p = el('path', { d }, measure);
  const L = p.getTotalLength();
  const pts = [];
  for (let s = 0; s < L; s += step) { const q = p.getPointAtLength(s); pts.push([q.x, q.y]); }
  const q = p.getPointAtLength(L);
  pts.push([q.x, q.y]);
  p.remove();
  return pts;
}

// A hand-drawn version of some strokes: each wobbles a little off true and is drawn in a few passes.
function sketchy(measure, ds, { passes = 2, jitter = 1.4, width = 2.2, pen = false, step = 4 } = {}) {
  const g = el('g', { class: pen ? 'sk-pen' : 'sk-pencil' });
  for (const d of [].concat(ds)) {
    const base = samplePath(measure, d, step);
    for (let k = 0; k < passes; k++) {
      const ph = [Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3];
      const off = (k - (passes - 1) / 2) * jitter * 0.8;
      let out = '', len = 0, prev = null;
      base.forEach((p, i) => {
        const a = base[Math.max(0, i - 1)], b = base[Math.min(base.length - 1, i + 1)];
        let nx = -(b[1] - a[1]), ny = b[0] - a[0];
        const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
        const t = (i * step) / (jitter * 28);
        const o = (Math.sin(t * 0.9 + ph[0]) * 0.6 + Math.sin(t * 2.3 + ph[1]) * 0.3 + Math.sin(t * 5.7 + ph[2]) * 0.15) * jitter + off;
        const x = p[0] + nx * o, y = p[1] + ny * o;
        if (prev) len += Math.hypot(x - prev[0], y - prev[1]);
        out += `${i ? ' L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`;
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

// the mark, from the #ml-mark sprite (viewBox 0 0 100 50)
const MARK = [
  'M36.5 15.5 L29 8 Q25 4 21 8 L8 21 Q4 25 8 29 L21 42 Q25 46 29 42 L36.5 34.5',
  'M63.5 34.5 L71 42 Q75 46 79 42 L92 29 Q96 25 92 21 L79 8 Q75 4 71 8 L63.5 15.5',
  'M38.25 30.35 L43.35 36.05', 'M41.93 27.07 L47.03 32.77', 'M45.61 23.79 L50.71 29.49',
  'M49.29 20.51 L54.39 26.21', 'M52.97 17.23 L58.07 22.93', 'M56.65 13.95 L61.75 19.65',
];
// four ways of crossing something out, for a box w wide and h tall
const STRIKES = [
  (w, h) => [`M-5 ${h * 0.6} L${w + 6} ${h * 0.46}`],
  (w, h) => [`M-4 ${h * 0.62} L${w * 0.36} ${h * 0.4} L${w * 0.3} ${h * 0.64} L${w * 0.7} ${h * 0.4} L${w * 0.64} ${h * 0.62} L${w + 5} ${h * 0.44}`],
  (w, h) => [`M-5 ${h * 0.46} L${w + 6} ${h * 0.54}`, `M-3 ${h * 0.62} L${w + 4} ${h * 0.66}`],
  (w, h) => [`M-5 ${h * 0.44} L${w + 6} ${h * 0.6}`],
];

export function createStory({ hero, onDone = () => {} }) {
  const $ = (s) => hero.querySelector(s);
  const tokens = [...hero.querySelectorAll('.sum .t')];
  const blank = $('.blank'), q = $('.blank-q'), guess = $('.blank-guess'), guessText = $('.blank-guess .g');
  const sketchG = $('.blank-sketch'), growth = $('.sum .growth');
  const tried = [...hero.querySelectorAll('.tried li')];
  const msvg = el('svg', { width: 0, height: 0, 'aria-hidden': 'true' });
  msvg.style.cssText = 'position:absolute;visibility:hidden';
  hero.appendChild(msvg);
  const measure = el('g', {}, msvg);
  let run = 0, finished = false;

  // an SVG laid exactly over a piece of type, in that element's own pixels; it stretches if the type resizes
  function overlay(node) {
    const old = node.querySelector(':scope > .ink');
    if (old) old.remove();
    const w = node.offsetWidth, h = node.offsetHeight;
    const svg = el('svg', { class: 'ink', viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' }, node);
    return { svg, w, h };
  }
  function draw(g, dur, instant) {
    [...g.querySelectorAll('path')].forEach((p, k) => {
      p.style.transition = instant ? 'none' : `stroke-dashoffset ${dur}ms cubic-bezier(.45,.05,.3,1) ${Math.round((k % 3) * dur * 0.18)}ms`;
      p.getBoundingClientRect();
      p.style.strokeDashoffset = '0';
    });
    return instant ? null : sleep(dur * 1.3);
  }
  function strike(node, kind, dur, instant, light = false) { // light: one thin line, so the word still reads
    const { svg, w, h } = overlay(node);
    const g = light
      ? sketchy(measure, STRIKES[kind % 2 ? 3 : 0](w, h), { passes: 1, width: Math.max(1.3, h * 0.045), jitter: 0.9 })
      : sketchy(measure, STRIKES[kind % STRIKES.length](w, h), { width: Math.max(1.6, h * 0.06), jitter: Math.max(0.8, h * 0.035) });
    svg.appendChild(g);
    return draw(g, dur, instant);
  }

  function reset() {
    hero.classList.remove('has-tried', 'is-answered', 'is-inked', 'is-done');
    tokens.forEach((t) => t.classList.remove('on'));
    blank.classList.remove('has-guess');
    q.classList.remove('on');
    guess.classList.remove('out');
    guessText.classList.remove('on');
    guessText.textContent = '';
    sketchG.textContent = '';
    hero.querySelectorAll('.ink').forEach((s) => s.remove());
    tried.forEach((li) => li.classList.remove('on'));
  }

  async function play(instant = false) {
    const me = ++run;
    const live = () => me === run;
    const pause = (ms) => (instant ? null : sleep(ms));
    reset();

    // 1. the sum is set, with its blank
    for (const t of tokens) { t.classList.add('on'); await pause(75); if (!live()) return; }
    if (!instant) {
      await pause(350); if (!live()) return;
      const { svg, w, h } = overlay(blank);
      const rule = sketchy(measure, [`M3 ${h * 0.99} L${w - 3} ${h * 0.96}`], { width: Math.max(1.8, h * 0.035), jitter: 1 });
      svg.appendChild(rule);
      await draw(rule, 320); if (!live()) return;
      q.classList.add('on');
      await pause(650); if (!live()) return;
    }

    // 2. the usual fixes: pencilled into the blank, crossed out, dropped into the "tried" row
    for (let i = 0; i < tried.length; i++) {
      const text = tried[i].textContent.trim();
      if (!instant) {
        const speed = Math.max(0.6, 1 - i * 0.14); // each try comes a little quicker than the last
        guess.classList.remove('out');
        guess.querySelectorAll('.ink').forEach((s) => s.remove());
        guessText.style.setProperty('--d', '0ms');
        guessText.classList.remove('on');
        guessText.textContent = text;
        guessText.getBoundingClientRect();
        blank.classList.add('has-guess');
        const ms = Math.max(240, text.length * 34) * speed;
        guessText.style.setProperty('--d', `${ms}ms`);
        guessText.classList.add('on');
        await pause(ms + 260 * speed); if (!live()) return;
        await strike(guess, i, 230 * speed); if (!live()) return;
        await pause(200 * speed); if (!live()) return;
        guess.classList.add('out');
      }
      hero.classList.add('has-tried');
      tried[i].classList.add('on');
      strike(tried[i], i, 0, true, true);
      await pause(300); if (!live()) return;
    }

    // 3. the answer: the "?" comes back for a beat, then the mark is sketched and inked; the sum closes up
    if (!instant) {
      guessText.textContent = '';
      blank.classList.remove('has-guess');
      await pause(700); if (!live()) return;
    }
    hero.classList.add('is-answered');
    const sk = sketchy(measure, MARK, { width: 1, jitter: 0.7, step: 2 });
    sketchG.appendChild(sk);
    await draw(sk, 650, instant); if (!live()) return;
    hero.classList.add('is-inked');
    await pause(1250); if (!live()) return;
    { // a double pen rule under "Growth"
      const { svg, w, h } = overlay(growth);
      const rule = sketchy(measure, [`M2 ${h * 0.97} L${w - 2} ${h * 0.94}`, `M${w * 0.12} ${h * 1.04} L${w - 6} ${h * 1.02}`], { pen: true, passes: 1, width: Math.max(2.2, h * 0.04), jitter: 1 });
      svg.appendChild(rule);
      await draw(rule, 380, instant); if (!live()) return;
    }

    // 4. the headline
    hero.classList.add('is-done');
    await pause(500); if (!live()) return;
    finished = true;
    onDone();
  }

  return {
    play: () => { finished = false; return play(false); },
    finish: () => play(true),
    get done() { return finished; },
  };
}
