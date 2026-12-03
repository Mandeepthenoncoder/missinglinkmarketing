import { createStory } from './story.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement;
const body = document.body;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canHover = window.matchMedia('(hover: hover)').matches;

// =========================================================
// Hero: a sketchbook story in two voices (js/story.js). The buttons are there from the start;
// a click on the story, a scroll or a key press skips straight to the finished page.
// =========================================================
const hero = $('.hero');
const header = $('.site-header');
const replay = $('.hero-replay');
const tale = createStory({
  story: $('.story'),
  sketch: $('.sketch'),
  onDone: () => { hero.classList.add('is-done'); replay.hidden = false; },
});
setTimeout(() => header.classList.add('is-ready'), 200);
setTimeout(() => hero.classList.add('cta-on'), reducedMotion ? 0 : 900);
let skipped = false;
const start = () => (reducedMotion || skipped ? tale.finish() : tale.play());
// wait for the handwriting font, so the words do not change shape as they are written
(document.fonts && document.fonts.load ? Promise.race([document.fonts.load('500 40px Caveat'), new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve())
  .then(() => setTimeout(start, reducedMotion ? 0 : 350));
replay.addEventListener('click', () => { replay.hidden = true; hero.classList.remove('is-done'); tale.play(); });

// skip: once someone clicks the story, scrolls or presses a key, show the finished page
const skip = () => { if (skipped || tale.done || hero.classList.contains('is-done')) return; skipped = true; tale.finish(); };
hero.addEventListener('click', (e) => { if (!e.target.closest('a, button')) skip(); });
window.addEventListener('wheel', skip, { passive: true, once: true });
window.addEventListener('touchmove', skip, { passive: true, once: true });
window.addEventListener('keydown', (e) => { if (['ArrowDown', 'PageDown', ' ', 'End'].includes(e.key)) skip(); }, { once: true });
if (location.search.includes('debug')) window.tale = tale;


// =========================================================
// Reveal once, from a visible default; siblings follow one another
// =========================================================
const revealIO = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (!en.isIntersecting) return;
    en.target.classList.add('is-seen');
    revealIO.unobserve(en.target);
  });
}, { rootMargin: '0px 0px -12% 0px' });
$$('[data-reveal]').forEach((el) => {
  const sibs = [...el.parentElement.children].filter((c) => c.hasAttribute('data-reveal'));
  el.style.setProperty('--d', `${Math.min(sibs.indexOf(el), 4) * 0.08}s`);
  revealIO.observe(el);
});

// the three strengths link up, one after another, when the band comes into view
const strengths = $('.strengths');
new IntersectionObserver(([en], io) => {
  if (!en.isIntersecting) return;
  io.disconnect();
  [1, 2, 3].forEach((i) => setTimeout(() => strengths.classList.add(`lit-${i}`), 250 + i * 320));
  setTimeout(() => strengths.classList.remove('lit-1', 'lit-2', 'lit-3'), 2800);
}, { threshold: 0.35 }).observe(strengths);

// =========================================================
// Current section in the nav
// =========================================================
const navLinks = $$('[data-nav]');
const navIO = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    const link = navLinks.find((l) => l.getAttribute('href') === `#${en.target.id}`);
    if (!link) return;
    link.classList.toggle('is-current', en.isIntersecting);
    if (en.isIntersecting) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
  });
}, { rootMargin: '-45% 0px -50% 0px' });
['services', 'work', 'approach', 'team'].forEach((id) => navIO.observe($(`#${id}`)));

// =========================================================
// Links: a service row picks the form's topic; the menu closes on navigation
// =========================================================
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  if (a.dataset.need) $('#f-need').value = a.dataset.need;
  closeMenu();
  if (a.getAttribute('href') === '#diagnostic') setTimeout(() => $('#f-name').focus({ preventScroll: true }), 900);
});

const burger = $('.burger');
const menu = $('#menu');
function closeMenu() {
  if (!body.classList.contains('menu-open')) return;
  body.classList.remove('menu-open');
  burger.setAttribute('aria-expanded', 'false');
  burger.setAttribute('aria-label', 'Open menu');
  menu.setAttribute('aria-hidden', 'true');
}
burger.addEventListener('click', () => {
  if (body.classList.contains('menu-open')) return closeMenu();
  body.classList.add('menu-open');
  burger.setAttribute('aria-expanded', 'true');
  burger.setAttribute('aria-label', 'Close menu');
  menu.setAttribute('aria-hidden', 'false');
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

// =========================================================
// Questions: one answer open at a time
// =========================================================
const items = $$('.qa');
items.forEach((qa) => qa.querySelector('.q').addEventListener('click', () => {
  const open = !qa.classList.contains('is-open');
  items.forEach((o) => { o.classList.remove('is-open'); o.querySelector('.q').setAttribute('aria-expanded', 'false'); });
  qa.classList.toggle('is-open', open);
  qa.querySelector('.q').setAttribute('aria-expanded', String(open));
}));

// =========================================================
// Diagnostic: the form builds the link
// =========================================================
const form = $('.diag-form');
const builder = $('.builder');
const status = $('.builder-status');
const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
function updateBuilder() {
  if (builder.classList.contains('has-bar')) return;
  const name = $('#f-name').value.trim();
  const email = $('#f-email').value.trim();
  const org = $('#f-org').value.trim();
  builder.classList.toggle('has-left', Boolean(name));
  builder.classList.toggle('has-right', emailOk(email));
  builder.classList.toggle('has-gap', Boolean(name && emailOk(email) && org));
  const done = [Boolean(name), emailOk(email), Boolean(org)].filter(Boolean).length;
  status.textContent = done === 3 ? 'One link missing. Send the request to complete it.' : `${done} of 3 details in. Fill in the form to complete the link.`;
}
function setError(input, msg) {
  const field = input.closest('.field');
  field.classList.toggle('has-error', Boolean(msg));
  field.querySelector('.field-error').textContent = msg || '';
  input.setAttribute('aria-invalid', msg ? 'true' : 'false');
}
function validate(input) {
  const v = input.value.trim();
  if (input.required && !v) return setError(input, `Please add your ${input.labels[0].textContent.toLowerCase()}.`), false;
  if (input.type === 'email' && !emailOk(v)) return setError(input, 'Please enter a valid email, like name@company.com.'), false;
  setError(input, '');
  return true;
}
$$('input', form).forEach((i) => {
  i.addEventListener('input', () => { updateBuilder(); if (i.getAttribute('aria-invalid') === 'true') validate(i); });
  i.addEventListener('blur', () => i.value && validate(i));
});
updateBuilder();
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const inputs = $$('input', form);
  const ok = inputs.map(validate).every(Boolean);
  if (!ok) { inputs.find((i) => i.getAttribute('aria-invalid') === 'true').focus(); return; }
  builder.classList.remove('has-gap');
  builder.classList.add('has-bar');
  status.textContent = 'Link complete. Opening your email app.';
  const d = Object.fromEntries(new FormData(form));
  const bodyText = `Name: ${d.name}\nWork email: ${d.email}\nOrganisation: ${d.org}\nNeeds help with: ${d.need}`;
  const success = $('.form-success', form);
  success.hidden = false;
  success.textContent = `Thanks, ${d.name.split(' ')[0]}. Your email app is opening with the request addressed to hello@mlinkm.com.`;
  setTimeout(() => {
    window.location.href = `mailto:hello@mlinkm.com?subject=${encodeURIComponent('Diagnostic request from ' + d.org)}&body=${encodeURIComponent(bodyText)}`;
  }, 900);
});
