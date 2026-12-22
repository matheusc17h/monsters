/**
 * quiz.js — "Qual Monster é você?"
 * 3 perguntas, uma por vez. Pontuação definida em data.js (QUIZ).
 * Resultado: tela escurece, flash, lata entra com zoom + explosão de gotas + som de lata abrindo.
 */
import gsap from 'gsap';
import { textIn } from './textfx.js';

export function initQuiz({ stage, overlay, flavors, questions, sound, getCans, onResult, onClose, reduced }) {
  let step = 0;
  let score = {};
  const resultImg = overlay.querySelector('.result__can');
  const resultName = overlay.querySelector('.result__name');
  const resultNum = overlay.querySelector('.result__num');
  const flash = overlay.querySelector('.result__flash');
  const canvas = overlay.querySelector('.result__fx');
  const again = overlay.querySelector('[data-quiz-again]');
  const close = overlay.querySelector('[data-quiz-close]');

  function render() {
    const q = questions[step];
    stage.innerHTML = `
      <p class="quiz__step mono"><span>${String(step + 1).padStart(2, '0')}</span> / ${String(questions.length).padStart(2, '0')}</p>
      <h3 class="quiz__q">${q.q}</h3>
      <div class="quiz__opts" role="group" aria-label="${q.q}">
        ${q.options.map((o, i) => `<button type="button" class="quiz__opt" data-i="${i}"><span class="mono">${String.fromCharCode(65 + i)}</span>${o.label}</button>`).join('')}
      </div>`;
    const opts = stage.querySelectorAll('.quiz__opt');
    textIn(stage.querySelector('.quiz__q'), 'title');
    gsap.from(opts, { y: 24, opacity: 0, duration: reduced ? 0.3 : 0.9, ease: 'power3.out', stagger: 0.06, delay: 0.25 });
    opts.forEach((b) => b.addEventListener('click', () => choose(+b.dataset.i, b)));
  }

  function choose(i, btn) {
    const q = questions[step];
    Object.entries(q.options[i].score).forEach(([k, v]) => (score[k] = (score[k] || 0) + v));
    sound && sound.clink();
    btn.classList.add('is-picked');
    const els = stage.querySelectorAll('.quiz__q, .quiz__opt');
    gsap.to(els, {
      y: -30, opacity: 0, duration: 0.4, ease: 'power3.in', stagger: 0.03, delay: 0.25,
      onComplete: () => {
        step++;
        if (step < questions.length) { render(); stage.querySelector('.quiz__opt')?.focus({ preventScroll: true }); }
        else showResult();
      },
    });
  }

  function winner() {
    let best = 0, bestScore = -1;
    flavors.forEach((f, i) => { const s = score[f.slug] || 0; if (s > bestScore) { best = i; bestScore = s; } });
    return best;
  }

  function showResult() {
    const i = winner();
    const f = flavors[i];
    onResult && onResult(i);
    overlay.style.setProperty('--c', f.accent);
    resultImg.src = getCans()[i] || f.ref;
    resultImg.alt = `Lata de Monster ${f.name}`;
    resultName.textContent = f.name;
    resultNum.textContent = f.num;
    overlay.hidden = false;
    document.documentElement.classList.add('is-locked');
    sound && sound.open();

    const tl = gsap.timeline();
    tl.fromTo(overlay, { opacity: 0 }, { opacity: 1, duration: 0.35 })
      .fromTo(flash, { opacity: 0.95 }, { opacity: 0, duration: 0.7, ease: 'power2.out' }, 0.3)
      .fromTo(resultImg, { scale: 0.25, rotate: -18, y: 80, opacity: 0 },
        { scale: 1, rotate: 0, y: 0, opacity: 1, duration: reduced ? 0.4 : 1.2, ease: 'expo.out' }, 0.3)
      .add(() => burst(canvas, f.accent, f.accent2), 0.42)
      .from(overlay.querySelectorAll('.result__line'), { y: 50, opacity: 0, duration: 0.9, ease: 'expo.out', stagger: 0.08 }, 0.55);
    close.focus({ preventScroll: true });
  }

  function hide() {
    gsap.to(overlay, {
      opacity: 0, duration: 0.4, onComplete: () => {
        overlay.hidden = true;
        document.documentElement.classList.remove('is-locked');
        onClose && onClose();
      },
    });
  }

  again.addEventListener('click', () => { hide(); step = 0; score = {}; render(); });
  close.addEventListener('click', hide);
  overlay.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });

  render();
}

/** Explosão 2D de gotas na cor do sabor */
function burst(canvas, c1, c2) {
  const dpr = Math.min(devicePixelRatio, 2);
  const W = (canvas.width = innerWidth * dpr), H = (canvas.height = innerHeight * dpr);
  const g = canvas.getContext('2d');
  const n = innerWidth < 768 ? 90 : 180;
  const P = Array.from({ length: n }, () => {
    const a = Math.random() * Math.PI * 2, s = (4 + Math.random() * 14) * dpr;
    return { x: W / 2, y: H * 0.42, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 4 * dpr, r: (1.5 + Math.random() * 5) * dpr, c: Math.random() > 0.35 ? c1 : c2 };
  });
  let t = 0;
  (function frame() {
    t += 1 / 60;
    g.clearRect(0, 0, W, H);
    P.forEach((p) => {
      p.vy += 0.35 * dpr; p.vx *= 0.985; p.x += p.vx; p.y += p.vy;
      g.globalAlpha = Math.max(0, 1 - t / 1.6);
      g.fillStyle = p.c;
      g.beginPath(); g.ellipse(p.x, p.y, p.r, p.r * 1.3, 0, 0, 7); g.fill();
    });
    if (t < 1.6) requestAnimationFrame(frame); else g.clearRect(0, 0, W, H);
  })();
}
