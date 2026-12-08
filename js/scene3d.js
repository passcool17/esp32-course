import { optimizeBoard } from './optimize.js';
// 3D viewer: renderer, camera orbit (own lightweight controls), views, labels,
// "Find the part" quiz and "Assemble it" game.
import * as THREE from '../vendor/three.module.min.js';
import { buildBoard } from './board.js';

// theta/phi in three.js spherical coords; "turn" rotates the board on screen by 90° (mobile portrait)
const VIEWS = {
  iso:    { theta: -0.95, phi: 0.92, r: 118 },
  top:    { theta: -Math.PI / 2, phi: 0.06, r: 112 },
  bottom: { theta: -Math.PI / 2 + 0.55, phi: Math.PI - 0.75, r: 112 },
  front:  { theta: 0.0, phi: 1.25, r: 120 },
};
const REMOVABLE = ['module', 'usb-uart', 'usb-native', 'btn-reset', 'btn-boot', 'rgb-led', 'power-led', 'bridge', 'ldo', 'header-left', 'header-right'];

const ease = (t) => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;

export class Scene3D {
  constructor(container, markersEl, t, hooks = {}) {
    this.container = container;
    this.markersEl = markersEl;
    this.t = t;
    this.hooks = hooks;
    this.mode = 'explore'; // explore | quiz | assemble
    this.autoRotate = false;
    this.labelsOn = false;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 1, 2000);

    // lights
    this.scene.add(new THREE.HemisphereLight('#fff6e6', '#2b5a3e', 1.1));
    const key = new THREE.DirectionalLight('#fff4e0', 2.2);
    key.position.set(-60, 120, 70);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 10, far: 400 });
    key.shadow.bias = -0.0004;
    this.scene.add(key);
    const under = new THREE.DirectionalLight('#fff1dc', 1.6);
  under.position.set(30, -120, 40);
  this.scene.add(under);
  const fill = new THREE.DirectionalLight('#cfe8ff', 0.6);
    fill.position.set(80, 40, -60);
    this.scene.add(fill);

    // cutting-mat floor (receives shadow only)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.ShadowMaterial({ opacity: 0.32 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -4.2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.board = buildBoard();
    this.mergedMeshes = optimizeBoard(this.scene, this.board);
    this.board.updateMatrixWorld(true);
    this.bbox = new THREE.Box3().setFromObject(this.board);
    this.scene.add(this.board);
    this.parts = this.board.userData.parts;
    this.footprints = this.board.userData.footprints;
    this.anchors = this.board.userData.anchors;
    this.home = {};
    for (const id of Object.keys(this.parts)) this.home[id] = this.parts[id].position.clone();

    // orbit state
    this.sph = { ...VIEWS.iso };
    this.goal = { ...VIEWS.iso };
    this.target = new THREE.Vector3(0, 0, 0);
    this.targetGoal = new THREE.Vector3(0, 0, 0);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.highlight = null;
    this.bindInput();

    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);

    this.clock = new THREE.Timer();
    this.running = true;
    const loop = () => { if (!this.running) return; this.frame(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    // pause the 3D loop while the stage is off screen (battery, and the bench below)
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !this.running) { this.running = true; requestAnimationFrame(loop); }
      else if (!e.isIntersecting) this.running = false;
    }).observe(container);
  }

  // ---------- layout ----------
  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.mobile = w < 760;
    this.applyFraming();
  }

  // Frame the board inside the free area left by the UI panels (info card / quiz / assembly sheet, dock, header).
  freeRect() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    const stage = this.container.getBoundingClientRect();
    const rects = [];
    document.querySelectorAll('.topbar .brand, .topbar .nav, .topbar .menu-btn, #info, .panel, #dock .toolbar').forEach((el) => {
      if (el.hidden || el.offsetParent === null) return;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) rects.push({ l: r.left - stage.left, t: r.top - stage.top, r: r.right - stage.left, b: r.bottom - stage.top });
    });
    const m = 10;
    const shortLandscape = w > h && h <= 560;
    if (w < 760 && !shortLandscape) {
      let top = 0, bottom = h;
      for (const r of rects) {
        const cy = (r.t + r.b) / 2;
        if (cy < h / 2) top = Math.max(top, r.b); else bottom = Math.min(bottom, r.t);
      }
      return { l: m, t: top + m, r: w - m, b: bottom - m };
    }
    let left = 0, top = 0, bottom = h;
    for (const r of rects) {
      const cx = (r.l + r.r) / 2, cy = (r.t + r.b) / 2;
      if (r.l < w * 0.4 && cx < w / 2 && cy < (shortLandscape ? 0.85 : 0.75) * h && cy > h * 0.1) left = Math.max(left, r.r);
      if (cy < h * 0.12) top = Math.max(top, r.b);
      if (cy > h * 0.8) bottom = Math.min(bottom, r.t);
    }
    return { l: left + m, t: top + m, r: w - m, b: bottom - m };
  }

  fitCamera() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    const free = this.freeRect();
    const fw = Math.max(80, free.r - free.l), fh = Math.max(80, free.b - free.t);
    const cx = (free.l + free.r) / 2, cy = (free.t + free.b) / 2;
    // view offset: negative x moves content right, negative y moves content down
    this.camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h);
    const bb = this.bbox;
    const corners = [];
    for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) corners.push(new THREE.Vector3(x, y, z));
    const fits = (r) => {
      this.placeCamera(this.goal.theta, this.goal.phi, r);
      this.camera.updateMatrixWorld(true);
      for (const c of corners) {
        const v = c.clone().project(this.camera);
        const sx = (v.x + 1) / 2 * w, sy = (-v.y + 1) / 2 * h;
        if (sx < free.l || sx > free.r || sy < free.t || sy > free.b) return false;
      }
      return true;
    };
    let lo = 30, hi = 900;
    for (let i = 0; i < 28; i++) { const mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
    this.fitR = hi * 1.03;
    if (!this.userZoomed) { this.goal.r = this.fitR; if (this.firstFit !== false) { this.sph.r = this.fitR; this.firstFit = false; } }
  }

  placeCamera(theta, phi, r) {
    this.camera.position.set(
      this.target.x + r * Math.sin(phi) * Math.sin(theta),
      this.target.y + r * Math.cos(phi),
      this.target.z + r * Math.sin(phi) * Math.cos(theta)
    );
    this.camera.lookAt(this.target);
  }

  applyFraming() { this.fitCamera(); }

  // ---------- camera ----------
  setView(name) {
    const v = VIEWS[name] || VIEWS.iso;
    this.goal.theta = v.theta; this.goal.phi = v.phi;
    this.userZoomed = false;
    this.fitCamera();
    this.hooks.onView && this.hooks.onView(name);
  }

  bindInput() {
    const el = this.renderer.domElement;
    const pts = new Map();
    let moved = 0, pinch0 = 0, r0 = 0, downAt = 0;
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved = 0; downAt = performance.now();
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); r0 = this.goal.r; }
    });
    el.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) { this.hover(e); return; }
      const p = pts.get(e.pointerId);
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 1) {
        moved += Math.abs(dx) + Math.abs(dy);
        this.goal.theta -= dx * 0.008;
        this.goal.phi = Math.min(Math.PI - 0.05, Math.max(0.05, this.goal.phi - dy * 0.008));
      } else if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch0 > 0) { this.goal.r = Math.min(900, Math.max(30, r0 * pinch0 / d)); this.userZoomed = true; }
        moved += 10;
      }
    });
    const up = (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (moved < 8 && performance.now() - downAt < 500) this.tap(e);
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', (e) => pts.delete(e.pointerId));
    el.addEventListener('wheel', (e) => {
      if (!e.ctrlKey && !this.mobile && Math.abs(e.deltaY) < 50 && e.deltaMode === 0 && !this.wheelActive) {
        // allow normal page scroll unless pointer is over the canvas for a moment
      }
      e.preventDefault();
      this.goal.r = Math.min(900, Math.max(30, this.goal.r * (1 + Math.sign(e.deltaY) * 0.08))); this.userZoomed = true;
    }, { passive: false });
  }

  pick(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets = [];
    for (const [id, g] of Object.entries(this.parts)) {
      if (this.mode === 'assemble' && id !== 'pcb' && !this.placed.has(id)) continue; // removed parts live in tray
      g.traverse((o) => { if (o.isMesh) targets.push(o); });
    }
    if (this.mode === 'assemble') for (const fp of Object.values(this.footprints)) if (fp.visible) targets.push(fp);
    const hits = this.raycaster.intersectObjects(targets, false);
    if (this.mode === 'assemble') {
      // a placed part (e.g. a USB-C shell) may stand in front of a footprint: use the footprint behind it
      const fp = hits.find((h) => h.object.userData.footprintFor);
      if (fp) return { footprint: fp.object.userData.footprintFor };
    }
    for (const h of hits) {
      if (h.object.userData.footprintFor) return { footprint: h.object.userData.footprintFor };
      if (h.object.userData.partId === 'antenna') return { part: 'antenna' };
      let o = h.object;
      while (o && !o.userData.partId) o = o.parent;
      if (o) {
        // antenna helper sits on the module: prefer antenna only if it is the first hit
        return { part: o.userData.partId };
      }
    }
    return null;
  }

  hover(e) {
    if (this.mobile) return;
    const hit = this.pick(e);
    this.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
  }

  tap(e) {
    const hit = this.pick(e);
    if (this.mode === 'quiz') { if (hit && hit.part) this.hooks.onQuizPick && this.hooks.onQuizPick(hit.part); return; }
    if (this.mode === 'assemble') { this.hooks.onAssembleTap && this.hooks.onAssembleTap(hit); return; }
    if (hit && hit.part) this.hooks.onPartPick && this.hooks.onPartPick(hit.part);
    else this.hooks.onPartPick && this.hooks.onPartPick(null);
  }

  // ---------- highlight ----------
  setHighlight(id, color = '#ffc93c') {
    this.clearHighlight();
    if (!id || !this.parts[id]) return;
    const g = this.parts[id];
    const saved = [];
    g.traverse((o) => {
      if (!o.isMesh || !o.material || o.material.transparent && o.material.opacity === 0) return;
      const clone = (mm) => { const c = mm.clone(); if (c.emissive) { c.emissive = new THREE.Color(color); c.emissiveIntensity = 0.55; } return c; };
      saved.push([o, o.material]);
      o.material = Array.isArray(o.material) ? o.material.map(clone) : clone(o.material);
    });
    if (id === 'antenna') {
      const helper = g.children[0];
      helper.material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .45, depthWrite: false });
      saved.push([helper, null]);
    }
    this.highlight = { id, saved };
  }
  clearHighlight() {
    if (!this.highlight) return;
    for (const [o, m] of this.highlight.saved) {
      if (this.highlight.id === 'antenna' && m === null) { o.material = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }); continue; }
      o.material = m;
    }
    this.highlight = null;
  }

  // ---------- labels ----------
  setLabels(on) {
    this.labelsOn = on;
    this.markersEl.hidden = !on;
    if (on && !this.markerEls) {
      this.markerEls = {};
      for (const id of Object.keys(this.anchors)) {
        const el = document.createElement('span');
        el.className = 'marker';
        el.textContent = this.t('part.' + id + '.name');
        this.markersEl.appendChild(el);
        this.markerEls[id] = el;
      }
    }
  }
  updateMarkers() {
    if (!this.labelsOn || !this.markerEls) return;
    const w = this.container.clientWidth, h = this.container.clientHeight;
    const v = new THREE.Vector3();
    for (const [id, a] of Object.entries(this.anchors)) {
      const g = this.parts[id] || this.parts.module; // antenna label follows the module
      v.set(a[0], a[1], a[2]).add(g.position).sub(this.home[g.userData.partId]);
      const world = this.board.localToWorld(v.clone());
      world.project(this.camera);
      const el = this.markerEls[id];
      const visible = world.z < 1 && !(this.mode === 'assemble' && id !== 'pcb' && !this.placed.has(id));
      el.style.display = visible ? '' : 'none';
      el.style.left = ((world.x + 1) / 2 * w) + 'px';
      el.style.top = ((-world.y + 1) / 2 * h) + 'px';
    }
  }

  // ---------- assembly ----------
  startAssembly() {
    this.mode = 'assemble';
    this.placed = new Set();
    for (const id of REMOVABLE) {
      const g = this.parts[id];
      g.visible = false;
      const fp = this.footprints[id];
      fp.visible = true;
      fp.material.opacity = 0.55;
    }
    this.clearHighlight();
  }
  placePart(id) {
    this.placed.add(id);
    const g = this.parts[id];
    g.visible = true;
    g.position.copy(this.home[id]).add(new THREE.Vector3(0, 18, 0));
    this.drop = { g, to: this.home[id].clone(), t: 0 };
    const fp = this.footprints[id];
    fp.visible = false;
  }
  flashFootprint(id, color) {
    const fp = this.footprints[id];
    if (!fp) return;
    fp.material.color.set(color);
    setTimeout(() => fp.material.color.set('#ffc93c'), 700);
  }
  endAssembly() {
    this.mode = 'explore';
    for (const id of REMOVABLE) {
      this.parts[id].visible = true;
      this.parts[id].position.copy(this.home[id]);
      this.footprints[id].visible = false;
    }
    this.placed = new Set(REMOVABLE);
  }

  // ---------- frame ----------
  frame() {
    this.clock.update();
    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (this.autoRotate) this.goal.theta += dt * 0.35;
    const k = this.reduced ? 1 : 1 - Math.pow(0.0015, dt);
    this.sph.theta = lerp(this.sph.theta, this.goal.theta, k);
    this.sph.phi = lerp(this.sph.phi, this.goal.phi, k);
    this.sph.r = lerp(this.sph.r, this.goal.r, k);
    const { theta, phi, r } = this.sph;
    this.camera.position.set(
      this.target.x + r * Math.sin(phi) * Math.sin(theta),
      this.target.y + r * Math.cos(phi),
      this.target.z + r * Math.sin(phi) * Math.cos(theta)
    );
    this.camera.lookAt(this.target);

    if (this.drop) {
      this.drop.t = Math.min(1, this.drop.t + dt / 0.35);
      this.drop.g.position.lerpVectors(this.home[this.drop.g.userData.partId].clone().add(new THREE.Vector3(0, 18, 0)), this.drop.to, ease(this.drop.t));
      if (this.drop.t >= 1) this.drop = null;
    }
    this.renderer.render(this.scene, this.camera);
    this.updateMarkers();
  }
}

export { REMOVABLE };
