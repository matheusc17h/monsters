/**
 * collection.js — carrossel 3D da coleção (1ª seção depois do hero)
 *
 * ESTEIRA: latas sem fundo correndo em loop. A cada frame cada lata recebe
 * rotateY / translateZ / brilho pela distância ao centro (efeito cilindro).
 *
 * DESTAQUE (hover no desktop, toque no mobile):
 *  - a esteira para e o fundo da seção escurece
 *  - a lata "voa" da esteira até o centro-esquerda e cresce (animação FLIP)
 *  - à direita entra o painel: nº, tag, sabor, texto curto e notas
 *  - ‹ › (ou setas do teclado) trocam de lata sem fechar; ✕ / Esc / clique no fundo fecham
 * Tudo DOM + transform (sem vídeo).
 */
import gsap from 'gsap';
import { textIn } from './textfx.js';

export function initCollection(root, items, { sound, reduced = false } = {}) {
  const track = root.querySelector('.collection__track');
  const N = items.length;
  const pad = (n) => String(n).padStart(2, '0');

  // ---------- esteira (2 cópias = loop sem emenda) ----------
  const html = items.map((c, i) => `
    <button type="button" class="can-card" data-i="${i}" style="--c:${c.color}" aria-label="Ver ${c.name}">
      <span class="can-card__float"><img src="${c.img}" alt="Lata ${c.name}" draggable="false" loading="lazy" decoding="async"></span>
      <span class="can-card__shadow" aria-hidden="true"></span>
    </button>`).join('');
  track.innerHTML = html + html.replace(/<button /g, '<button tabindex="-1" aria-hidden="true" ');
  const cards = [...track.querySelectorAll('.can-card')];
  cards.forEach((c, k) => c.style.setProperty('--d', `${(k % N) * -0.37}s`));

  // ---------- camada de destaque ----------
  const focus = document.createElement('div');
  focus.className = 'cfocus';
  focus.setAttribute('role', 'dialog');
  focus.setAttribute('aria-modal', 'false');
  focus.setAttribute('aria-label', 'Sabor em destaque');
  focus.innerHTML = `
    <div class="cfocus__backdrop"></div>
    <div class="cfocus__can"><img alt=""><span class="cfocus__glow" aria-hidden="true"></span></div>
    <div class="cfocus__panel">
      <p class="cfocus__count mono"><span class="cfocus__n">01</span> / ${pad(N)}</p>
      <p class="cfocus__tag mono"></p>
      <h3 class="cfocus__name"></h3>
      <p class="cfocus__desc"></p>
      <ul class="cfocus__notes"></ul>
      <div class="cfocus__nav">
        <button type="button" class="cfocus__btn" data-dir="-1" aria-label="Lata anterior">‹</button>
        <button type="button" class="cfocus__btn" data-dir="1" aria-label="Próxima lata">›</button>
        <button type="button" class="cfocus__btn cfocus__close mono" aria-label="Fechar destaque">FECHAR ✕</button>
      </div>
    </div>`;
  root.appendChild(focus);
  const fImg = focus.querySelector('.cfocus__can img');
  const fCan = focus.querySelector('.cfocus__can');
  const fPanel = focus.querySelector('.cfocus__panel');
  const panelEls = () => focus.querySelectorAll('.cfocus__count, .cfocus__tag, .cfocus__name, .cfocus__desc, .cfocus__notes li, .cfocus__nav');

  let x = 0, speed = 1, targetSpeed = 1, half = 0, visible = false;
  let openIdx = -1, sourceCard = null, hoverTimer = null, closing = false, swapping = false;
  const BASE = window.matchMedia('(max-width: 767px)').matches ? 38 : 60; // px/s

  function fill(i) {
    const c = items[i];
    root.style.setProperty('--c', c.color);
    focus.querySelector('.cfocus__n').textContent = pad(i + 1);
    focus.querySelector('.cfocus__tag').textContent = c.tag;
    const nm = focus.querySelector('.cfocus__name'), ds = focus.querySelector('.cfocus__desc');
    [nm, ds].forEach((el) => { if (el._split) { el._split.revert(); el._split = null; } });
    nm.textContent = c.name;
    ds.textContent = c.desc || '';
    focus.querySelector('.cfocus__notes').innerHTML = (c.notes || []).map((n) => `<li>${n}</li>`).join('');
    fImg.src = c.img;
    fImg.alt = `Lata ${c.name}`;
  }

  // flutuação contínua da lata grande (no <img>, separado do FLIP que anima o wrapper)
  if (!reduced) gsap.to(fImg, { y: -12, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  const panelIn = (delay = 0) => {
    const name = focus.querySelector('.cfocus__name');
    const desc = focus.querySelector('.cfocus__desc');
    const rest = [...panelEls()].filter((el) => el !== name && el !== desc);
    gsap.set([name, desc], { y: 0, opacity: 1 });
    textIn(name, 'title', { delay: delay + 0.05 });
    textIn(desc, 'lines', { delay: delay + 0.2 });
    return gsap.fromTo(rest, { y: 14, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.9, ease: 'power3.out', stagger: 0.05, delay, overwrite: true });
  };

  /** lata (das 2 cópias) mais perto do centro da tela para um índice */
  function cardFor(i) {
    const cx = window.innerWidth / 2;
    let best = null, bd = Infinity;
    cards.forEach((c, k) => {
      if (+c.dataset.i !== i) return;
      const d = Math.abs(trackLeft + x + centers[k] - cx);
      if (d < bd) { bd = d; best = c; }
    });
    return best;
  }

  /**
   * Abre o destaque: a lata sai da esteira e vai até o lugar grande (FLIP).
   * x e y com curvas diferentes = trajetória em arco (mais natural que linha reta).
   */
  function open(card) {
    const i = +card.dataset.i;
    if (openIdx !== -1) return;
    openIdx = i;
    sourceCard = card;
    card.classList.add('is-source');
    targetSpeed = 0;                        // desacelera com inércia (ver ticker)
    fill(i);
    root.classList.add('is-focus');
    focus.classList.add('is-open');
    sound && sound.clink();

    const from = card.querySelector('img').getBoundingClientRect();
    gsap.set(fCan, { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 });
    const to = fImg.getBoundingClientRect();
    gsap.fromTo('.cfocus__backdrop', { opacity: 0 }, { opacity: 1, duration: 0.7, ease: 'power2.out' });
    if (to.width && !reduced) {
      const dx = from.left - to.left + (from.width - to.width) / 2;
      const dy = from.top - to.top + (from.height - to.height) / 2;
      gsap.fromTo(fCan, { x: dx }, { x: 0, duration: 0.95, ease: 'power3.out', overwrite: 'auto' });
      gsap.fromTo(fCan, { y: dy }, { y: 0, duration: 0.95, ease: 'power2.inOut', overwrite: 'auto' });
      gsap.fromTo(fCan, { scale: from.height / to.height, rotate: -5 },
        { scale: 1, rotate: 0, duration: 1.05, ease: 'expo.out', overwrite: 'auto' });
    } else {
      gsap.fromTo(fCan, { opacity: 0 }, { opacity: 1, duration: 0.5 });
    }
    panelIn(0.3);
  }

  function close() {
    if (openIdx === -1 || closing) return;
    clearTimeout(hoverTimer);
    closing = true;
    const card = sourceCard;
    const done = () => {
      focus.classList.remove('is-open');
      root.classList.remove('is-focus');
      root.style.removeProperty('--c');
      if (card) card.classList.remove('is-source');
      openIdx = -1; closing = false;
      targetSpeed = 1;                      // volta a acelerar devagar
    };
    gsap.to(panelEls(), { y: 12, opacity: 0, duration: 0.3, ease: 'power2.in', stagger: 0.02, overwrite: true });
    gsap.to('.cfocus__backdrop', { opacity: 0, duration: 0.6, delay: 0.15, ease: 'power2.inOut' });
    const from = fImg.getBoundingClientRect();
    const to = card && card.querySelector('img').getBoundingClientRect();
    if (to && to.width && to.right > 0 && to.left < innerWidth && !reduced) {
      const dx = to.left - from.left + (to.width - from.width) / 2;
      const dy = to.top - from.top + (to.height - from.height) / 2;
      gsap.to(fCan, { x: `+=${dx}`, duration: 0.75, ease: 'power3.inOut', overwrite: 'auto' });
      gsap.to(fCan, { y: `+=${dy}`, duration: 0.75, ease: 'power2.inOut', overwrite: 'auto' });
      gsap.to(fCan, { scale: to.height / from.height, duration: 0.75, ease: 'power3.inOut', overwrite: 'auto', onComplete: done });
    } else {
      gsap.to(fCan, { opacity: 0, duration: 0.4, overwrite: 'auto', onComplete: done });
    }
  }

  /** Troca de lata dentro do destaque: a atual sai de lado, a nova entra do outro. */
  function step(dir) {
    if (openIdx < 0 || closing || swapping) return;
    swapping = true;
    const next = (openIdx + dir + N) % N;
    gsap.to(panelEls(), { y: -10, opacity: 0, duration: 0.22, ease: 'power2.in', overwrite: true });
    gsap.to(fCan, {
      x: -70 * dir, opacity: 0, rotate: -4 * dir, duration: 0.3, ease: 'power2.in', overwrite: 'auto',
      onComplete: () => {
        if (sourceCard) sourceCard.classList.remove('is-source');
        sourceCard = cardFor(next);
        if (sourceCard) sourceCard.classList.add('is-source');
        openIdx = next;
        fill(next);
        sound && sound.clink();
        gsap.fromTo(fCan, { x: 70 * dir, opacity: 0, rotate: 4 * dir, scale: 0.96 },
          { x: 0, opacity: 1, rotate: 0, scale: 1, duration: 0.8, ease: 'expo.out', overwrite: 'auto',
            onComplete: () => { swapping = false; } });
        panelIn(0.08);
      },
    });
  }

  // ---------- eventos ----------
  cards.forEach((card) => {
    // hover com pequena espera: passar o mouse "de passagem" não abre
    card.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => open(card), 160);
    });
    card.addEventListener('pointerleave', () => clearTimeout(hoverTimer));
    card.addEventListener('click', () => { clearTimeout(hoverTimer); open(card); }); // toque / teclado
  });
  focus.querySelector('.cfocus__backdrop').addEventListener('click', close);
  focus.querySelector('.cfocus__close').addEventListener('click', close);
  focus.querySelectorAll('[data-dir]').forEach((b) => b.addEventListener('click', () => step(+b.dataset.dir)));
  root.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') close(); }); // saiu da seção
  window.addEventListener('keydown', (e) => {
    if (openIdx < 0) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  });
  // lata grande: parallax leve com o mouse (deslocamento, não rotação: é uma foto plana)
  const pxTo = gsap.quickTo(fImg, 'x', { duration: 1.1, ease: 'power3.out' });
  const glowTo = gsap.quickTo(focus.querySelector('.cfocus__glow'), 'x', { duration: 1.1, ease: 'power3.out' });
  focus.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || reduced) return;
    const k = e.clientX / innerWidth - 0.5;
    pxTo(k * 18); glowTo(k * -10);
  });

  // ---------- medidas em cache (sem ler layout a cada frame) ----------
  let centers = [], trackLeft = 0, cardW = 0;
  const measure = () => {
    half = track.scrollWidth / 2;
    centers = cards.map((c) => c.offsetLeft + c.offsetWidth / 2);
    cardW = cards[0] ? cards[0].offsetWidth : 0;
    trackLeft = track.parentElement.getBoundingClientRect().left;
  };
  measure();
  window.addEventListener('resize', measure);
  cards.forEach((c) => c.querySelector('img').addEventListener('load', measure, { once: true }));

  new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    if (!visible) close();
  }, { rootMargin: '100px' }).observe(root);

  if (reduced) { root.classList.add('is-static'); return; }

  gsap.ticker.add((time, deltaMs) => {
    if (!visible || !half) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const rate = targetSpeed < speed ? 4.5 : 1.4;  // parar ~0.5s / voltar ~1.5s
    speed += (targetSpeed - speed) * (1 - Math.exp(-dt * rate));
    x -= BASE * speed * dt;
    if (x <= -half) x += half;
    track.style.transform = `translate3d(${x}px,0,0)`;
    const cx = window.innerWidth / 2;
    const span = Math.max(window.innerWidth * 0.55, 320);
    for (let k = 0; k < cards.length; k++) {
      const sx = trackLeft + x + centers[k];
      if (sx < -cardW * 2 || sx > window.innerWidth + cardW * 2) continue;
      const o = Math.max(-1.4, Math.min(1.4, (sx - cx) / span));
      const card = cards[k];
      card.style.setProperty('--arc', `${(o * o * 22).toFixed(1)}px`);
      card.style.setProperty('--tz', `${(-Math.abs(o) * 90).toFixed(1)}px`);
      card.style.setProperty('--sc', (1 - Math.min(1, Math.abs(o)) * 0.14).toFixed(3));
      card.style.setProperty('--dim', (1 - Math.min(1, Math.abs(o)) * 0.45).toFixed(3));
    }
  });
}
