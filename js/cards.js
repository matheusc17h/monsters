/**
 * cards.js — cartas colecionáveis
 * Tilt 3D (mouse no desktop / giroscópio no mobile), brilho holográfico + reflexo
 * especular seguindo o cursor, flip 3D com a ficha técnica no verso.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export function initCards(root, flavors, { sound, reduced = false } = {}) {
  const total = String(flavors.length).padStart(2, '0');
  root.innerHTML = flavors.map((f) => cardHTML(f, total)).join('');
  const cards = [...root.querySelectorAll('.card')];

  cards.forEach((card) => {
    const set = (rx, ry, mx, my, o) => {
      card.style.setProperty('--rx', rx.toFixed(2) + 'deg');
      card.style.setProperty('--ry', ry.toFixed(2) + 'deg');
      card.style.setProperty('--mx', mx.toFixed(1) + '%');
      card.style.setProperty('--my', my.toFixed(1) + '%');
      card.style.setProperty('--o', o.toFixed(2));
      card.style.setProperty('--tx', ry.toFixed(2));
      card.style.setProperty('--ty', rx.toFixed(2));
    };
    card._set = set;
    const st = { rx: 0, ry: 0, mx: 50, my: 50, o: 0 };
    card._st = st;

    if (!reduced) {
      card.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        gsap.to(st, {
          rx: -(py - 0.5) * 24, ry: (px - 0.5) * 24, mx: px * 100, my: py * 100, o: 1,
          duration: 0.4, ease: 'power3.out', overwrite: true,
          onUpdate: () => set(st.rx, st.ry, st.mx, st.my, st.o),
        });
      });
      card.addEventListener('pointerleave', () => {
        gsap.to(st, {
          rx: 0, ry: 0, mx: 50, my: 50, o: 0, duration: 0.9, ease: 'expo.out', overwrite: true,
          onUpdate: () => set(st.rx, st.ry, st.mx, st.my, st.o),
        });
      });
    }
    card.addEventListener('pointerenter', () => sound && sound.clink());
    card.addEventListener('click', () => {
      const flipped = card.classList.toggle('is-flipped');
      card.setAttribute('aria-pressed', String(flipped));
      sound && sound.clink();
    });
  });

  // Entrada: cartas "distribuídas" na mesa conforme entram na tela
  if (!reduced) {
    gsap.set(cards, { y: 140, rotate: (i) => (i % 2 ? 8 : -8), opacity: 0 });
    ScrollTrigger.batch(cards, {
      start: 'top 92%',
      once: true,
      onEnter: (batch) => gsap.to(batch, {
        y: 0, rotate: 0, opacity: 1, duration: 1.1, ease: 'expo.out', stagger: 0.09,
        onStart: () => sound && sound.clink(),
      }),
    });
  }

  /** Giroscópio (mobile): inclina todas as cartas visíveis */
  return {
    gyro(beta, gamma) {
      if (reduced) return;
      const ry = clamp(gamma / 3, -12, 12);
      const rx = clamp((beta - 45) / -3, -12, 12);
      cards.forEach((c) => {
        const st = c._st;
        st.rx += (rx - st.rx) * 0.15; st.ry += (ry - st.ry) * 0.15;
        c._set(st.rx, st.ry, 50 + st.ry * 3.5, 50 - st.rx * 3.5, 0.8);
      });
    },
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function cardHTML(f, total) {
  const n = f.nutrition;
  const bar = (label, v) => `<li><span>${label}</span><i style="--v:${v}%"></i><b>${v}</b></li>`;
  return `
  <button class="card" type="button" style="--c:${f.accent};--c2:${f.accent2}"
          aria-pressed="false" aria-label="Carta ${f.name}. Toque para virar e ver a ficha técnica.">
    <span class="card__tilt">
      <span class="card__inner">
        <span class="card__face card__front">
          <img class="card__bg" src="${f.ref}" alt="Lata de Monster ${f.name} em cena de produto" loading="lazy" decoding="async">
          <span class="card__shade"></span>
          <span class="card__top mono"><span>${f.num}/${total}</span><span>${f.line}</span></span>
          <span class="card__name">${f.name}</span>
          <span class="card__seal mono">${f.lore}</span>
          <span class="card__holo"></span>
          <span class="card__glare"></span>
          <span class="card__frame"></span>
        </span>
        <span class="card__face card__back">
          <span class="card__back-head mono">FICHA ${f.num} // ${f.name.toUpperCase()}</span>
          <span class="card__back-name">${f.name}</span>
          <span class="card__notes">${f.notes.map((x) => `<em>${x}</em>`).join('')}</span>
          <span class="card__table mono">
            <span><small>KCAL</small>${n.kcal}</span>
            <span><small>AÇÚCAR</small>${n.sugar}</span>
            <span><small>CAFEÍNA</small>${n.caffeine}</span>
          </span>
          <ul class="card__bars mono">
            ${bar('DOÇURA', f.stats.sweet)}${bar('REFRESC.', f.stats.fresh)}${bar('INTENS.', f.stats.intensity)}
          </ul>
          <span class="card__fine mono">*valores aproximados por lata 473 ml. Confira o rótulo.</span>
        </span>
      </span>
    </span>
  </button>`;
}
