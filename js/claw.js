/**
 * claw.js — rasgo de 3 garras.
 * Desenhado em canvas 2D (mais confiável no Safari/iOS do que clip-path SVG animado).
 *
 *  reveal(color): tela preta -> 3 riscos neon -> os riscos se abrem e revelam o que está atrás.
 *  slash(color):  3 riscos rápidos por cima de tudo (transição entre sabores).
 */
import gsap from 'gsap';

export class Claw {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.resize = this.resize.bind(this);
    window.addEventListener('resize', this.resize);
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.c.width = this.w * dpr;
    this.c.height = this.h * dpr;
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.paths = this._makePaths();
  }

  /** 3 trajetórias levemente curvas, do canto superior direito ao inferior esquerdo, com serrilhado. */
  _makePaths() {
    const { w, h } = this;
    const diag = Math.hypot(w, h);
    const gap = Math.min(w, h) * 0.2;
    const out = [];
    for (let k = -1; k <= 1; k++) {
      const pts = [];
      const steps = 26;
      for (let i = 0; i <= steps; i++) {
        const s = i / steps;
        // reta inclinada + curva sutil + offset entre as garras
        const x = w * (0.88 - s * 0.82) + k * gap + Math.sin(s * Math.PI) * gap * 0.35;
        const y = h * (-0.06 + s * 1.12) + k * gap * 0.25;
        pts.push({ x, y, s, j: (Math.random() - 0.5) });
      }
      out.push({ pts, len: diag, wMul: k === 0 ? 1.15 : 0.9 });
    }
    return out;
  }

  _shape(path, t, width) {
    // polígono com largura afinando nas pontas (formato de arranhão)
    const g = this.g;
    const pts = path.pts.filter((p) => p.s <= t);
    if (pts.length < 2) return;
    const left = [], right = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
      let dx = q.x - o.x, dy = q.y - o.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
      const taper = Math.pow(Math.sin(Math.PI * Math.min(1, p.s / Math.max(t, 0.001))), 0.55);
      const wv = width * path.wMul * taper * (1 + p.j * 0.35);
      left.push([p.x - dy * wv, p.y + dx * wv]);
      right.push([p.x + dy * wv * 0.6, p.y - dx * wv * 0.6]);
    }
    g.beginPath();
    g.moveTo(left[0][0], left[0][1]);
    left.forEach(([x, y]) => g.lineTo(x, y));
    right.reverse().forEach(([x, y]) => g.lineTo(x, y));
    g.closePath();
  }

  /**
   * Brilho neon em camadas (largo/translúcido -> fino/sólido).
   * NÃO usar shadowBlur: no canvas 2D ele roda na CPU e, em formas grandes,
   * custa segundos por frame.
   */
  _glow(t, w, color, alpha) {
    const g = this.g;
    g.fillStyle = color;
    [[3.2, 0.1], [2, 0.22], [1, 1]].forEach(([k, a]) => {
      g.globalAlpha = alpha * a;
      this.paths.forEach((p) => { this._shape(p, t, w * k); g.fill(); });
    });
    g.globalAlpha = 1;
  }

  /** Abertura do hero: preto -> riscos neon -> rasgo revela o fundo. */
  reveal(color = '#7CFF00', { reduced = false } = {}) {
    const c = this.c, g = this.g;
    c.style.display = 'block';
    c.style.opacity = 1;
    const st = { draw: 0, open: 0 };
    const render = () => {
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, this.w, this.h);
      g.fillStyle = '#050505';
      g.fillRect(0, 0, this.w, this.h);
      // rasgo (apaga o preto)
      if (st.open > 0) {
        g.globalCompositeOperation = 'destination-out';
        const W = 4 + st.open * Math.max(this.w, this.h) * 0.55;
        this.paths.forEach((p) => { this._shape(p, 1, W); g.fill(); });
        g.globalCompositeOperation = 'source-over';
      }
      // brilho neon nas bordas do rasgo
      this._glow(st.draw, 3 + st.open * 30, color, 1 - st.open * 0.85);
    };
    const tl = gsap.timeline({ onUpdate: render, onComplete: () => { c.style.display = 'none'; } });
    if (reduced) {
      tl.to(c, { opacity: 0, duration: 0.6 });
      return tl;
    }
    tl.to(st, { draw: 1, duration: 0.42, ease: 'power4.out', stagger: 0 })
      .to(st, { open: 1, duration: 0.9, ease: 'expo.inOut' }, 0.5);
    render();
    return tl;
  }

  /** Transição entre sabores: 3 cortes rápidos na cor do sabor. */
  slash(color = '#7CFF00', { reduced = false } = {}) {
    if (reduced) return gsap.timeline();
    const c = this.c, g = this.g;
    this.paths = this._makePaths();
    c.style.display = 'block';
    c.style.opacity = 1;
    const st = { draw: 0, fade: 1, w: 2 };
    const render = () => {
      g.clearRect(0, 0, this.w, this.h);
      this._glow(st.draw, st.w, color, st.fade);
      // núcleo branco para parecer luz
      g.globalAlpha = st.fade;
      g.fillStyle = 'rgba(255,255,255,.85)';
      this.paths.forEach((p) => { this._shape(p, st.draw, st.w * 0.3); g.fill(); });
      g.globalAlpha = 1;
    };
    if (this._tl) this._tl.kill(); // evita dois cortes desenhando ao mesmo tempo
    return (this._tl = gsap.timeline({ onUpdate: render, onComplete: () => { g.clearRect(0, 0, this.w, this.h); c.style.display = 'none'; } })
      .to(st, { draw: 1, w: 14, duration: 0.28, ease: 'power4.out' })
      .to(st, { fade: 0, w: 26, duration: 0.45, ease: 'power2.in' }, 0.22));
  }
}
