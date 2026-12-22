/**
 * main.js — orquestração
 * Preloader -> intro (rasgo + queda da lata + título) -> scroll (Lenis + ScrollTrigger)
 * -> troca de sabor pinada -> cartas -> quiz -> CTA.
 * ?record=1 : modo gravação de Reels (sem cursor/scrollbar, sem preloader, scroll mais lento, som travado ligado).
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import Lenis from 'lenis';

import { FLAVORS, QUIZ, CONFIG, COLLECTION } from './data.js';
import { initCollection } from './collection.js';
import { CanScene } from './scene.js';
import { Claw } from './claw.js';
import { Sound } from './sound.js';
import { initCards } from './cards.js';
import { initQuiz } from './quiz.js';
import { initCursor } from './cursor.js';

gsap.registerPlugin(ScrollTrigger, SplitText, ScrambleTextPlugin);

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;

const RECORD = new URLSearchParams(location.search).get('record') === '1';
const REDUCED = !RECORD && matchMedia('(prefers-reduced-motion: reduce)').matches;
const mqMobile = matchMedia('(max-width: 767px)');
const N = FLAVORS.length;
if (RECORD) root.classList.add('record');
if (REDUCED) root.classList.add('reduced');
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

/* ---------------- Lenis (smooth scroll) integrado ao ScrollTrigger ---------------- */
const lenis = new Lenis({
  lerp: RECORD ? 0.05 : 0.1,
  wheelMultiplier: RECORD ? 0.55 : 1,
  touchMultiplier: RECORD ? 0.8 : 1,
  syncTouch: RECORD,          // no modo gravação o toque também fica "amanteigado"
  syncTouchLerp: 0.06,
});
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((t) => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);
lenis.stop();

/* ---------------- DOM gerado a partir do data.js ---------------- */
const stage = $('.stage');
stage.insertAdjacentHTML('afterbegin', `
  <video class="stage__video is-on" data-key="hero" muted playsinline loop preload="none"
         poster="${CONFIG.heroPoster}" data-src="${CONFIG.heroVideo}"></video>
  ${FLAVORS.map((f, i) => `<video class="stage__video" data-key="${i}" muted playsinline loop preload="none"
         poster="${f.poster}" data-src="${f.video}"></video>`).join('')}`);
$('.stage__splashes').innerHTML = FLAVORS.map((f, i) =>
  `<img class="stage__splash" data-i="${i}" src="${f.splash}" alt="" decoding="async">`).join('');
$('.rail').innerHTML = FLAVORS.map((f, i) =>
  `<button type="button" class="rail__item" data-i="${i}" style="--c:${f.accent}" aria-label="Ir para ${f.name}">
     <span class="mono">${f.num}</span><span class="rail__name">${f.name}</span></button>`).join('');

const videos = $$('.stage__video');
const videoFor = (key) => videos.find((v) => v.dataset.key === String(key));

/* ---------------- Módulos ---------------- */
const scene = new CanScene($('#webgl'), { mobile: mqMobile.matches, reduced: REDUCED });
if (import.meta.env.DEV) window.__scene = scene; // só para depuração local
const claw = new Claw($('#claw'));
const sound = new Sound($('#sound'), { locked: RECORD });
const cardsApi = initCards($('.cards'), FLAVORS, { sound, reduced: REDUCED });
initCollection($('#colecao'), COLLECTION, { sound, reduced: REDUCED });
let cans = [];

/* ---------------- Tema por sabor ---------------- */
function setAccent(f, duration = 0.9) {
  gsap.to(root, { '--accent': f.accent, '--accent2': f.accent2, duration, ease: 'power2.out' });
}

/* ---------------- Vídeos: lazy + só o ativo toca ---------------- */
function loadVideo(v) {
  return new Promise((res) => {
    if (!v) return res();
    if (v.dataset.loaded) return res();
    v.dataset.loaded = '1';
    v.src = v.dataset.src;
    const done = () => res();
    v.addEventListener('canplay', done, { once: true });
    v.addEventListener('error', done, { once: true });
    setTimeout(done, 6000); // rede lenta: segue com o poster
    v.load();
  });
}
let activeVideo = 'hero';
let stageVisible = true;
function showVideo(key) {
  activeVideo = String(key);
  videos.forEach((v) => {
    const on = v.dataset.key === activeVideo;
    v.classList.toggle('is-on', on);
    if (on) { loadVideo(v).then(() => stageVisible && v.play().catch(() => {})); }
    else setTimeout(() => !v.classList.contains('is-on') && v.pause(), 900);
  });
}
function setStageVisible(on) {
  stageVisible = on;
  const v = videoFor(activeVideo);
  if (on) { scene.start(); v && v.play().catch(() => {}); }
  else { scene.stop(); videos.forEach((x) => x.pause()); }
}

/* ---------------- Preloader ---------------- */
async function preload() {
  const pctEl = $('#pct');
  const liquid = $('.preloader__liquid');
  const total = 2 + N + 3; // normal map + rótulos + fontes + 2 vídeos
  let done = 0;
  const shown = { v: 0 };
  const tick = () => {
    done++;
    gsap.to(shown, {
      v: Math.round((done / total) * 100), duration: 0.6, ease: 'power2.out', overwrite: true,
      onUpdate: () => { pctEl.textContent = Math.round(shown.v); liquid.style.setProperty('--p', shown.v / 100); },
    });
  };
  await Promise.all([
    scene.load(FLAVORS, CONFIG.normalMap, tick, CONFIG.hero).then(() => scene.showHero(true)),
    document.fonts.ready.then(tick),
    loadVideo(videoFor('hero')).then(tick),
    loadVideo(videoFor(0)).then(tick),
  ]);
  buildCtaCans();
  await new Promise((r) => gsap.to(shown, {
    v: 100, duration: 0.4, onUpdate: () => { pctEl.textContent = Math.round(shown.v); liquid.style.setProperty('--p', shown.v / 100); }, onComplete: r,
  }));
  if (!RECORD) {
    await gsap.to('.preloader__inner', { y: -30, opacity: 0, duration: 0.5, ease: 'power3.in' });
  }
  $('.preloader').remove();
  // demais vídeos carregam depois, sem competir com o início
  setTimeout(() => FLAVORS.forEach((_, i) => i && setTimeout(() => loadVideo(videoFor(i)), i * 700)), 2500);
}

/* ---------------- Layout da lata por seção/breakpoint ---------------- */
const L = () => mqMobile.matches
  ? { hero: { nx: 0, ny: 0.2, h: 0.48 }, flavors: { nx: 0, ny: 0.37, h: 0.4 } }
  : { hero: { nx: 0, ny: 0.02, h: 0.72 }, flavors: { nx: -0.38, ny: 0, h: 0.74 } };
Object.assign(scene.state, L().hero);

/* ---------------- Intro (0–3s do Reels) ---------------- */
function intro() {
  setStageVisible(true);
  showVideo('hero');
  const title = $('.hero__title');
  const split = SplitText.create(title.querySelectorAll('.line'), { type: 'chars', mask: 'chars' });
  gsap.set(title, { opacity: 1 });

  const tl = gsap.timeline({
    onComplete: () => {
      lenis.start();
      // fotografa a lata 3D de cada sabor (quiz + CTA) quando a GPU já está livre
      setTimeout(() => scene.snapshotsAsync((i, url) => {
        cans[i] = url;
        const img = $$('.cta__can img')[i];
        if (img) img.src = url;
      }), 1200);
    },
  });
  tl.add(claw.reveal('#7CFF00', { reduced: REDUCED }), 0)
    .add(scene.dropIn(), 0.5)
    .add(() => sound.open(), 1.1)
    .from(split.chars, {
      yPercent: 110, rotateX: -90, transformOrigin: '50% 100%',
      duration: 1, ease: 'expo.out', stagger: 0.04,
    }, 1.05)
    .add(() => glitch(title), '-=0.35')
    .from('.hero__kicker, .hero__sub, .hero__scroll, .hud, .hero__marks', {
      y: 18, opacity: 0, duration: 0.9, ease: 'expo.out', stagger: 0.07,
    }, '-=0.5');
  if (REDUCED) tl.timeScale(2);
}

function glitch(el) {
  if (REDUCED) return;
  el.classList.add('is-glitch');
  setTimeout(() => el.classList.remove('is-glitch'), 420);
}

/* ---------------- Coreografia de scroll ---------------- */
function scrollChoreo() {
  // Hero -> Sabores: lata viaja para a posição da seção de sabores
  gsap.fromTo(scene.state,
    { nx: () => L().hero.nx, ny: () => L().hero.ny, h: () => L().hero.h },
    {
      nx: () => L().flavors.nx, ny: () => L().flavors.ny, h: () => L().flavors.h, ease: 'none',
      immediateRender: false,
      scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true, invalidateOnRefresh: true },
    });
  gsap.to('.hero__inner', {
    yPercent: -25, opacity: 0, ease: 'none',
    scrollTrigger: { trigger: '#hero', start: 'top top', end: '70% top', scrub: true },
  });

  // Entrando nos sabores: vídeo do sabor + número gigante + splash
  ScrollTrigger.create({
    trigger: '#flavors', start: 'top 55%',
    // hero = Monster original; entrando nos sabores, a lata vira o sabor atual (com rasgo)
    onEnter: () => {
      showVideo(current); stage.classList.add('is-flavors');
      scene.setFlavor(current); setAccent(FLAVORS[current]); claw.slash(FLAVORS[current].accent, { reduced: REDUCED });
    },
    onLeaveBack: () => { showVideo('hero'); stage.classList.remove('is-flavors'); scene.showHero(); },
  });

  // Seção principal pinada: cada trecho de scroll = 1 sabor
  const st = ScrollTrigger.create({
    trigger: '#flavors',
    start: 'top top',
    end: () => '+=' + innerHeight * (N - 1) * (RECORD ? 1.25 : 1),
    pin: '.flavors__pin',
    scrub: true,
    onUpdate: (self) => {
      const p = self.progress * (N - 1);
      if (!REDUCED) scene.state.spin = p * Math.PI * 2;  // 360° por sabor, no scrub
      const idx = Math.round(p);                         // troca no meio do giro
      if (idx !== current) changeFlavor(idx, idx > current ? 1 : -1);
      $('.rail').style.setProperty('--prog', self.progress);
    },
  });

  // Encaixe suave no sabor mais próximo quando o scroll para (feito pelo Lenis;
  // o snap do ScrollTrigger brigava com o smooth scroll e dava "puxão")
  let snapping = false;
  ScrollTrigger.addEventListener('scrollEnd', () => {
    if (REDUCED || snapping) return;
    const y = lenis.scroll;
    if (y <= st.start + 2 || y >= st.end - 2) return;
    const stepPx = (st.end - st.start) / (N - 1);
    const target = st.start + Math.round((y - st.start) / stepPx) * stepPx;
    if (Math.abs(target - y) < 3) return;
    snapping = true;
    setTimeout(() => (snapping = false), 1300);
    lenis.scrollTo(target, { duration: 0.95, easing: (t) => 1 - Math.pow(1 - t, 3), onComplete: () => (snapping = false) });
  });

  // Clique no trilho lateral
  $$('.rail__item').forEach((b) => b.addEventListener('click', () => {
    const i = +b.dataset.i;
    lenis.scrollTo(st.start + (st.end - st.start) * (i / (N - 1)), { duration: 1.4 });
  }));

  // Seções sólidas cobrem a lata: pausa WebGL e vídeos (performance)
  ScrollTrigger.create({
    trigger: '#cartas', start: 'top top',
    onEnter: () => setStageVisible(false),
    onLeaveBack: () => setStageVisible(true),
  });

  // Reveals genéricos: algo acontece a cada 1–2s de scroll
  $$('[data-split]').forEach((el) => {
    const s = SplitText.create(el, { type: 'chars,words', mask: 'chars' });
    gsap.from(s.chars, {
      yPercent: 110, duration: 1, ease: 'expo.out', stagger: 0.025,
      scrollTrigger: { trigger: el, start: 'top 85%' },
    });
  });
  $$('[data-reveal]').forEach((el) => gsap.from(el, {
    y: 40, opacity: 0, duration: 1, ease: 'expo.out',
    scrollTrigger: { trigger: el, start: 'top 88%' },
  }));
  gsap.from('.cta__can', {
    y: 120, rotate: (i) => (i - 2) * 10, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.08,
    scrollTrigger: { trigger: '.cta__cans', start: 'top 85%' },
  });
}

/* ---------------- Troca de sabor ---------------- */
let current = 0;
let swapTl;
let nameSplit; // guardamos o split para reverter antes de trocar o texto (senão o SplitText restaura o nome antigo)
function changeFlavor(i, dir = 1) {
  current = i;
  const f = FLAVORS[i];
  scene.setFlavor(i);
  setAccent(f);
  if (stage.classList.contains('is-flavors')) showVideo(i);
  claw.slash(f.accent, { reduced: REDUCED });
  sound.open();
  $$('.stage__splash').forEach((s) => s.classList.toggle('is-on', +s.dataset.i === i));
  $$('.rail__item').forEach((b) => b.classList.toggle('is-active', +b.dataset.i === i));

  // painel de texto
  const panel = $('.flavors__panel');
  const name = $('.flavors__name', panel);
  const num = $('.stage__num-in');
  if (swapTl) swapTl.progress(1).kill();
  swapTl = gsap.timeline();
  swapTl.to([name, '.flavors__phrase', '.flavors__tag'], {
    yPercent: -40 * dir, opacity: 0, duration: 0.22, ease: 'power3.in', stagger: 0.03,
  })
    .to(num, { y: -40 * dir, opacity: 0, duration: 0.22 }, 0)
    .add(() => {
      $('.flavors__idx').textContent = `SABOR ${f.num}`;
      $('.flavors__line').textContent = f.line;
      if (nameSplit) { nameSplit.revert(); nameSplit = null; }
      name.textContent = f.name;
      $('.flavors__phrase').textContent = f.phrase;
      num.textContent = f.num;
      const s = (nameSplit = SplitText.create(name, { type: "words,chars", mask: "chars" }));
      gsap.set([name, '.flavors__phrase', '.flavors__tag'], { yPercent: 0, opacity: 1 });
      gsap.from(s.chars, { yPercent: 105 * dir, duration: 0.8, ease: 'expo.out', stagger: 0.025 });
      gsap.from(['.flavors__tag', '.flavors__phrase'], { y: 16 * dir, opacity: 0, duration: 0.7, ease: 'expo.out', stagger: 0.05 });
      gsap.fromTo(num, { y: 60 * dir, opacity: 0 }, { y: 0, opacity: 1, duration: 1, ease: 'expo.out' });
      setStats(f);
    });
}

function setStats(f) {
  [['sweet', f.stats.sweet], ['fresh', f.stats.fresh], ['intensity', f.stats.intensity]].forEach(([k, v], j) => {
    const row = $(`.stat[data-k="${k}"]`);
    const out = $('b', row);
    const o = { v: +out.textContent || 0 };
    gsap.to($('i', row), { scaleX: v / 100, duration: 1, ease: 'expo.out', delay: j * 0.06 });
    gsap.to(o, { v, duration: 1, ease: 'expo.out', delay: j * 0.06, onUpdate: () => (out.textContent = Math.round(o.v)) });
  });
}

/* ---------------- CTA ---------------- */
function buildCtaCans() {
  $('.cta__cans').innerHTML = FLAVORS.map((f, i) => `
    <figure class="cta__can" style="--c:${f.accent}">
      <img src="${f.can || f.ref}" alt="Lata ${f.name}" width="160" height="348">
      <figcaption><span class="cta__num">${f.num}</span><span class="mono">${f.name}</span></figcaption>
    </figure>`).join('');
}
function ctaFx() {
  $('#follow').href = CONFIG.instagram;
  $('#site').href = CONFIG.whatsapp;
  const el = $('.cta__scramble');
  if (REDUCED) { el.textContent = 'SABOR #07 // EM BREVE'; return; }
  gsap.timeline({ repeat: -1, repeatDelay: 1.6 })
    .to(el, { duration: 1.1, scrambleText: { text: 'SABOR #07 // ▓▓▓▓▓▓▓▓', chars: '01<>/#*', speed: 0.5 } })
    .to(el, { duration: 1.4, scrambleText: { text: 'SABOR #07 // EM BREVE', chars: 'XO#/<>01', speed: 0.4 } }, '+=0.8');
}

/* ---------------- Entrada: mouse e giroscópio ---------------- */
function inputs() {
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    scene.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  }, { passive: true });

  const onOrient = (e) => {
    if (e.gamma == null) return;
    const gx = Math.max(-1, Math.min(1, e.gamma / 25));
    const gy = Math.max(-1, Math.min(1, (e.beta - 50) / 25));
    scene.setPointer(gx, gy);
    cardsApi.gyro(e.beta, e.gamma);
  };
  const DOE = window.DeviceOrientationEvent;
  if (!DOE || REDUCED) return;
  if (typeof DOE.requestPermission === 'function') {
    // iOS: precisa de um toque do usuário
    const ask = () => {
      DOE.requestPermission().then((s) => s === 'granted' && addEventListener('deviceorientation', onOrient)).catch(() => {});
      removeEventListener('touchend', ask);
    };
    addEventListener('touchend', ask, { once: true });
  } else {
    addEventListener('deviceorientation', onOrient);
  }
}

/* ---------------- Boot ---------------- */
(async function boot() {
  initQuiz({
    stage: $('.quiz__stage'), overlay: $('.result'), flavors: FLAVORS, questions: QUIZ, sound,
    getCans: () => FLAVORS.map((f, i) => cans[i] || f.can), reduced: REDUCED,
    onResult: (i) => { setAccent(FLAVORS[i]); lenis.stop(); },
    onClose: () => lenis.start(),
  });
  setStats(FLAVORS[0]);
  $$('.stage__splash')[0].classList.add('is-on');
  $$('.rail__item')[0].classList.add('is-active');
  setAccent(FLAVORS[0], 0);
  ctaFx();
  initCursor();
  inputs();
  try {
    await preload();
  } catch (err) {
    console.error('[preload]', err);
    $('.preloader')?.remove();
  }
  scrollChoreo();
  ScrollTrigger.refresh();
  intro();
})();

// troca de breakpoint (girar o tablet, redimensionar) recalcula as posições
mqMobile.addEventListener('change', () => ScrollTrigger.refresh());
