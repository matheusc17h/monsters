/**
 * collection.js — carrossel 3D da coleção (1ª seção depois do hero)
 *
 * Esteira infinita de latas sem fundo. A cada frame, cada lata recebe rotateY /
 * translateZ / escala conforme a distância até o centro da tela (efeito cilindro).
 * Hover (desktop) ou toque (mobile): a esteira desacelera, a lata flutua à frente,
 * as outras apagam e o nome do sabor aparece grande na cor dele.
 * Não é vídeo: tudo é DOM + transform (leve e nítido).
 */
import gsap from 'gsap';

export function initCollection(root, items, { sound, reduced = false } = {}) {
  const track = root.querySelector('.collection__track');
  const readName = root.querySelector('.collection__name');
  const readTag = root.querySelector('.collection__tag');
  const defaultName = readName.textContent;
  const defaultTag = readTag.textContent;

  // 2 cópias da lista = loop sem emenda
  const html = items.map((c, i) => `
    <button type="button" class="can-card" data-i="${i}" style="--c:${c.color}" aria-label="${c.name}">
      <span class="can-card__float"><img src="${c.img}" alt="Lata ${c.name}" draggable="false" loading="lazy" decoding="async"></span>
      <span class="can-card__shadow" aria-hidden="true"></span>
      <span class="can-card__label mono">${c.name}</span>
    </button>`).join('');
  track.innerHTML = html + html.replace(/<button /g, '<button tabindex="-1" aria-hidden="true" ');
  const cards = [...track.querySelectorAll('.can-card')];
  cards.forEach((c, k) => c.style.setProperty('--d', `${(k % items.length) * -0.37}s`)); // flutuação dessincronizada

  let x = 0, speed = 1, targetSpeed = 1, half = 0, active = null, visible = false;
  const BASE = window.matchMedia('(max-width: 767px)').matches ? 38 : 60; // px/s

  // posições em cache (evita ler layout a cada frame)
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

  function show(card) {
    const c = items[+card.dataset.i];
    if (active === card) return;
    if (active) active.classList.remove('is-active');
    active = card;
    card.classList.add('is-active');
    track.classList.add('has-active');
    root.style.setProperty('--c', c.color);
    targetSpeed = 0.08;
    readName.textContent = c.name;
    readTag.textContent = c.tag;
    gsap.fromTo([readName, readTag], { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.6, ease: 'expo.out', stagger: 0.05, overwrite: true });
    sound && sound.clink();
  }
  function hide() {
    if (!active) return;
    active.classList.remove('is-active');
    active = null;
    track.classList.remove('has-active');
    root.style.removeProperty('--c');
    targetSpeed = 1;
    readName.textContent = defaultName;
    readTag.textContent = defaultTag;
  }

  cards.forEach((card) => {
    card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(card); });
    card.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
    card.addEventListener('focus', () => show(card));
    card.addEventListener('blur', hide);
    card.addEventListener('click', () => (active === card ? hide() : show(card))); // toque no mobile
    // inclinação seguindo o mouse dentro da lata
    card.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || reduced) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--tilt', `${((e.clientX - r.left) / r.width - 0.5) * 26}deg`);
    });
  });

  // só anima quando a seção está na tela
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { rootMargin: '100px' }).observe(root);

  if (reduced) { root.classList.add('is-static'); return; }

  gsap.ticker.add((time, deltaMs) => {
    if (!visible || !half) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    speed += (targetSpeed - speed) * 0.08;
    x -= BASE * speed * dt;
    if (x <= -half) x += half;
    track.style.transform = `translate3d(${x}px,0,0)`;

    // efeito cilindro: rotação/profundidade pela distância ao centro
    const cx = window.innerWidth / 2;
    const span = Math.max(window.innerWidth * 0.55, 320);
    for (let k = 0; k < cards.length; k++) {
      const card = cards[k];
      const sx = trackLeft + x + centers[k];
      if (sx < -cardW * 2 || sx > window.innerWidth + cardW * 2) continue;
      const o = Math.max(-1.4, Math.min(1.4, (sx - cx) / span));
      card.style.setProperty('--ry', `${(-o * 38).toFixed(2)}deg`);
      card.style.setProperty('--tz', `${(-Math.abs(o) * 160).toFixed(1)}px`);
      card.style.setProperty('--dim', (1 - Math.min(1, Math.abs(o)) * 0.45).toFixed(3));
    }
  });
}
