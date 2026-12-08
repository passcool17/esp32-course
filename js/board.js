// Procedural ESP32-S3-DevKitC-1 style board (DORHEA N16R8 clone, 2x USB-C).
// Own code: every shape and marking is drawn here. Units = millimetres.
// Board: 62.74 (X) x 25.40 (Z), PCB thickness 1.6. USB end at -X, antenna end at +X.
import * as THREE from '../vendor/three.module.min.js';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';

const L = 62.74, W = 25.40, T = 1.6;
const ROW_X0 = L / 2 - 8.0;          // pin 22 (USB end) centre
const PITCH = 2.54;
const ROW_Z = W / 2 - 1.27;          // header rows at z = ±11.43

// Silkscreen pin names, pin 1 = antenna end ... pin 22 = USB end
const J1 = ['3V3', '3V3', 'RST', '4', '5', '6', '7', '15', '16', '17', '18', '8', '3', '46', '9', '10', '11', '12', '13', '14', '5V', 'G'];
const J3 = ['G', 'TX', 'RX', '1', '2', '42', '41', '40', '39', '38', '37', '36', '35', '0', '45', '48', '47', '21', '20', '19', 'G', 'G'];
const pinX = (i) => ROW_X0 - (21 - i) * PITCH; // i = 0..21

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function pcbTopTexture() {
  const px = 24; // px per mm
  return canvasTexture(Math.round(L * px), Math.round(W * px), (g, w, h) => {
    const X = (mm) => (mm + L / 2) * px;       // board x -> canvas x
    const Z = (mm) => (mm + W / 2) * px;       // board z -> canvas y
    g.fillStyle = '#17181b'; g.fillRect(0, 0, w, h);
    // subtle copper traces
    g.strokeStyle = 'rgba(70, 74, 80, .55)'; g.lineWidth = 2;
    const traces = [
      [[-28, -6], [-20, -6], [-18, -4]], [[-28, 6], [-20, 6], [-18, 4]],
      [[-12, -9], [-4, -9], [-2, -7]], [[-10, 9], [-2, 9]],
      [[14, -9.5], [22, -9.5]], [[14, 9.5], [24, 9.5], [26, 8]],
    ];
    for (const t of traces) { g.beginPath(); t.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.stroke(); }
    // pads under headers (gold rings)
    for (let i = 0; i < 22; i++) for (const s of [-1, 1]) {
      g.fillStyle = '#c9a24a'; g.beginPath(); g.arc(X(pinX(i)), Z(s * ROW_Z), 1.0 * px, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#0c0c0d'; g.beginPath(); g.arc(X(pinX(i)), Z(s * ROW_Z), 0.5 * px, 0, Math.PI * 2); g.fill();
    }
    // pin labels (white silkscreen), rotated to read along the board
    g.fillStyle = '#ece8df'; g.font = `600 ${Math.round(1.35 * px)}px Arial, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 22; i++) {
      for (const [row, s] of [[J1, -1], [J3, 1]]) {
        g.save(); g.translate(X(pinX(i)), Z(s * (ROW_Z - 2.4))); g.rotate(Math.PI / 2);
        g.fillText(row[i], 0, 0); g.restore();
      }
    }
    // big name near the USB end, between the buttons
    g.save(); g.translate(X(-23.5), Z(0)); g.rotate(Math.PI / 2);
    g.font = `700 ${Math.round(2.3 * px)}px Arial, sans-serif`; g.fillText('ESP32-S3', 0, -1.6 * px);
    g.font = `600 ${Math.round(1.3 * px)}px Arial, sans-serif`; g.fillText('N16R8', 0, 1.2 * px);
    g.restore();
    // USB port labels
    g.font = `600 ${Math.round(1.1 * px)}px Arial, sans-serif`;
    g.save(); g.translate(X(-24.5), Z(-5.2)); g.rotate(Math.PI / 2); g.fillText('COM', 0, 0); g.restore();
    g.save(); g.translate(X(-24.5), Z(5.2)); g.rotate(Math.PI / 2); g.fillText('USB', 0, 0); g.restore();
    // button labels
    g.font = `600 ${Math.round(1.0 * px)}px Arial, sans-serif`;
    g.save(); g.translate(X(-15.2), Z(-8.6)); g.rotate(Math.PI / 2); g.fillText('RST', 0, 0); g.restore();
    g.save(); g.translate(X(-15.2), Z(8.6)); g.rotate(Math.PI / 2); g.fillText('BOOT', 0, 0); g.restore();
    g.fillStyle = '#d9d4c8';
    g.font = `600 ${Math.round(0.9 * px)}px Arial, sans-serif`;
    g.save(); g.translate(X(-9.5), Z(7.4)); g.rotate(Math.PI / 2); g.fillText('RGB', 0, 0); g.restore();
  });
}

function pcbBottomTexture() {
  const px = 16;
  return canvasTexture(Math.round(L * px), Math.round(W * px), (g, w, h) => {
    g.fillStyle = '#26282d'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(120, 126, 134, .75)'; g.lineWidth = 2;
    for (let k = 0; k < 14; k++) {
      const y = 20 + k * (h - 40) / 13;
      g.beginPath(); g.moveTo(60, y); g.lineTo(w * 0.35 + (k % 3) * 40, y); g.lineTo(w * 0.35 + (k % 3) * 40 + 30, y + 20); g.lineTo(w - 80, y + 20); g.stroke();
    }
    g.fillStyle = '#b9b3a6'; g.font = `600 ${Math.round(1.4 * px)}px Arial, sans-serif`; g.textAlign = 'center';
    g.save(); g.translate(w / 2, h / 2); g.rotate(Math.PI / 2); g.fillText('ESP32-S3-DEVKITC-1  ·  N16R8', 0, 0); g.restore();
  });
}

function shieldTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, '#d5d7da'); grd.addColorStop(.5, '#bfc2c6'); grd.addColorStop(1, '#cfd1d4');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a3c40'; g.textAlign = 'center';
    g.save(); g.translate(w / 2, h / 2); g.rotate(Math.PI / 2);
    g.font = '700 64px Arial, sans-serif'; g.fillText('ESP32-S3', 0, -60);
    g.font = '600 44px Arial, sans-serif'; g.fillText('WROOM-1', 0, 0);
    g.font = '500 30px Arial, sans-serif'; g.fillText('N16R8', 0, 50);
    g.restore();
    // QR-like laser mark
    g.fillStyle = '#55585c';
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) if ((i * 3 + j * 5 + i * j) % 3 === 0) g.fillRect(40 + i * 12, 40 + j * 12, 10, 10);
  });
}

const mat = {
  pcbSide: new THREE.MeshStandardMaterial({ color: '#1b1c1f', roughness: .7 }),
  gold: new THREE.MeshStandardMaterial({ color: '#d4af55', metalness: .85, roughness: .35 }),
  silver: new THREE.MeshStandardMaterial({ color: '#c8cbd0', metalness: .9, roughness: .32 }),
  shield: null,
  plasticBlack: new THREE.MeshStandardMaterial({ color: '#141416', roughness: .55 }),
  button: new THREE.MeshStandardMaterial({ color: '#2a2a2d', roughness: .5 }),
  buttonTop: new THREE.MeshStandardMaterial({ color: '#0c0c0d', roughness: .4 }),
  chip: new THREE.MeshStandardMaterial({ color: '#1a1a1c', roughness: .5 }),
  white: new THREE.MeshStandardMaterial({ color: '#f1efe8', roughness: .4 }),
  antenna: new THREE.MeshStandardMaterial({ color: '#b9923f', metalness: .6, roughness: .4 }),
  led: new THREE.MeshStandardMaterial({ color: '#f7f7f2', roughness: .3, emissive: '#222' }),
  green: new THREE.MeshStandardMaterial({ color: '#46d36b', emissive: '#1f8a3a', emissiveIntensity: .8 }),
  usbInside: new THREE.MeshStandardMaterial({ color: '#050506', roughness: .8 }),
  pad: new THREE.MeshStandardMaterial({ color: '#d9b45a', metalness: .7, roughness: .4 }),
};

function box(w, h, d, m, r = 0) {
  const geo = r > 0 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, m);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

// Each removable part: group positioned at its assembled pose. userData.partId for picking.
function part(id) {
  const g = new THREE.Group();
  g.userData.partId = id;
  g.name = id;
  return g;
}

function usbC(id, z) {
  const g = part(id);
  const shell = box(7.4, 3.2, 8.9, mat.silver, 1.2); shell.position.set(-L / 2 + 3.2, T / 2 + 1.6, z); g.add(shell);
  const hole = box(0.6, 1.2, 6.6, mat.usbInside, 0.5); hole.position.set(-L / 2 - 0.25, T / 2 + 1.6, z); g.add(hole);
  const tongue = box(0.5, 0.5, 5.4, mat.plasticBlack); tongue.position.set(-L / 2 - 0.2, T / 2 + 1.6, z); g.add(tongue);
  return g;
}

function tactileButton(id, x, z) {
  const g = part(id);
  const base = box(4.6, 1.8, 4.2, mat.silver, 0.3); base.position.set(x, T / 2 + 0.9, z); g.add(base);
  const top = box(4.0, 1.2, 3.6, mat.button, 0.3); top.position.set(x, T / 2 + 2.3, z); g.add(top);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, 0.9, 24), mat.buttonTop);
  knob.position.set(x, T / 2 + 3.3, z); knob.castShadow = true; g.add(knob);
  return g;
}

function header(id, s, pins) {
  const g = part(id);
  const len = 22 * PITCH + 0.2;
  const cx = (pinX(0) + pinX(21)) / 2; // centre of the 22 pins
  const z = s * ROW_Z;
  const body = box(len, 2.5, 2.5, mat.plasticBlack, 0.2); body.position.set(cx, T / 2 + 1.25, z); g.add(body);
  const pinGeo = new THREE.BoxGeometry(0.64, 8.6, 0.64);
  const pinsMesh = new THREE.InstancedMesh(pinGeo, mat.gold, 22);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 22; i++) { m.makeTranslation(pinX(i), -3.3 + 4.3, z); pinsMesh.setMatrixAt(i, m); }
  pinsMesh.castShadow = false;
  g.add(pinsMesh);
  g.userData.pins = pins;
  return g;
}

function module_() {
  const g = part('module');
  const mw = 25.5, md = 18, cx = 14.2; // module along X, centred toward antenna end
  const sub = box(mw, 0.8, md, new THREE.MeshStandardMaterial({ color: '#1f2024', roughness: .7 }), 0.3);
  sub.position.set(cx, T / 2 + 0.4, 0); g.add(sub);
  if (!mat.shield) mat.shield = new THREE.MeshStandardMaterial({ map: shieldTexture(), metalness: .85, roughness: .38 });
  const shieldLen = 18.6;
  const shield = box(shieldLen, 2.4, md - 1.0, mat.silver, 0.6);
  shield.position.set((cx - mw / 2) + shieldLen / 2, T / 2 + 0.8 + 1.2, 0);
  g.add(shield);
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(shieldLen - 2.2, md - 3.0), new THREE.MeshStandardMaterial({ map: mat.shield.map, metalness: .5, roughness: .45 }));
  decal.rotation.x = -Math.PI / 2;
  decal.position.set(shield.position.x, T / 2 + 0.8 + 2.4 + 0.03, 0);
  g.add(decal);
  // antenna: PCB area at +X end with meander trace
  const ax0 = cx - mw / 2 + shieldLen;
  const amp = 5.2;
  const traceMat = mat.antenna;
  for (let k = 0; k < 5; k++) {
    const x = ax0 + 1.2 + k * 1.05;
    const v = box(0.45, 0.08, amp * 1.4, traceMat); v.position.set(x, T / 2 + 0.84, 0); g.add(v);
    const hTop = box(1.05, 0.08, 0.45, traceMat); hTop.position.set(x + 0.5, T / 2 + 0.84, (k % 2 ? -1 : 1) * amp * 0.7); g.add(hTop);
  }
  g.userData.antennaX = ax0 + 3.4;
  // pick zone for the antenna (part of the module, not removable)
  const zone = new THREE.Mesh(new THREE.BoxGeometry(mw - shieldLen + 0.4, 1.0, md + 0.4), new THREE.MeshBasicMaterial({ color: '#ffc93c', transparent: true, opacity: 0, depthWrite: false }));
  zone.position.set(ax0 + (mw - shieldLen) / 2, T / 2 + 1.0, 0);
  zone.userData.partId = 'antenna';
  zone.name = 'antenna-zone';
  g.add(zone);
  return g;
}

function smallChip(id, x, z, w, d, h = 1.0, m = mat.chip) {
  const g = part(id);
  const b = box(w, h, d, m, 0.15); b.position.set(x, T / 2 + h / 2, z); g.add(b);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.3, 12), mat.white); dot.rotation.x = -Math.PI / 2;
  dot.position.set(x - w / 2 + 0.6, T / 2 + h + 0.01, z - d / 2 + 0.6); g.add(dot);
  return g;
}

export function buildBoard() {
  const root = new THREE.Group();
  root.name = 'board';
  const parts = {};
  const add = (g) => { root.add(g); parts[g.userData.partId] = g; return g; };

  // PCB (fixed base)
  const top = pcbTopTexture();
  const pcbMats = mat.pcbSide;
  const pcb = part('pcb');
  const pcbMesh = new RoundedBoxGeometry(L, T, W, 3, 0.6);
  const pcbObj = new THREE.Mesh(pcbMesh, pcbMats); pcbObj.receiveShadow = true; pcbObj.castShadow = true;
  pcb.add(pcbObj);
  const topDecal = new THREE.Mesh(new THREE.PlaneGeometry(L - 1.2, W - 1.2), new THREE.MeshStandardMaterial({ map: top, roughness: .55 }));
  topDecal.rotation.x = -Math.PI / 2; topDecal.position.y = T / 2 + 0.01; topDecal.receiveShadow = true;
    pcb.add(topDecal);
  const botDecal = new THREE.Mesh(new THREE.PlaneGeometry(L - 1.2, W - 1.2), new THREE.MeshBasicMaterial({ map: pcbBottomTexture(), color: '#ffffff' }));
  botDecal.rotation.x = Math.PI / 2; botDecal.position.y = -T / 2 - 0.01;
  pcb.add(botDecal);
  add(pcb);

  add(module_());
  add(usbC('usb-uart', -5.3));
  add(usbC('usb-native', 5.3));
  add(tactileButton('btn-reset', -18.5, -7.6));
  add(tactileButton('btn-boot', -18.5, 7.6));
  add(header('header-left', -1, J1));
  add(header('header-right', 1, J3));
  add(smallChip('bridge', -16.5, 0, 3.2, 3.2, 0.9));
  add(smallChip('ldo', -11.5, 0, 3.0, 1.7, 1.1));
  // RGB LED (addressable, white 3535 package)
  const rgb = part('rgb-led');
  const rgbBody = box(3.5, 1.6, 3.5, mat.white, 0.3); rgbBody.position.set(-9.5, T / 2 + 0.8, 4.6); rgb.add(rgbBody);
  const rgbLens = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.2, 20), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#33c1a5', emissiveIntensity: .6 }));
  rgbLens.position.set(-9.5, T / 2 + 1.65, 4.6); rgb.add(rgbLens);
  add(rgb);
  // power LED 0603
  const pwr = part('power-led');
  const pl = box(1.6, 0.6, 0.8, mat.green); pl.position.set(-13.5, T / 2 + 0.3, -4.6); pwr.add(pl);
  add(pwr);

  // passive components (decoration, belong to pcb)
  const passives = new THREE.Group();
  const positions = [[-26, 8.6], [-26, -8.6], [-21.5, 0], [-14.8, 4.6], [-6.5, -5.5], [-6, 8.8], [-3, -8.8], [0.5, 6.5], [-15, -3.5]];
  for (const [x, z] of positions) {
    const c = box(1.6, 0.7, 0.8, new THREE.MeshStandardMaterial({ color: '#8c7a5a', roughness: .6 }));
    c.position.set(x, T / 2 + 0.35, z); passives.add(c);
    for (const e of [-1, 1]) { const cap = box(0.35, 0.72, 0.82, mat.silver); cap.position.set(x + e * 0.65, T / 2 + 0.36, z); passives.add(cap); }
  }
  pcb.add(passives);

  // footprints for assembly (shown when a part is removed)
  const footprints = {};
  for (const id of Object.keys(parts)) {
    if (id === 'pcb') continue;
    const bb = new THREE.Box3().setFromObject(parts[id]);
    const size = bb.getSize(new THREE.Vector3());
    const centre = bb.getCenter(new THREE.Vector3());
    const fp = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(size.x, 2) + 0.8, Math.max(size.z, 2) + 0.8),
      new THREE.MeshBasicMaterial({ color: '#ffc93c', transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide })
    );
    fp.rotation.x = -Math.PI / 2;
    const y = id === 'antenna' ? T / 2 + 0.9 : T / 2 + 0.05;
    fp.position.set(centre.x, y, centre.z);
    fp.userData.footprintFor = id;
    fp.visible = false;
    root.add(fp);
    footprints[id] = fp;
  }

  // label anchors (world positions relative to root)
  const anchors = {
    module: [10, 5.5, 0],
    antenna: [parts.module.userData.antennaX ?? 24, 4.2, 0],
    'usb-uart': [-29, 4.5, -5.3],
    'usb-native': [-29, 4.5, 5.3],
    'btn-reset': [-18.5, 5, -7.6],
    'btn-boot': [-18.5, 5, 7.6],
    'rgb-led': [-9.5, 3.2, 4.6],
    'power-led': [-13.5, 2, -4.6],
    bridge: [-16.5, 2.4, 0],
    ldo: [-11.5, 2.6, 0],
    'header-left': [6, 9.5, -ROW_Z],
    'header-right': [6, 9.5, ROW_Z],
  };

  root.userData = { parts, footprints, anchors, size: { L, W } };
  return root;
}
