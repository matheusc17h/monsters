/**
 * cursor.js — cursor custom (só desktop com mouse).
 * Ponto pequeno que, sobre algo interativo, vira um anel com 3 garras na cor do sabor.
 * Também aplica o efeito magnético em [data-magnetic].
 */
import gsap from 'gsap';

export function initCursor() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  document.documentElement.classList.add('has-cursor');

  const el = document.createElement('div');
  el.className = 'cursor';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `
    <span class="cursor__dot"></span>
    <span class="cursor__ring">
      <svg viewBox="0 0 40 40"><path d="M12 9 L9 31 M20 7 L19 33 M28 9 L31 31" /></svg>
    </span>`;
  document.body.appendChild(el);

  const xTo = gsap.quickTo(el, 'x', { duration: 0.18, ease: 'power3.out' });
  const yTo = gsap.quickTo(el, 'y', { duration: 0.18, ease: 'power3.out' });
  window.addEventListener('pointermove', (e) => { xTo(e.clientX); yTo(e.clientY); }, { passive: true });

  const hoverSel = 'a, button, [role="button"], .card, [data-cursor]';
  document.addEventListener('pointerover', (e) => {
    if (e.target.closest(hoverSel)) el.classList.add('is-hover');
  });
  document.addEventListener('pointerout', (e) => {
    if (e.target.closest(hoverSel) && !e.relatedTarget?.closest?.(hoverSel)) el.classList.remove('is-hover');
  });
  document.addEventListener('pointerdown', () => el.classList.add('is-down'));
  document.addEventListener('pointerup', () => el.classList.remove('is-down'));

  // Botões magnéticos
  document.querySelectorAll('[data-magnetic]').forEach((btn) => {
    const strength = 0.35;
    const bx = gsap.quickTo(btn, 'x', { duration: 0.5, ease: 'power3.out' });
    const by = gsap.quickTo(btn, 'y', { duration: 0.5, ease: 'power3.out' });
    btn.addEventListener('pointermove', (e) => {
      const r = btn.getBoundingClientRect();
      bx((e.clientX - (r.left + r.width / 2)) * strength);
      by((e.clientY - (r.top + r.height / 2)) * strength);
    });
    btn.addEventListener('pointerleave', () => { bx(0); by(0); });
  });
}
