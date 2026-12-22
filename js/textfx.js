/**
 * textfx.js — entrada de texto com SplitText, suave e natural.
 *
 *  title (chars): cada letra sobe de dentro de uma máscara com fade, stagger curto,
 *                 ease power4.out (começa rápido e "pousa" devagar, sem quique).
 *  lines:         parágrafos sobem linha a linha (máscara por linha) — leitura natural,
 *                 sem picotar a frase em letras.
 *
 * Re-split seguro: reverte o split anterior do mesmo elemento antes de criar outro
 * (senão o SplitText restaura o texto antigo).
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches &&
  new URLSearchParams(location.search).get('record') !== '1';

export function split(el, kind = 'title') {
  if (el._split) { el._split.revert(); el._split = null; }
  el._split = kind === 'title'
    ? SplitText.create(el, { type: 'words,chars', mask: 'chars' })
    : SplitText.create(el, { type: 'lines', mask: 'lines' });
  return el._split;
}

/** Anima a entrada. opts: { delay, dir (1 = de baixo, -1 = de cima) } */
export function textIn(el, kind = 'title', { delay = 0, dir = 1 } = {}) {
  if (!el) return gsap.timeline();
  if (REDUCED) return gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.5, delay });
  const s = split(el, kind);
  gsap.set(el, { opacity: 1 });
  if (kind === 'title') {
    return gsap.fromTo(s.chars,
      { yPercent: 100 * dir, opacity: 0 },
      { yPercent: 0, opacity: 1, duration: 1.15, ease: 'power4.out', stagger: { each: 0.022, ease: 'power1.in' }, delay, overwrite: true });
  }
  return gsap.fromTo(s.lines,
    { yPercent: 100 * dir, opacity: 0 },
    { yPercent: 0, opacity: 1, duration: 1.1, ease: 'power3.out', stagger: 0.09, delay, overwrite: true });
}

/** Liga a entrada ao scroll: [data-split] = título, [data-split-lines] = parágrafo. */
export function scrollTexts(ScrollTrigger) {
  const run = (el, kind) => {
    gsap.set(el, { opacity: 0 });
    ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => textIn(el, kind) });
  };
  document.querySelectorAll('[data-split]').forEach((el) => run(el, 'title'));
  document.querySelectorAll('[data-split-lines]').forEach((el) => run(el, 'lines'));
}
