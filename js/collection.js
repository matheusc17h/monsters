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
  let openIdx = -1, sourceCard = null, hoverTimer = null;
  const BASE = window.matchMedia('(max-width: 767px)').matches ? 38 : 60; // px/s

  function fill(i) {
    const c = items[i];
    root.style.setProperty('--c', c.color);
    focus.querySelector('.cfocus__n').textContent = pad(i + 1);
    focus.querySelector('.cfocus__tag').textContent = c.tag;
    focus.querySelector('.cfocus__name').textContent = c.name;
    focus.querySelector('.cfocus__desc').textContent = c.desc || '';
    focus.querySelector('.cfocus__notes').innerHTML = (c.notes || []).map((n) => `<li>${n}</li>`).join('');
    fImg.src = c.img;
    fImg.alt = `Lata ${c.name}`;
  }

  /** Abre o destaque saindo da lata clicada/sob o mouse (FLIP). */
  function open(card) {
    const i = +card.dataset.i;
    if (openIdx === i) return;
    const first = openIdx === -1;
    openIdx = i;
    if (sourceCard) sourceCard.classList.remove('is-source');
    sourceCard = card;
    card.classList.add('is-source');
    targetSpeed = 0; speed = 0;              // carrossel para na hora
    fill(i);
    root.classList.add('is-focus');
    focus.classList.add('is-open');
    sound && sound.clink();

    // FLIP: da posição da lata na esteira até o lugar grande
    const from = card.querySelector('img').getBoundingClientRect();
    gsap.set(fCan, { x: 0, y: 0, scale: 1, opacity: 1 });
    const to = fImg.getBoundingClientRect();
    if (first && to.width && !reduced) {
      gsap.fromTo(fCan,
        { x: from.left - to.left + (from.width - to.width) / 2, y: from.top - to.top + (from.height - to.height) / 2, scale: from.height / to.height },
        { x: 0, y: 0, scale: 1, duration: 0.85, ease: 'expo.out', overwrite: true });
    } else {
      gsap.fromTo(fCan, { opacity: 0, scale: 0.9, rotate: -6 }, { opacity: 1, scale: 1, rotate: 0, duration: 0.6, ease: 'expo.out', overwrite: true });
    }
    gsap.fromTo('.cfocus__backdrop', { opacity: first ? 0 : 1 }, { opacity: 1, duration: 0.5 });
    gsap.fromTo(panelEls(), { x: 40, opacity: 0 }, { x: 0, opacity: 1, duration: 0.7, ease: 'expo.out', stagger: 0.05, overwrite: true, delay: first ? 0.15 : 0 });
  }

  function close() {
    if (openIdx === -1) return;
    clearTimeout(hoverTimer);
    const card = sourceCard;
    openIdx = -1;
    const done = () => {
      focus.classList.remove('is-open');
      root.classList.remove('is-focus');
      root.style.removeProperty('--c');
      if (card) card.classList.remove('is-source');
      targetSpeed = 1;
    };
    // volta para a lata de origem, se ela ainda estiver visível
    const from = fImg.getBoundingClientRect();
    const to = card && card.querySelector('img').getBoundingClientRect();
    gsap.to(panelEls(), { x: 30, opacity: 0, duration: 0.3, ease: 'power3.in', overwrite: true });
    gsap.to('.cfocus__backdrop', { opacity: 0, duration: 0.45, delay: 0.1 });
    if (to && to.width && to.right > 0 && to.left < innerWidth && !reduced) {
      gsap.to(fCan, {
        x: `+=${to.left - from.left + (to.width - from.width) / 2}`, y: `+=${to.top - from.top + (to.height - from.height) / 2}`,
        scale: to.height / from.height, duration: 0.55, ease: 'power3.inOut', overwrite: true, onComplete: done,
      });
    } else {
      gsap.to(fCan, { opacity: 0, scale: 0.9, duration: 0.35, overwrite: true, onComplete: done });
    }
  }

  function step(dir) {
    if (openIdx === -1) return;
    const next = (openIdx + dir + N) % N;
    const card = cards.find((c) => +c.dataset.i === next && !c.hasAttribute('aria-hidden')) || cards[next];
    openIdx = -2; // força troca (não é a 1ª abertura)
    open(card);
    gsap.fromTo(fCan, { x: 60 * dir, opacity: 0 }, { x: 0, opacity: 1, duration: 0.6, ease: 'expo.out', overwrite: true });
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
    card.addEventListener('click', () => open(card));          // toque / teclado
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
  // lata grande acompanha o mouse levemente
  focus.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || reduced) return;
    const rx = (e.clientY / innerHeight - 0.5) * -8, ry = (e.clientX / innerWidth - 0.5) * 14;
    gsap.to(fImg, { rotateX: rx, rotateY: ry, duration: 0.8, ease: 'power3.out' });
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
    speed += (targetSpeed - speed) * 0.06;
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
      card.style.setProperty('--ry', `${(-o * 38).toFixed(2)}deg`);
      card.style.setProperty('--tz', `${(-Math.abs(o) * 160).toFixed(1)}px`);
      card.style.setProperty('--dim', (1 - Math.min(1, Math.abs(o)) * 0.45).toFixed(3));
    }
  });
}
