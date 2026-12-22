/**
 * scene.js — Three.js
 * Lata 3D (corpo com rótulo + ombro/tampa/fundo metálicos), luzes de recorte
 * na cor do sabor, partículas temáticas (gelo / frutas), explosão de gotas
 * e snapshots PNG da lata (usados no quiz e no CTA).
 *
 * Quem controla posição/escala/giro é o main.js, escrevendo em scene.state
 * (nx/ny = posição normalizada da tela -1..1, h = altura da lata em fração da tela).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import gsap from 'gsap';

const R = 0.66;          // raio da lata
const BODY_H = 2.86;     // altura do corpo (rótulo)
const CAN_H = 3.42;      // altura total aproximada (corpo + ombro + fundo)
const TILT = 0.25;       // inclinação para a câmera (rad): mostra a tampa em elipse

export class CanScene {
  constructor(canvas, { mobile = false, reduced = false } = {}) {
    this.canvas = canvas;
    this.mobile = mobile;
    this.reduced = reduced;
    this.running = false;
    this.labels = [];
    this.flavors = [];
    this.current = -1;

    // Estado dirigido de fora (GSAP anima esses números)
    this.state = { nx: 0, ny: 0.1, h: 0.5, spin: 0, dropY: 0, idle: 1 };
    this.pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    const r = (this.renderer = new THREE.WebGLRenderer({
      canvas, alpha: true, antialias: true, powerPreference: 'high-performance',
    }));
    r.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.75 : 2)); // nunca acima de 2
    r.setClearColor(0x000000, 0);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.08;
    r.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    this.camera.position.set(0, 0, 12);

    // Sem PMREM/HDRI de propósito: em GPUs integradas no Windows (ANGLE/D3D11) os shaders
    // de environment levam segundos para compilar. Reflexo vem do matcap + luzes de recorte.

    this._lights();

    // Hierarquia: rig (posição/escala) > shake (tremor/parallax) > spinner (giro Y)
    this.rig = new THREE.Group();
    this.shake = new THREE.Group();
    this.spinner = new THREE.Group();
    this.rig.add(this.shake);
    this.shake.add(this.spinner);
    this.scene.add(this.rig);

    this.fxGroup = new THREE.Group();     // partículas temáticas (no espaço da lata)
    this.rig.add(this.fxGroup);
    this.fx = null;

    this.burst = new DropletBurst(mobile ? 140 : 280);
    this.scene.add(this.burst.points);

    this.timer = new THREE.Timer();
    this._tick = this._tick.bind(this);
    this._onResize = this.resize.bind(this);
    window.addEventListener('resize', this._onResize);
    this.resize();
  }

  _lights() {
    const s = this.scene;
    this.key = new THREE.DirectionalLight(0xffffff, 2.4);
    this.key.position.set(3, 4, 7);
    this.rimL = new THREE.DirectionalLight(0x7cff00, 4);
    this.rimL.position.set(-6, 2.5, -5);
    this.rimR = new THREE.DirectionalLight(0x7cff00, 4);
    this.rimR.position.set(6, 1, -5);
    // luz de preenchimento por baixo (directional: mesmo tipo das outras = shader menor)
    this.fill = new THREE.DirectionalLight(0x7cff00, 2.2);
    this.fill.position.set(0, -4, 4);
    s.add(this.key, this.rimL, this.rimR, this.fill, new THREE.AmbientLight(0xffffff, 1.1));
  }

  /** Carrega rótulos + normal map e monta a lata. onProgress(1) a cada arquivo. */
  async load(flavors, normalUrl, onProgress = () => {}, hero = null) {
    this.flavors = flavors;
    const loader = new THREE.TextureLoader();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const get = (url) => new Promise((res, rej) => loader.load(url, (t) => { onProgress(); res(t); }, undefined, rej));

    const [normal, heroLabel, ...labels] = await Promise.all([
      get(normalUrl), hero ? get(hero.label) : Promise.resolve(null), ...flavors.map((f) => get(f.label)),
    ]);
    this.hero = hero;
    if (heroLabel) {
      heroLabel.colorSpace = THREE.SRGBColorSpace;
      heroLabel.anisotropy = Math.min(8, maxAniso);
      heroLabel.wrapS = THREE.RepeatWrapping;
      this.heroLabel = heroLabel;
    }
    labels.forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = Math.min(8, maxAniso);
      t.wrapS = THREE.RepeatWrapping;
    });
    normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
    normal.repeat.set(3, 2.2);
    this.labels = labels;
    this._buildCan(normal);
    this.setFlavor(0, true);
    // Sobe todas as texturas para a GPU agora (senão a 1ª troca de sabor engasga)
    [...labels, normal, ...(heroLabel ? [heroLabel] : []), ...['mango', 'watermelon', 'orange', 'lime'].map(fruitTexture)]
      .forEach((t) => this.renderer.initTexture(t));
    // Compila os shaders em paralelo (KHR_parallel_shader_compile) sem travar a thread principal
    try { await this.renderer.compileAsync(this.scene, this.camera); } catch (e) { /* fallback: compila no 1º frame */ }
  }

  _buildCan(normal) {
    // Corpo: cilindro aberto. thetaStart = PI deixa u=0.5 (frente do rótulo) virado para a câmera.
    const bodyGeo = new THREE.CylinderGeometry(R, R, BODY_H, 128, 1, true, Math.PI, Math.PI * 2);
    // Phong: compila rápido em qualquer GPU, tem brilho especular forte (cara de lata
    // envernizada) e reage às luzes de recorte coloridas. As gotas vêm do normal map.
    this.bodyMat = new THREE.MeshPhongMaterial({
      map: this.labels[0],
      normalMap: normal,
      normalScale: new THREE.Vector2(0.6, 0.6),
      shininess: 80,
      specular: 0x8a8a8a,
    });
    const body = new THREE.Mesh(bodyGeo, this.bodyMat);

    // Matcap = cromado convincente com shader minúsculo (compila instantâneo em GPU integrada)
    const chrome = matcap('chrome');
    const metal = new THREE.MeshMatcapMaterial({ matcap: chrome, color: 0xe6e9ee });
    const metalDark = new THREE.MeshMatcapMaterial({ matcap: chrome, color: 0xa9aeb5 });

    // Ombro: perfil que afunila até o aro. (shoulderMat fica só como reserva de cor;
    // o ombro em si usa o material do rótulo, veja abaixo.)
    const shoulderPts = [
      [R, 0], [R * 0.995, 0.04], [R * 0.975, 0.09], [R * 0.935, 0.15], [R * 0.885, 0.21], [R * 0.845, 0.255],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    this.shoulderMat = new THREE.MeshPhongMaterial({
      color: 0xffffff, normalMap: normal, normalScale: new THREE.Vector2(0.6, 0.6), shininess: 80, specular: 0x8a8a8a,
    });
    // A ARTE DO RÓTULO SOBE ATÉ O ARO (como na lata real): o corpo usa os ~91% de baixo
    // do rótulo e o ombro continua com os ~9% de cima, na mesma escala (sem esticar).
    let arc = 0;
    for (let k = 1; k < shoulderPts.length; k++) arc += shoulderPts[k].distanceTo(shoulderPts[k - 1]);
    const S = arc / (BODY_H + arc);
    const buv = bodyGeo.attributes.uv;
    for (let k = 0; k < buv.count; k++) buv.setY(k, buv.getY(k) * (1 - S));
    buv.needsUpdate = true;
    const shoulderGeo = new THREE.LatheGeometry(shoulderPts, 128, Math.PI, Math.PI * 2); // mesmo início de ângulo do corpo
    const suv = shoulderGeo.attributes.uv;
    for (let k = 0; k < suv.count; k++) suv.setY(k, 1 - S + suv.getY(k) * S);
    suv.needsUpdate = true;
    const shoulder = new THREE.Mesh(shoulderGeo, this.bodyMat);
    shoulder.position.y = BODY_H / 2;

    // Aro da boca: só ele é prateado (fino, com a "dobra" do alumínio)
    const rimPts = [
      [R * 0.845, 0.255], [R * 0.85, 0.28], [R * 0.862, 0.3], [R * 0.858, 0.318],
      [R * 0.835, 0.326], [R * 0.81, 0.315], [R * 0.8, 0.29],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const top = new THREE.Mesh(new THREE.LatheGeometry(rimPts, 96), metal);
    top.position.y = BODY_H / 2;

    // Tampa rebaixada (um pouco abaixo do aro, como na lata real)
    const lid = new THREE.Mesh(new THREE.CircleGeometry(R * 0.805, 64), metalDark);
    lid.rotation.x = -Math.PI / 2;
    lid.position.y = BODY_H / 2 + 0.285;
    // anel de vinco da tampa
    const groove = new THREE.Mesh(new THREE.RingGeometry(R * 0.7, R * 0.72, 64), metal);
    groove.rotation.x = -Math.PI / 2;
    groove.position.y = BODY_H / 2 + 0.287;

    // Anel (lacre)
    const tab = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 10, 32), metal);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0, 0.16);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.018, 0.34), metal);
    plate.position.set(0, 0, 0.05);
    const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 16), metalDark);
    tab.add(ring, plate, rivet);
    tab.position.set(0, BODY_H / 2 + 0.3, -0.02);

    // Fundo
    const botPts = [
      [0, -0.07], [R * 0.6, -0.1], [R * 0.72, -0.15], [R * 0.8, -0.16], [R * 0.95, -0.08], [R, 0],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const bottom = new THREE.Mesh(new THREE.LatheGeometry(botPts, 96), metal);
    bottom.position.y = -BODY_H / 2;

    this.can = new THREE.Group();
    this.can.add(body, shoulder, top, lid, groove, tab, bottom);
    this.can.position.y = -0.1;
    this.spinner.add(this.can);
  }

  /** Lata do hero (Monster original). A próxima chamada a setFlavor() volta para os sabores. */
  showHero(immediate = false) {
    if (!this.heroLabel) return;
    this.current = -1;
    this.bodyMat.map = this.heroLabel;
    this.shoulderMat.color.set(this.hero.body);
    const c = new THREE.Color(this.hero.accent);
    const d = immediate ? 0 : 0.9;
    [this.rimL, this.rimR, this.fill].forEach((light) =>
      gsap.to(light.color, { r: c.r, g: c.g, b: c.b, duration: d, ease: 'power2.out' }));
  }

  /** Troca rótulo, luzes e partículas. */
  setFlavor(i, immediate = false) {
    if (i === this.current || !this.labels[i]) return;
    this.current = i;
    const fl = this.flavors[i];
    this.bodyMat.map = this.labels[i];
    this.shoulderMat.color.set(fl.body || fl.accent);

    const c1 = new THREE.Color(fl.accent);
    const c2 = new THREE.Color(fl.accent2);
    const d = immediate ? 0 : 0.9;
    [[this.rimL, c1], [this.rimR, c2], [this.fill, c1]].forEach(([light, c]) =>
      gsap.to(light.color, { r: c.r, g: c.g, b: c.b, duration: d, ease: 'power2.out' }));
    this.setParticles(fl.particles, fl.tint, immediate);
  }

  setParticles(type, tint, immediate) {
    const old = this.fx;
    if (old && old.type === type) { old.setTint(tint); return; }
    if (old) old.leave(immediate).then(() => { this.fxGroup.remove(old.group); old.dispose(); });
    this.fx = new ThemeParticles(type, tint, this.mobile);
    this.fxGroup.add(this.fx.group);
    this.fx.enter(immediate);
  }

  /** Queda da lata + impacto. Retorna timeline. */
  dropIn() {
    const tl = gsap.timeline();
    if (this.reduced) {
      tl.fromTo(this.state, { h: this.state.h * 0.8 }, { h: this.state.h, duration: 0.8, ease: 'expo.out' });
      return tl;
    }
    tl.fromTo(this.state, { dropY: 9 }, { dropY: 0, duration: 0.62, ease: 'power3.in' })
      .fromTo(this.spinner.rotation, { z: 0.35 }, { z: 0, duration: 0.62, ease: 'power2.in' }, 0)
      .add(() => this.impact(), 0.62);
    return tl;
  }

  impact() {
    // Squash & stretch: dá peso
    gsap.fromTo(this.spinner.scale, { y: 0.9, x: 1.06, z: 1.06 }, { y: 1, x: 1, z: 1, duration: 0.7, ease: 'expo.out' });
    this.cameraShake(0.38, 0.12);
    const fl = this.flavors[this.current];
    this.burst.fire(this._worldBase(), fl ? fl.tint : '#7CFF00', this._worldScale());
  }

  cameraShake(duration = 0.3, amp = 0.1) {
    if (this.reduced) return;
    const o = { t: 1 };
    gsap.to(o, {
      t: 0, duration, ease: 'power2.out',
      onUpdate: () => {
        this.shake.position.x = (Math.random() - 0.5) * amp * o.t;
        this.shake.position.y = (Math.random() - 0.5) * amp * o.t;
      },
      onComplete: () => this.shake.position.set(0, 0, 0),
    });
  }

  /** Explosão de gotas na cor do sabor (quiz / troca). */
  splash(color) {
    this.burst.fire(this._worldCenter(), color, this._worldScale(), true);
  }

  _visible() {
    const vh = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.position.z;
    return { vh, vw: vh * this.camera.aspect };
  }
  _worldScale() { return this.rig.scale.x; }
  _worldBase() {
    const v = new THREE.Vector3(0, -BODY_H / 2 - 0.2, 0);
    return this.rig.localToWorld(v);
  }
  _worldCenter() { return this.rig.localToWorld(new THREE.Vector3(0, 0, 0)); }

  _applyLayout() {
    const { vh, vw } = this._visible();
    const s = (this.state.h * vh) / CAN_H;
    this.rig.scale.setScalar(s);
    this.rig.position.set(this.state.nx * vw / 2, this.state.ny * vh / 2 + this.state.dropY, 0);
  }

  /** Projeta base/topo da lata para a tela -> CSS vars (posiciona o splash atrás da lata). */
  _publishAnchor() {
    const base = this._worldBase().project(this.camera);
    const topV = this.rig.localToWorld(new THREE.Vector3(0, BODY_H / 2 + 0.3, 0)).project(this.camera);
    const W = this.width, H = this.height;
    const x = (base.x * 0.5 + 0.5) * W;
    const yb = (-base.y * 0.5 + 0.5) * H;
    const yt = (-topV.y * 0.5 + 0.5) * H;
    // só escreve quando muda (evita recalcular estilo da página a cada frame)
    const key = `${x | 0},${yb | 0},${(yb - yt) | 0}`;
    if (key === this._anchorKey) return;
    this._anchorKey = key;
    const st = document.documentElement.style;
    st.setProperty('--can-x', (x | 0) + 'px');
    st.setProperty('--can-base', (yb | 0) + 'px');
    st.setProperty('--can-h', Math.max(0, (yb - yt) | 0) + 'px');
  }

  setPointer(x, y) { this.pointer.tx = x; this.pointer.ty = y; }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.timer.update();
    this.renderer.setAnimationLoop(this._tick);
  }
  stop() {
    if (!this.running) return;
    this.running = false;
    this.renderer.setAnimationLoop(null);
  }

  _tick() {
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 0.05);
    const t = this.timer.getElapsed();
    const p = this.pointer;
    p.x += (p.tx - p.x) * 0.06;
    p.y += (p.ty - p.y) * 0.06;

    this._applyLayout();
    // Parallax leve: segue mouse/giroscópio
    this.shake.rotation.x = TILT + p.y * 0.18; // TILT: leve vista de cima, como foto de produto
    this.shake.rotation.z = -p.x * 0.1;
    // oscila em vez de girar sem parar: rótulo sempre de frente (a emenda fica a 90°)
    this.spinner.rotation.y = this.state.spin + Math.sin(t * 0.6) * 0.45 * this.state.idle + p.x * 0.35;
    this.can && (this.can.position.y = -0.1 + Math.sin(t * 1.4) * 0.04 * this.state.idle);

    if (this.fx) this.fx.update(dt, t);
    this.burst.update(dt);
    this.renderer.render(this.scene, this.camera);
    this._publishAnchor();
  }

  /**
   * Gera PNG transparente da lata de cada sabor, de frente.
   * Renderiza no próprio canvas e lê na mesma tarefa (o usuário nunca vê esse frame).
   */
  /**
   * Assíncrono e um sabor por frame: chamado DEPOIS da intro, quando os shaders já
   * estão compilados. (Fazer isso no preload forçava leitura da GPU durante a
   * compilação e congelava a aba por vários segundos em GPUs integradas.)
   * onEach(i, url) é chamado a cada lata pronta.
   */
  async snapshotsAsync(onEach) {
    const tmp = document.createElement('canvas');
    tmp.height = 640; tmp.width = Math.round(640 * 0.46);
    const ctx = tmp.getContext('2d');
    for (let i = 0; i < this.flavors.length; i++) {
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 60)));
      this._snapOne(i, ctx, tmp);
      const blob = await new Promise((r) => tmp.toBlob(r, 'image/png'));
      if (blob) onEach(i, URL.createObjectURL(blob));
    }
  }

  _snapOne(i, ctx, tmp) {
    const fl = this.flavors[i];
    const save = { ...this.state };
    const saveMap = this.bodyMat.map;
    const saveBody = this.shoulderMat.color.clone();
    const saveCol = [this.rimL, this.rimR, this.fill].map((l) => l.color.clone());
    const saveRot = [this.shake.rotation.clone(), this.spinner.rotation.clone(), this.shake.position.clone()];
    this.fxGroup.visible = false;
    this.burst.points.visible = false;
    Object.assign(this.state, { nx: 0, ny: 0, h: 0.86, dropY: 0 });
    this._applyLayout();
    this.shake.rotation.set(TILT, 0, 0); this.shake.position.set(0, 0, 0);
    this.spinner.rotation.set(0, 0, 0);
    this.bodyMat.map = this.labels[i];
    this.shoulderMat.color.set(fl.body || fl.accent);
    this.rimL.color.set(fl.accent); this.rimR.color.set(fl.accent2); this.fill.color.set(fl.accent);
    this.renderer.render(this.scene, this.camera);
    const cw = this.canvas.width, ch = this.canvas.height;
    const hPx = ch * 0.92, wPx = hPx * 0.46;
    ctx.clearRect(0, 0, tmp.width, tmp.height);
    ctx.drawImage(this.canvas, (cw - wPx) / 2, (ch - hPx) / 2, wPx, hPx, 0, 0, tmp.width, tmp.height);
    // restaura e redesenha o frame normal na MESMA tarefa (o usuário não vê o snapshot)
    Object.assign(this.state, save);
    this.bodyMat.map = saveMap;
    this.shoulderMat.color.copy(saveBody);
    [this.rimL, this.rimR, this.fill].forEach((l, k) => l.color.copy(saveCol[k]));
    this.shake.rotation.copy(saveRot[0]); this.spinner.rotation.copy(saveRot[1]); this.shake.position.copy(saveRot[2]);
    this.fxGroup.visible = true;
    this.burst.points.visible = true;
    this._applyLayout();
    this.renderer.render(this.scene, this.camera);
  }
}

/* ------------------------------------------------------------------ */
/* Partículas temáticas: cubos de gelo (InstancedMesh) ou sprites de fruta */
/* ------------------------------------------------------------------ */
class ThemeParticles {
  constructor(type, tint, mobile) {
    this.type = type;
    this.group = new THREE.Group();
    this.progress = 0; // 0 = longe/invisível, 1 = no lugar
    const n = type === 'ice' ? (mobile ? 12 : 22) : (mobile ? 11 : 20);
    this.items = [];
    const rnd = mulberry(type.length * 97 + 13);
    for (let i = 0; i < n; i++) {
      // casca ao redor da lata, evitando a frente dela
      const side = i % 2 ? 1 : -1;
      // lado direito mais contido: é onde fica o painel de texto (legibilidade)
      const x = side > 0 ? 0.95 + rnd() * 0.55 : -(1.2 + rnd() * 1.9);
      const y = -2.2 + rnd() * 4.6;
      const z = -2.6 + rnd() * 3.4;
      this.items.push({
        base: new THREE.Vector3(x, y, z),
        from: new THREE.Vector3(x * 3.2, y + (rnd() - 0.5) * 6, z + 2),
        rot: new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6),
        spin: new THREE.Vector3((rnd() - 0.5) * 0.8, (rnd() - 0.5) * 0.8, (rnd() - 0.5) * 0.6),
        size: 0.28 + rnd() * 0.32,
        phase: rnd() * 6.28,
      });
    }
    if (type === 'ice') this._ice(tint);
    else this._sprites(type);
  }

  _ice(tint) {
    const geo = new RoundedBoxGeometry(1, 1, 1, 3, 0.14);
    this.mat = new THREE.MeshMatcapMaterial({
      matcap: matcap('ice'), color: new THREE.Color(tint), transparent: true, opacity: 0.72, depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, this.items.length);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.mesh);
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
  }

  _sprites(type) {
    const kinds = type === 'citrus' ? ['orange', 'lime', 'mango'] : [type];
    this.sprites = this.items.map((it, i) => {
      const tex = fruitTexture(kinds[i % kinds.length]);
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      it.size *= 1.9;
      sp.material.rotation = it.rot.z;
      this.group.add(sp);
      return sp;
    });
  }

  setTint(tint) { if (this.mat) gsap.to(this.mat.color, { ...rgb(tint), duration: 0.8 }); }

  enter(immediate) {
    if (immediate) { this.progress = 1; return; }
    gsap.fromTo(this, { progress: 0 }, { progress: 1, duration: 1.3, ease: 'expo.out' });
  }
  leave(immediate) {
    return new Promise((res) => {
      if (immediate) { res(); return; }
      gsap.to(this, { progress: 0, duration: 0.5, ease: 'power3.in', onComplete: res });
    });
  }

  update(dt, t) {
    const k = this.progress;
    this.items.forEach((it, i) => {
      it.rot.x += it.spin.x * dt; it.rot.y += it.spin.y * dt; it.rot.z += it.spin.z * dt * 0.5;
      const bob = Math.sin(t * 0.9 + it.phase) * 0.12;
      const px = it.from.x + (it.base.x - it.from.x) * k;
      const py = it.from.y + (it.base.y - it.from.y) * k + bob;
      const pz = it.from.z + (it.base.z - it.from.z) * k;
      const s = it.size * Math.min(1, k * 1.4);
      if (this.mesh) {
        this._p.set(px, py, pz);
        this._q.setFromEuler(it.rot);
        this._s.setScalar(Math.max(s, 0.0001));
        this._m.compose(this._p, this._q, this._s);
        this.mesh.setMatrixAt(i, this._m);
      } else {
        const sp = this.sprites[i];
        sp.position.set(px, py, pz);
        sp.scale.setScalar(Math.max(s, 0.0001));
        sp.material.rotation = it.rot.z;
        sp.material.opacity = Math.min(1, k * 1.5);
      }
    });
    if (this.mesh) this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    if (this.mesh) { this.mesh.geometry.dispose(); this.mat.dispose(); this.mesh.dispose(); }
    if (this.sprites) this.sprites.forEach((s) => s.material.dispose()); // texturas ficam em cache
  }
}

/* Texturas de fruta desenhadas em canvas (leves, sem download) */
const fruitCache = {};
function fruitTexture(kind) {
  if (fruitCache[kind]) return fruitCache[kind];
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.translate(S / 2, S / 2);
  if (kind === 'mango') {
    // cubo de manga com brilho
    const grad = g.createRadialGradient(-30, -36, 10, 0, 0, 120);
    grad.addColorStop(0, '#fff2a8'); grad.addColorStop(0.35, '#ffc928'); grad.addColorStop(1, '#f07a0c');
    g.fillStyle = grad;
    roundRect(g, -78, -78, 156, 156, 34); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 6;
    roundRect(g, -64, -64, 128, 128, 26); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.55)';
    g.beginPath(); g.ellipse(-30, -40, 26, 12, -0.5, 0, 7); g.fill();
  } else if (kind === 'watermelon') {
    // fatia triangular: casca em arco + polpa + sementes
    g.rotate(Math.PI);
    g.beginPath(); g.moveTo(0, 110); g.arc(0, -40, 110, Math.PI * 0.2, Math.PI * 0.8, true); g.closePath();
    g.fillStyle = '#1f7a2c'; g.fill();
    g.beginPath(); g.moveTo(0, 96); g.arc(0, -40, 96, Math.PI * 0.21, Math.PI * 0.79, true); g.closePath();
    g.fillStyle = '#eafbd9'; g.fill();
    g.beginPath(); g.moveTo(0, 86); g.arc(0, -40, 86, Math.PI * 0.22, Math.PI * 0.78, true); g.closePath();
    const rg = g.createLinearGradient(0, -130, 0, 90);
    rg.addColorStop(0, '#ff2b3d'); rg.addColorStop(1, '#ff6b6b');
    g.fillStyle = rg; g.fill();
    g.fillStyle = '#1a0f0f';
    [[-22, -66], [18, -70], [-6, -40], [26, -38], [-30, -30]].forEach(([x, y]) => {
      g.beginPath(); g.ellipse(x, y, 5, 9, 0.2, 0, 7); g.fill();
    });
  } else {
    // rodela de citrus (laranja ou limão)
    const lime = kind === 'lime';
    const rind = lime ? '#3f9b1e' : '#ff8a1f', pulp = lime ? '#c9f06b' : '#ffb347';
    g.fillStyle = rind; g.beginPath(); g.arc(0, 0, 112, 0, 7); g.fill();
    g.fillStyle = '#fff6df'; g.beginPath(); g.arc(0, 0, 100, 0, 7); g.fill();
    for (let i = 0; i < 10; i++) {
      const a0 = (i / 10) * Math.PI * 2 + 0.05, a1 = ((i + 1) / 10) * Math.PI * 2 - 0.05;
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 90, a0, a1); g.closePath();
      const sg = g.createRadialGradient(0, 0, 10, 0, 0, 90);
      sg.addColorStop(0, '#fff9e8'); sg.addColorStop(1, pulp);
      g.fillStyle = sg; g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.beginPath(); g.ellipse(-36, -44, 30, 12, -0.6, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (fruitCache[kind] = t);
}

/* ------------------------------------------------------------------ */
/* Explosão de gotas (Points com física simples)                        */
/* ------------------------------------------------------------------ */
class DropletBurst {
  constructor(n) {
    this.n = n;
    this.pos = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    this.life = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.mat = new THREE.PointsMaterial({
      size: 0.11, map: dropTexture(), transparent: true, depthWrite: false, opacity: 0, sizeAttenuation: true,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
  }
  fire(origin, color, scale = 1, radial = false) {
    this.mat.color.set(color);
    this.mat.size = 0.1 * Math.max(0.6, scale * 1.4);
    for (let i = 0; i < this.n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (radial ? 3 : 2.2) + Math.random() * 4.5;
      const up = radial ? (Math.random() - 0.5) * 2 : 0.4 + Math.random() * 0.9;
      this.pos[i * 3] = origin.x + Math.cos(a) * 0.3 * scale;
      this.pos[i * 3 + 1] = origin.y;
      this.pos[i * 3 + 2] = origin.z + Math.sin(a) * 0.3 * scale;
      this.vel[i * 3] = Math.cos(a) * sp * scale;
      this.vel[i * 3 + 1] = up * sp * scale;
      this.vel[i * 3 + 2] = Math.sin(a) * sp * scale * 0.6;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.life = 1;
  }
  update(dt) {
    if (this.life <= 0) { this.mat.opacity = 0; return; }
    this.life -= dt * 0.85;
    this.mat.opacity = Math.max(0, Math.min(1, this.life * 1.6));
    for (let i = 0; i < this.n; i++) {
      this.vel[i * 3 + 1] -= 9.8 * dt * 0.9;
      this.vel[i * 3] *= 0.985; this.vel[i * 3 + 2] *= 0.985;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}

function dropTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(26, 24, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,.75)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c);
  return t;
}

/* Matcaps gerados em canvas (sem download) */
const matcapCache = {};
function matcap(kind) {
  if (matcapCache[kind]) return matcapCache[kind];
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const ice = kind === 'ice';
  // esfera base: topo claro -> horizonte escuro -> chão refletido
  const lg = g.createLinearGradient(0, 0, 0, S);
  if (ice) {
    lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.45, '#cfe6ff'); lg.addColorStop(0.55, '#6f8fb0'); lg.addColorStop(1, '#e8f4ff');
  } else {
    lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.38, '#c9ced6'); lg.addColorStop(0.5, '#2a2d33'); lg.addColorStop(0.62, '#8a9099'); lg.addColorStop(1, '#f2f4f7');
  }
  g.fillStyle = lg;
  g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, 7); g.fill();
  // borda escura (fresnel invertido do metal) e brilho especular
  const rg = g.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S / 2);
  rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, ice ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.55)');
  g.fillStyle = rg; g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.9)';
  g.beginPath(); g.ellipse(S * 0.36, S * 0.28, S * 0.12, S * 0.05, -0.6, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (matcapCache[kind] = t);
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function rgb(hex) { const c = new THREE.Color(hex); return { r: c.r, g: c.g, b: c.b }; }
function mulberry(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
