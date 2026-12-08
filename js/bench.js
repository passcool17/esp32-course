// PassCool wiring bench (step 2). Own code, no library.
// 2D SVG bench: ESP32-S3 DevKitC-1 (N16R8), mini breadboard, parts. Tap pin A then pin B = wire.
// Live netlist check per mission + simplified "Run" of the mission's fixed sketch (NOT a code emulator).
import { getLang, onLangChange } from './i18n.js';
let LANG = getLang();
const NS = 'http://www.w3.org/2000/svg';
// Code comments are English in the code; French comes from strings keys "cmt.<exact comment text>".
const localizeCode = (code) => code.replace(/\/\/([^\n]*)/g, (m, c) => { const k = 'cmt.' + c.trim(); return LANG !== 'en' && S[k] ? m.replace(c.trim(), S[k]) : m; });

let S = {};
const t = (k, v) => { let s = S[k] ?? k; if (v && typeof s === 'string') for (const [a, b] of Object.entries(v)) s = s.replaceAll('{' + a + '}', b); return s; };

// Same header order as board.js (pin 1 = antenna end ... pin 22 = USB end)
const J1 = ['3V3', '3V3', 'RST', '4', '5', '6', '7', '15', '16', '17', '18', '8', '3', '46', '9', '10', '11', '12', '13', '14', '5V', 'G'];
const J3 = ['G', 'TX', 'RX', '1', '2', '42', '41', '40', '39', '38', '37', '36', '35', '0', '45', '48', '47', '21', '20', '19', 'G', 'G'];
function mkEsp(side, i, lab) {
  let kind = 'gpio', gpio = null;
  if (lab === 'G') kind = 'gnd'; else if (lab === '3V3') kind = 'v33'; else if (lab === '5V') kind = 'v5'; else if (lab === 'RST') kind = 'rst';
  else if (lab === 'TX') gpio = 43; else if (lab === 'RX') gpio = 44; else gpio = +lab;
  return { id: `esp.${side}${i + 1}`, label: lab, side, idx: i, kind, gpio };
}
const ESP = [...J1.map((l, i) => mkEsp('L', i, l)), ...J3.map((l, i) => mkEsp('R', i, l))];
const ESPBY = Object.fromEntries(ESP.map((p) => [p.id, p]));

const PART_TYPES = ['led', 'res', 'btn', 'buz', 'servo', 'oled', 'psu'];
const PART_PINS = { led: ['anode', 'cathode'], res: ['a', 'b'], btn: ['a', 'b'], buz: ['plus', 'minus'], servo: ['sig', 'vcc', 'gnd'], oled: ['gnd', 'vcc', 'scl', 'sda'], psu: ['plus', 'minus'] };
const CARD_H = { led: 96, res: 96, btn: 96, buz: 96, servo: 132, oled: 150, psu: 96 };
const BB_ROWS = 8, BB_COLS = 5, BB_RAIL = 8;
const BB = [];
for (let k = 1; k <= BB_RAIL; k++) BB.push(`bb.p${k}`, `bb.n${k}`);
for (let r = 1; r <= BB_ROWS; r++) for (let c = 1; c <= BB_COLS; c++) BB.push(`bb.s${r}.${c}`);
const COLORS = { red: '#e0402e', black: '#1a1410', yellow: '#f2b705', blue: '#2f7bff', green: '#2f9e62', orange: '#ff7a1a' };

const MISSIONS = [
  { id: 'blink', parts: ['led', 'res'], solution: [['esp.L4', 'res.a'], ['res.b', 'led.anode'], ['led.cathode', 'esp.L22']], code:
`// Mission 1: blink an LED on GPIO 4
const int LED_PIN = 4;

void setup() {
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  delay(1000);
  digitalWrite(LED_PIN, LOW);
  delay(1000);
}` },
  { id: 'button', parts: ['led', 'res', 'btn'], solution: [['esp.L4', 'res.a'], ['res.b', 'led.anode'], ['esp.L22', 'bb.n1'], ['led.cathode', 'bb.n2'], ['esp.L5', 'btn.a'], ['btn.b', 'bb.n3']], code:
`// Mission 2: each press switches the LED
const int LED_PIN = 4;
const int BUTTON_PIN = 5;
bool ledOn = false;
bool lastPressed = false;

void setup() {
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLUP); // pressed = LOW
}

void loop() {
  bool pressed = digitalRead(BUTTON_PIN) == LOW;
  if (pressed && !lastPressed) {
    ledOn = !ledOn;
    digitalWrite(LED_PIN, ledOn ? HIGH : LOW);
  }
  lastPressed = pressed;
  delay(20); // simple debounce
}` },
  { id: 'buzzer', parts: ['buz'], solution: [['esp.L7', 'buz.plus'], ['buz.minus', 'esp.R1']], code:
`// Mission 3: short beep every second on GPIO 7
const int BUZZER_PIN = 7;

void setup() {
  pinMode(BUZZER_PIN, OUTPUT);
}

void loop() {
  tone(BUZZER_PIN, 2000, 200); // 2 kHz for 200 ms
  delay(1000);
}` },
  { id: 'neck', elon: true, parts: ['servo', 'psu'], solution: [['esp.L4', 'servo.sig'], ['psu.plus', 'servo.vcc'], ['psu.minus', 'bb.n1'], ['servo.gnd', 'bb.n2'], ['esp.L22', 'bb.n3']], code:
`// Mission 4: Elon Man neck pan (MG996R on GPIO 4)
#include <ESP32Servo.h>

Servo pan;
const int PAN_PIN = 4;
const int ANGLES[] = {90, 45, 90, 135}; // centre, left, centre, right

void setup() {
  pan.attach(PAN_PIN, 500, 2400);
}

void loop() {
  for (int a : ANGLES) {
    pan.write(a);
    delay(1000);
  }
}` },
  { id: 'eyes', elon: true, parts: ['oled'], solution: [['esp.L1', 'oled.vcc'], ['esp.L22', 'oled.gnd'], ['esp.L19', 'oled.sda'], ['esp.L20', 'oled.scl']], code:
`// Mission 5: Elon Man OLED eye (SSD1306, SDA 13, SCL 14)
#include <Wire.h>
#include <Adafruit_SSD1306.h>

Adafruit_SSD1306 display(128, 64, &Wire, -1);
int look[] = {0, -14, 0, 14};

void eyes(int dx, int h) {
  display.clearDisplay();
  display.fillRoundRect(30 + dx, 32 - h / 2, 26, h, 8, WHITE);
  display.fillRoundRect(72 + dx, 32 - h / 2, 26, h, 8, WHITE);
  display.display();
}

void setup() {
  Wire.begin(13, 14);                        // SDA, SCL
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C); // 0x3C = usual address
  display.setTextColor(WHITE);
  display.setCursor(40, 28);
  display.print("PC17");
  display.display();
  delay(800);
}

void loop() {
  for (int dx : look) { eyes(dx, 36); delay(700); }
  eyes(0, 4); delay(150);                    // blink
}` },
];

const state = { mission: 'blink', parts: new Set(), servo: 'mg996r', wires: [], sel: null, selWire: null, color: 'red', nextId: 1 };
const sim = { running: false, ledOn: false, toggles: 0, beeps: 0, audio: null, angles: [], angle: 90, oled: 'off', frames: 0, timers: [] };
let lastCheck = null, layoutMode = '', L = null, statusMsg = null;
// Keep the bench (mission, parts, wires, servo model, colour) across reloads.
const SAVE_KEY = 'esp32-course-bench';
function saveBench() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ mission: state.mission, parts: [...state.parts], servo: state.servo, color: state.color, wires: state.wires.map((w) => [w.a, w.b, w.color]) })); } catch {}
}
function restoreBench() {
  let d = null; try { d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch {}
  if (!d || !MISSIONS.some((m) => m.id === d.mission)) return false;
  state.mission = d.mission;
  state.parts = new Set((d.parts || []).filter((p) => PART_TYPES.includes(p)));
  if (d.servo === 'sg90' || d.servo === 'mg996r') state.servo = d.servo;
  if (COLORS[d.color]) state.color = d.color;
  state.wires = (d.wires || []).filter((w) => Array.isArray(w) && w.length >= 2).map(([a, b, c]) => ({ id: 'w' + state.nextId++, a, b, color: COLORS[c] ? c : 'red' }));
  return true;
}

const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (parent) parent.appendChild(e); return e; };
const mission = () => MISSIONS.find((m) => m.id === state.mission);

// ---------- names ----------
function pinName(id) {
  const e = ESPBY[id];
  if (e) {
    if (e.kind === 'gnd') return t('bench.esp.gnd'); if (e.kind === 'v33') return t('bench.esp.v33'); if (e.kind === 'v5') return t('bench.esp.v5'); if (e.kind === 'rst') return t('bench.esp.rst');
    if (e.label === 'TX') return t('bench.esp.tx'); if (e.label === 'RX') return t('bench.esp.rx');
    return t('bench.esp.gpio', { n: e.gpio });
  }
  if (id.startsWith('bb.p')) return t('bench.bb.plus'); if (id.startsWith('bb.n')) return t('bench.bb.minus');
  if (id.startsWith('bb.s')) return t('bench.bb.row', { n: id.slice(4).split('.')[0] });
  return t('bench.pin.' + id);
}
const partName = (p) => t('bench.part.' + p);

// ---------- layout ----------
function cardPins(L, type, x, y, w, h) {
  const pins = PART_PINS[type]; const py = y + h - 20;
  pins.forEach((pn, k) => { L.pos[`${type}.${pn}`] = [x + w * (k + 0.5) / pins.length, py]; });
}
function computeLayout(mode) {
  const L = { mode, pos: {}, cards: {} };
  const placed = PART_TYPES.filter((p) => state.parts.has(p));
  if (mode === 'p') {
    const pitch = 32, y0 = 80;
    L.w = 400; L.esp = { x: 4, y: 20, w: 188, h: y0 - 20 + 21 * pitch + 58 };
    ESP.forEach((p) => { L.pos[p.id] = [p.side === 'L' ? 22 : 174, y0 + p.idx * pitch]; });
    L.bb = { x: 198, y: 20, w: 200, h: 296 };
    for (let k = 1; k <= BB_RAIL; k++) { L.pos[`bb.p${k}`] = [214, 58 + (k - 1) * 32]; L.pos[`bb.n${k}`] = [244, 58 + (k - 1) * 32]; }
    for (let r = 1; r <= BB_ROWS; r++) for (let c = 1; c <= BB_COLS; c++) L.pos[`bb.s${r}.${c}`] = [274 + (c - 1) * 29, 58 + (r - 1) * 32];
    let y = 330;
    placed.forEach((p) => { const h = CARD_H[p]; L.cards[p] = { x: 198, y, w: 200, h }; cardPins(L, p, 198, y, 200, h); y += h + 10; });
    L.h = Math.max(L.esp.y + L.esp.h, y) + 12;
  } else {
    const pitch = 38;
    L.w = 1000; L.esp = { x: 24, y: 16, w: 966, h: 200 };
    ESP.forEach((p) => { L.pos[p.id] = [96 + (21 - p.idx) * pitch, p.side === 'L' ? 52 : 180]; });
    L.bb = { x: 20, y: 240, w: 350, h: 290 };
    for (let k = 1; k <= BB_RAIL; k++) { L.pos[`bb.p${k}`] = [56 + (k - 1) * 40, 266]; L.pos[`bb.n${k}`] = [56 + (k - 1) * 40, 306]; }
    for (let r = 1; r <= BB_ROWS; r++) for (let c = 1; c <= BB_COLS; c++) L.pos[`bb.s${r}.${c}`] = [56 + (r - 1) * 40, 350 + (c - 1) * 38];
    placed.forEach((p, i) => { const col = i % 3, row = Math.floor(i / 3); const x = 386 + col * 204, y = 240 + row * 166, h = 156; L.cards[p] = { x, y, w: 196, h }; cardPins(L, p, x, y, 196, h); });
    L.h = Math.max(540, 240 + Math.ceil(placed.length / 3) * 166) + 8;
  }
  return L;
}

// ---------- drawing ----------
function draw() {
  const svg = $('bench-svg'); const host = svg.parentElement;
  const mode = host.clientWidth < 600 ? 'p' : 'w'; layoutMode = mode;
  L = computeLayout(mode);
  svg.setAttribute('viewBox', `0 0 ${L.w} ${L.h}`); svg.dataset.mode = mode;
  svg.replaceChildren();
  const gBase = el('g', {}, svg), gWires = el('g', { class: 'wires' }, svg), gPins = el('g', { class: 'pins' }, svg);
  drawEsp(gBase); drawBB(gBase);
  for (const p of Object.keys(L.cards)) drawCard(gBase, p);
  const pr = mode === 'p' ? 14 : 19;
  for (const id of Object.keys(L.pos)) {
    const [x, y] = L.pos[id]; const g = el('g', { class: 'pin' + (state.sel === id ? ' is-sel' : ''), 'data-pin': id, role: 'button', 'aria-label': pinName(id) }, gPins);
    el('circle', { class: 'hit', cx: x, cy: y, r: pr }, g);
    el('circle', { class: 'dot', cx: x, cy: y, r: id.startsWith('esp') ? 5.5 : 5 }, g);
  }
  state.wires.forEach((w) => drawWire(gWires, w));
  applySim();
}
function drawEsp(g) {
  const b = L.esp; el('rect', { class: 'esp-pcb', x: b.x, y: b.y, width: b.w, height: b.h, rx: 10 }, g);
  const txt = (x, y, s, cls, anchor = 'middle') => { const e = el('text', { x, y, class: cls, 'text-anchor': anchor }, g); e.textContent = s; return e; };
  if (L.mode === 'p') {
    // antenna end on top, USB at the bottom
    el('rect', { class: 'esp-module', x: 52, y: 28, width: 92, height: 150, rx: 4 }, g);
    el('path', { class: 'esp-ant', d: 'M62 40 h70 v10 h-60 v10 h60 v10 h-70' }, g);
    txt(98, 110, 'ESP32-S3', 'esp-chip'); txt(98, 126, 'N16R8', 'esp-chip esp-chip--sm');
    const yb = b.y + b.h; el('rect', { class: 'esp-usb', x: 48, y: yb - 30, width: 36, height: 24, rx: 5 }, g); el('rect', { class: 'esp-usb', x: 112, y: yb - 30, width: 36, height: 24, rx: 5 }, g);
    txt(66, yb - 36, 'COM', 'esp-silk'); txt(130, yb - 36, 'USB', 'esp-silk');
    ESP.forEach((p) => { const [x, y] = L.pos[p.id]; txt(p.side === 'L' ? x + 14 : x - 14, y + 4, p.label, 'esp-lab' + (p.kind !== 'gpio' ? ' esp-lab--pwr' : ''), p.side === 'L' ? 'start' : 'end'); });
  } else {
    el('rect', { class: 'esp-module', x: 896, y: 70, width: 86, height: 92, rx: 4 }, g);
    el('path', { class: 'esp-ant', d: 'M968 76 v80 h-8 v-70 h-8 v70 h-8 v-80' }, g);
    txt(914, 112, 'ESP32-S3', 'esp-chip', 'middle').setAttribute('transform', 'rotate(-90 914 116)');
    el('rect', { class: 'esp-usb', x: 30, y: 74, width: 30, height: 34, rx: 5 }, g); el('rect', { class: 'esp-usb', x: 30, y: 124, width: 30, height: 34, rx: 5 }, g);
    txt(72, 96, 'COM', 'esp-silk', 'start'); txt(72, 146, 'USB', 'esp-silk', 'start');
    ESP.forEach((p) => { const [x, y] = L.pos[p.id]; txt(x, p.side === 'L' ? y + 32 : y - 24, p.label, 'esp-lab' + (p.kind !== 'gpio' ? ' esp-lab--pwr' : '')); });
  }
}
function drawBB(g) {
  const b = L.bb; el('rect', { class: 'bb', x: b.x, y: b.y, width: b.w, height: b.h, rx: 10 }, g);
  const txt = (x, y, s, cls) => { const e = el('text', { x, y, class: cls, 'text-anchor': 'middle' }, g); e.textContent = s; };
  if (L.mode === 'p') {
    el('line', { class: 'rail rail--p', x1: 214, y1: 44, x2: 214, y2: 292 }, g); el('line', { class: 'rail rail--n', x1: 244, y1: 44, x2: 244, y2: 292 }, g);
    txt(214, 38, '+', 'bb-lab bb-lab--p'); txt(244, 38, '−', 'bb-lab bb-lab--n');
    for (let r = 1; r <= BB_ROWS; r++) { const y = 58 + (r - 1) * 32; el('line', { class: 'strip', x1: 274, y1: y, x2: 390, y2: y }, g); }
    txt(332, 38, 'rows 1–8', 'bb-lab');
  } else {
    el('line', { class: 'rail rail--p', x1: 40, y1: 266, x2: 350, y2: 266 }, g); el('line', { class: 'rail rail--n', x1: 40, y1: 306, x2: 350, y2: 306 }, g);
    txt(30, 270, '+', 'bb-lab bb-lab--p'); txt(30, 310, '−', 'bb-lab bb-lab--n');
    for (let r = 1; r <= BB_ROWS; r++) { const x = 56 + (r - 1) * 40; el('line', { class: 'strip', x1: x, y1: 350, x2: x, y2: 502 }, g); txt(x, 524, String(r), 'bb-lab'); }
  }
}
function drawCard(g0, p) {
  const c = L.cards[p]; const g = el('g', { class: `card-part card-part--${p}`, 'data-card': p }, g0);
  el('rect', { class: 'part-card', x: c.x, y: c.y, width: c.w, height: c.h, rx: 12 }, g);
  const title = el('text', { x: c.x + 12, y: c.y + 22, class: 'part-title' }, g); title.textContent = p === 'servo' ? `${partName(p)} ${t('bench.servo.' + state.servo)}` : partName(p);
  const cx = c.x + c.w / 2, gy = c.y + (c.h - 44) / 2 + 18; // glyph centre
  const pins = PART_PINS[p];
  pins.forEach((pn) => { const [x, y] = L.pos[`${p}.${pn}`]; const e = el('text', { x, y: y - 16, class: 'part-pinlab', 'text-anchor': 'middle' }, g); e.textContent = t(`bench.short.${p}.${pn}`); });
  if (p === 'led') {
    el('circle', { class: 'led-glow', cx, cy: gy, r: 26 }, g);
    el('path', { class: 'led-body', d: `M${cx - 13} ${gy + 10} v-12 a13 13 0 0 1 26 0 v12 z` }, g);
    el('line', { class: 'leg', x1: cx - 6, y1: gy + 10, x2: cx - 6, y2: gy + 18 }, g); el('line', { class: 'leg', x1: cx + 6, y1: gy + 10, x2: cx + 6, y2: gy + 15 }, g);
  } else if (p === 'res') {
    el('line', { class: 'leg', x1: cx - 46, y1: gy, x2: cx + 46, y2: gy }, g);
    el('rect', { class: 'res-body', x: cx - 26, y: gy - 9, width: 52, height: 18, rx: 8 }, g);
    [['#e0402e', -14], ['#e0402e', -6], ['#6b3a1e', 2], ['#c9a24a', 14]].forEach(([col, dx]) => el('rect', { x: cx + dx, y: gy - 9, width: 4, height: 18, fill: col }, g));
  } else if (p === 'btn') {
    const b = el('g', { 'data-act': 'press', class: 'btn-press', role: 'button', 'aria-label': t('bench.press') }, g);
    el('rect', { class: 'btn-base', x: cx - 22, y: gy - 22, width: 44, height: 44, rx: 6 }, b);
    el('circle', { class: 'btn-cap', cx, cy: gy, r: 13 }, b);
  } else if (p === 'buz') {
    el('circle', { class: 'buz-body', cx, cy: gy, r: 20 }, g); el('circle', { class: 'buz-hole', cx, cy: gy, r: 4 }, g);
    const w = el('g', { class: 'buz-waves' }, g);
    [28, 36].forEach((r) => { el('path', { d: `M${cx + r * 0.7} ${gy - r * 0.7} a${r} ${r} 0 0 1 0 ${r * 1.4}` }, w); el('path', { d: `M${cx - r * 0.7} ${gy - r * 0.7} a${r} ${r} 0 0 0 0 ${r * 1.4}` }, w); });
  } else if (p === 'servo') {
    el('rect', { class: 'servo-body', x: cx - 40, y: gy - 22, width: 80, height: 40, rx: 4 }, g);
    el('circle', { class: 'servo-hub', cx: cx + 18, cy: gy - 2, r: 8 }, g);
    const arm = el('g', { class: 'servo-arm', 'data-cx': cx + 18, 'data-cy': gy - 2 }, g);
    el('rect', { x: cx + 14, y: gy - 38, width: 8, height: 36, rx: 4 }, arm);
    const sw = el('text', { x: c.x + c.w - 12, y: c.y + 22, class: 'part-switch', 'text-anchor': 'end', 'data-act': 'variant', role: 'button', 'aria-label': t('bench.servo.switch') }, g);
    sw.textContent = '⇄ ' + t('bench.servo.' + (state.servo === 'mg996r' ? 'sg90' : 'mg996r'));
  } else if (p === 'oled') {
    el('rect', { class: 'oled-pcb', x: cx - 74, y: gy - 44, width: 148, height: 84, rx: 6 }, g);
    el('rect', { class: 'oled-glass', x: cx - 64, y: gy - 36, width: 128, height: 64 }, g);
    el('g', { class: 'oled-screen', transform: `translate(${cx - 64} ${gy - 36})` }, g);
  } else if (p === 'psu') {
    el('rect', { class: 'psu-body', x: cx - 50, y: gy - 20, width: 100, height: 36, rx: 6 }, g);
    const e = el('text', { x: cx, y: gy + 4, class: 'psu-lab', 'text-anchor': 'middle' }, g); e.textContent = '5 V 4 A';
  }
}
function wirePath(a, b) {
  const [x1, y1] = L.pos[a], [x2, y2] = L.pos[b]; const dx = x2 - x1, dy = y2 - y1; const len = Math.hypot(dx, dy) || 1;
  const off = Math.min(40, len * 0.18); const mx = (x1 + x2) / 2 - dy / len * off, my = (y1 + y2) / 2 + dx / len * off;
  return `M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`;
}
function drawWire(g, w) {
  if (!L.pos[w.a] || !L.pos[w.b]) return;
  const d = wirePath(w.a, w.b); const gw = el('g', { class: 'wire' + (state.selWire === w.id ? ' is-sel' : ''), 'data-wire': w.id }, g);
  el('path', { class: 'wire-hit', d }, gw);
  el('path', { class: 'wire-edge', d }, gw);
  el('path', { class: 'wire-line', d, stroke: COLORS[w.color] }, gw);
}

// ---------- netlist ----------
function buildNets() {
  const parent = {}; const f = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const add = (x) => { if (!(x in parent)) parent[x] = x; }; const u = (a, b) => { add(a); add(b); parent[f(a)] = f(b); };
  ESP.forEach((p) => add(p.id)); BB.forEach(add);
  state.parts.forEach((p) => PART_PINS[p].forEach((pn) => add(`${p}.${pn}`)));
  const gnds = ESP.filter((p) => p.kind === 'gnd'); gnds.forEach((p) => u(p.id, gnds[0].id));
  const v33 = ESP.filter((p) => p.kind === 'v33'); v33.forEach((p) => u(p.id, v33[0].id));
  for (let k = 2; k <= BB_RAIL; k++) { u(`bb.p${k}`, 'bb.p1'); u(`bb.n${k}`, 'bb.n1'); }
  for (let r = 1; r <= BB_ROWS; r++) for (let c = 2; c <= BB_COLS; c++) u(`bb.s${r}.${c}`, `bb.s${r}.1`);
  state.wires.forEach((w) => { if (w.a in parent && w.b in parent) u(w.a, w.b); });
  const nets = {}; for (const k of Object.keys(parent)) (nets[f(k)] ??= []).push(k);
  return { of: (id) => (id in parent ? nets[f(id)] : [id]), all: Object.values(nets), root: (id) => (id in parent ? f(id) : id) };
}
const wiredIds = () => { const s = new Set(); state.wires.forEach((w) => { s.add(w.a); s.add(w.b); }); return s; };
function props(list) {
  const p = { gnd: false, v33: false, v5: false, psuP: false, psuN: false, gpios: new Set(), part: false, ids: list };
  for (const id of list) {
    const e = ESPBY[id];
    if (e) { if (e.kind === 'gnd') p.gnd = true; else if (e.kind === 'v33') p.v33 = true; else if (e.kind === 'v5') p.v5 = true; else if (e.kind === 'gpio') p.gpios.add(e.gpio); }
    else if (id === 'psu.plus') p.psuP = true; else if (id === 'psu.minus') p.psuN = true;
    else if (!id.startsWith('bb.')) p.part = true;
  }
  return p;
}
const drive = (x) => !!x && (x.gpios.size > 0 || x.v33 || x.v5 || x.psuP);
const ground = (x) => !!x && (x.gnd || x.psuN);

function check() {
  const N = buildNets(); const used = wiredIds(); const errors = [], warns = []; const seen = new Set();
  const E = (code, vars = {}) => { const k = code + JSON.stringify(vars); if (!seen.has(k)) { seen.add(k); errors.push({ code, vars }); } };
  const W = (code, vars = {}) => { const k = code + JSON.stringify(vars); if (!seen.has(k)) { seen.add(k); warns.push({ code, vars }); } };
  const P = (id) => props(N.of(id));
  const conn = (id) => N.of(id).some((x) => x !== id && (used.has(x) || x.startsWith('esp') && used.has(x))) && N.of(id).some((x) => used.has(x));
  const across = (id) => { if (!state.parts.has('res')) return null; const net = N.of(id); if (net.includes('res.a')) return P('res.b'); if (net.includes('res.b')) return P('res.a'); return null; };
  const m = mission();
  // generic electrical rules, per net that has a wire
  for (const net of N.all) {
    if (!net.some((x) => used.has(x))) continue;
    const p = props(net);
    const src = p.v33 || p.v5 || p.psuP, gnd = p.gnd || p.psuN;
    if (src && gnd) E('short', { what: [p.v33 && '3V3', p.v5 && '5V', p.psuP && t('bench.supplyPlus')].filter(Boolean).join(', ') + ' ↔ GND' });
    if (p.v33 && (p.v5 || p.psuP)) E('short2');
    if (p.v5 && p.psuP) W('twoSupplies');
    if (p.gpios.size && (p.v5 || p.psuP)) [...p.gpios].forEach((g) => E('5vGpio', { gpio: g }));
    else if (p.gpios.size && (p.v33 || gnd) && !p.part) [...p.gpios].forEach((g) => E('gpioShort', { gpio: g }));
    if (p.gpios.size > 1) W('gpioTied', { gpio: [...p.gpios].join(' + ') });
    if (p.part || p.gpios.size) for (const g of p.gpios) {
      if (!p.part && !net.some((x) => x.startsWith('bb.'))) continue;
      if ([0, 3, 45, 46].includes(g)) W('strap', { gpio: g });
      if ([35, 36, 37].includes(g)) W('psram', { gpio: g });
      if ([19, 20].includes(g)) W('usbPins', { gpio: g });
      if ([43, 44].includes(g)) W('uartPins', { gpio: g });
    }
  }
  // LED
  if (state.parts.has('led')) {
    const a = P('led.anode'), c = P('led.cathode'), aR = across('led.anode'), cR = across('led.cathode');
    if (drive(a) && ground(c)) E('noResistor');
    if ((ground(a) && (drive(c) || drive(cR))) || (ground(aR) && drive(c))) E('ledBackwards');
  }
  // servo
  if (state.parts.has('servo')) {
    const v = P('servo.vcc'), g = P('servo.gnd'), s = P('servo.sig');
    if (v.v33) E('servo3v3');
    if (v.v5) { if (state.servo === 'mg996r') E('servoUsb5v'); else W('sg90Usb'); }
    if ((v.psuP || s.gpios.size) && g.psuN && !g.gnd) E('commonGnd');
    if (v.psuP && !g.psuN && !g.gnd && P('psu.minus').ids.length > 1 && !P('psu.minus').gnd) E('commonGnd');
  }
  // mission rules
  for (const part of m.parts) if (!state.parts.has(part)) E('missingPart', { part: partName(part) });
  // part = partName(id): add the form with its article ({partArt}) from the per-part article field
  const withArticle = (name) => { const id = PART_TYPES.find((p) => partName(p) === name); return (id && S[`bench.part.${id}.withArticle`]) || name; };
  const gpioRule = (pinId, want, part) => {
    const p = P(pinId); const r = across(pinId); const gs = new Set([...p.gpios, ...(r ? r.gpios : [])]);
    if (!gs.size) { E('notWired', { what: pinName(pinId) }); return false; }
    if (!gs.has(want)) { E('wrongGpio', { want, got: [...gs].join(', '), part, partArt: withArticle(part) }); return false; }
    return true;
  };
  const has = (p) => state.parts.has(p);
  if ((m.id === 'blink' || m.id === 'button') && has('led') && has('res')) {
    const a = P('led.anode'), c = P('led.cathode'), aR = across('led.anode'), cR = across('led.cathode');
    if (!(ground(a) || ground(aR))) gpioRule('led.anode', 4, partName('led'));
    if (!(ground(c) || ground(cR)) && !(ground(a) || ground(aR))) E('missingGnd', { part: partName('led'), partArt: withArticle(partName('led')) });
  }
  if (m.id === 'button' && has('btn')) {
    const a = P('btn.a'), b = P('btn.b'); const gside = a.gpios.size ? 'btn.a' : (b.gpios.size ? 'btn.b' : null);
    if (!gside) E('notWired', { what: partName('btn') });
    else if (gpioRule(gside, 5, partName('btn'))) {
      const o = gside === 'btn.a' ? b : a;
      if (o.v33) E('btnTo3v3'); else if (!ground(o)) E('missingGnd', { part: partName('btn'), partArt: withArticle(partName('btn')) });
    }
  }
  if (m.id === 'buzzer' && has('buz')) {
    const pl = P('buz.plus'), mi = P('buz.minus');
    if (ground(pl) && mi.gpios.size) E('buzBackwards');
    else { gpioRule('buz.plus', 7, partName('buz')); if (!ground(mi)) E('missingGnd', { part: partName('buz'), partArt: withArticle(partName('buz')) }); }
  }
  if (m.id === 'neck' && has('servo')) {
    const v = P('servo.vcc'), g = P('servo.gnd');
    gpioRule('servo.sig', 4, partName('servo'));
    if (!v.psuP && !v.v5 && !v.v33) E('servoNoPower');
    if (!g.gnd && !g.psuN) E('missingGnd', { part: partName('servo'), partArt: withArticle(partName('servo')) });
    else if (!g.gnd) E('commonGnd');
  }
  if (m.id === 'eyes' && has('oled')) {
    const v = P('oled.vcc'), g = P('oled.gnd'), sda = P('oled.sda'), scl = P('oled.scl');
    if (v.v5) W('oled5v'); else if (!v.v33) E('oledNoPower');
    if (!ground(g)) E('missingGnd', { part: partName('oled'), partArt: withArticle(partName('oled')) });
    if (sda.gpios.has(14) && scl.gpios.has(13)) E('i2cSwapped');
    else { gpioRule('oled.sda', 13, 'OLED SDA'); gpioRule('oled.scl', 14, 'OLED SCL'); }
  }
  lastCheck = { errors, warns, ok: errors.length === 0 };
  return lastCheck;
}

// ---------- UI ----------
function renderResults() {
  const r = check(); const box = $('bench-results'); box.replaceChildren();
  const head = document.createElement('p'); head.className = 'bench-res__head ' + (r.errors.length ? 'is-bad' : (r.warns.length ? 'is-warn' : 'is-ok'));
  const empty = state.wires.length === 0;
  head.textContent = empty && r.errors.length ? t('bench.empty') : r.errors.length ? t('bench.nErrors', { n: r.errors.length }) : (r.warns.length ? t('bench.okWarn') : t('bench.ok'));
  box.appendChild(head);
  const ul = document.createElement('ul'); ul.className = 'bench-res__list';
  for (const [lvl, list] of [['error', r.errors], ['warn', r.warns]]) for (const it of list) {
    const li = document.createElement('li'); li.className = 'bench-res__item is-' + lvl; li.dataset.code = it.code; li.dataset.level = lvl;
    li.textContent = t(`bench.${lvl === 'error' ? 'err' : 'warn'}.${it.code}`, it.vars); ul.appendChild(li);
  }
  box.appendChild(ul);
  const badge = $('bench-badge'); badge.textContent = r.errors.length ? String(r.errors.length) : (r.warns.length ? '!' : '✓'); badge.className = 'bench-badge ' + head.className.split(' ')[1];
  $('bench-run').disabled = false; $('bench-run').classList.toggle('is-blocked', r.errors.length > 0);
}
function setStatus(msg, key = null, vars = {}) {
  statusMsg = { key, vars, msg };
  const v = { ...vars }; if (v.pinId) v.pin = pinName(v.pinId); if (v.aId) v.a = pinName(v.aId); if (v.bId) v.b = pinName(v.bId);
  $('bench-status').textContent = key ? t(key, v) : msg;
}
function idleStatus() {
  if (sim.running) return setStatus(null, 'bench.status.running');
  if (state.sel) return setStatus(null, 'bench.status.sel', { pinId: state.sel });
  const w = state.wires.find((x) => x.id === state.selWire); if (w) return setStatus(null, 'bench.status.wire', { aId: w.a, bId: w.b });
  setStatus(null, 'bench.status.idle');
}
function changed() { stop(); draw(); renderResults(); renderPalette(); $('bench-delete').disabled = !state.selWire;  saveBench(); }
function onPin(id) {
  state.selWire = null;
  if (!state.sel) { state.sel = id; draw(); idleStatus(); $('bench-delete').disabled = true; return; }
  if (state.sel === id) { state.sel = null; draw(); idleStatus(); return; }
  const a = state.sel; state.sel = null;
  if (state.wires.some((w) => (w.a === a && w.b === id) || (w.a === id && w.b === a))) { changed(); setStatus(null, 'bench.status.dup'); return; }
  state.wires.push({ id: 'w' + state.nextId++, a, b: id, color: state.color });
  changed(); setStatus(null, 'bench.status.added', { aId: a, bId: id });
}
function togglePart(p) {
  if (state.parts.has(p)) { state.parts.delete(p); state.wires = state.wires.filter((w) => !w.a.startsWith(p + '.') && !w.b.startsWith(p + '.')); if (state.sel && state.sel.startsWith(p + '.')) state.sel = null; }
  else state.parts.add(p);
  state.selWire = null; changed(); idleStatus();
}
function renderPalette() {
  $('bench-palette-list').querySelectorAll('[data-part-add]').forEach((b) => { const on = state.parts.has(b.dataset.partAdd); b.setAttribute('aria-pressed', on); b.querySelector('.bp-mark').textContent = on ? '✓' : '+'; });
}
function setMission(id, keepSim = false) {
  state.mission = id; if (!keepSim) stop(); saveBench();
  document.querySelectorAll('[data-mission]').forEach((b) => b.setAttribute('aria-selected', b.dataset.mission === id));
  const m = mission();
  $('bench-mtitle').textContent = t(`bench.m.${id}.title`); $('bench-mgoal').textContent = t(`bench.m.${id}.goal`);
  const ul = $('bench-steps'); ul.replaceChildren(); (t(`bench.m.${id}.steps`) || []).forEach((s) => { const li = document.createElement('li'); li.textContent = s; ul.appendChild(li); });
  $('bench-code').textContent = localizeCode(m.code); $('bench-elon').hidden = !m.elon;
  renderResults(); idleStatus();
}
function load(id, parts, wires) {
  state.parts = new Set(parts); state.wires = wires.map(([a, b]) => ({ id: 'w' + state.nextId++, a, b, color: 'red' })); state.sel = null; state.selWire = null;
  setMission(id); changed(); idleStatus(); return lastCheck;
}

// ---------- simulation ----------
let actx = null;
function beep() {
  try {
    actx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const o = actx.createOscillator(), g = actx.createGain(); o.type = 'square'; o.frequency.value = 2000; g.gain.value = 0.04;
    o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.2);
    sim.audio = actx.state || 'running';
  } catch (e) { sim.audio = 'unavailable'; }
  sim.beeps++; sim.beeping = true; applySim(); setTimeout(() => { sim.beeping = false; applySim(); }, 200);
}
function run() {
  const r = check(); if (sim.running) stop();
  if (r.errors.length) { renderResults(); setStatus(null, 'bench.runBlocked'); return false; }
  Object.assign(sim, { running: true, ledOn: false, toggles: 0, beeps: 0, angles: [], angle: 90, oled: 'off', frames: 0, timers: [], look: 0, blink: false });
  const every = (ms, fn) => { fn(); sim.timers.push(setInterval(fn, ms)); };
  const m = state.mission;
  if (m === 'blink') every(1000, () => { sim.ledOn = !sim.ledOn; sim.toggles++; applySim(); });
  if (m === 'buzzer') every(1000, beep);
  if (m === 'neck') { const seq = [90, 45, 90, 135]; let i = 0; every(1000, () => { sim.angle = seq[i++ % seq.length]; sim.angles.push(sim.angle); applySim(); }); }
  if (m === 'eyes') {
    sim.oled = 'boot'; applySim();
    sim.timers.push(setTimeout(() => { const looks = [0, -14, 0, 14]; let i = 0; every(700, () => { sim.oled = 'eyes'; sim.frames++; sim.blink = i % 5 === 4; sim.look = looks[i % 4]; i++; applySim(); }); }, 800));
  }
  $('bench-run').textContent = t('bench.stop'); $('bench-run').setAttribute('aria-pressed', 'true');
  applySim(); idleStatus(); return true;
}
function stop() {
  sim.timers.forEach((x) => { clearInterval(x); clearTimeout(x); }); sim.timers = []; const was = sim.running; sim.running = false;
  sim.ledOn = false; sim.oled = 'off'; sim.beeping = false;
  const b = $('bench-run'); if (b) { b.textContent = t('bench.run'); b.setAttribute('aria-pressed', 'false'); }
  if (was) { applySim(); idleStatus(); }
}
function press() {
  if (!sim.running || state.mission !== 'button') return;
  sim.ledOn = !sim.ledOn; sim.toggles++; const cap = document.querySelector('.btn-cap'); if (cap) { cap.classList.add('is-down'); setTimeout(() => cap.classList.remove('is-down'), 160); }
  applySim();
}
function applySim() {
  const svg = $('bench-svg'); if (!svg) return;
  svg.classList.toggle('is-running', sim.running);
  svg.querySelector('.card-part--led')?.classList.toggle('is-on', sim.running && sim.ledOn);
  svg.querySelector('.card-part--buz')?.classList.toggle('is-beep', !!sim.beeping);
  const arm = svg.querySelector('.servo-arm');
  if (arm) arm.setAttribute('transform', `rotate(${(sim.running ? sim.angle : 90) - 90} ${arm.dataset.cx} ${arm.dataset.cy})`);
  const scr = svg.querySelector('.oled-screen');
  if (scr) {
    scr.replaceChildren();
    if (sim.running && sim.oled === 'boot') { const e = el('text', { x: 64, y: 38, class: 'oled-txt', 'text-anchor': 'middle' }, scr); e.textContent = 'PC17'; }
    if (sim.running && sim.oled === 'eyes') { const h = sim.blink ? 4 : 36; [30, 72].forEach((x) => el('rect', { class: 'oled-px', x: x + sim.look, y: 32 - h / 2, width: 26, height: h, rx: Math.min(8, h / 2) }, scr)); }
  }
}

// ---------- boot ----------
async function init() {
  const root = $('bench'); if (!root) return;
  S = await (await fetch(`strings/bench.${LANG}.json`)).json();
  root.querySelectorAll('[data-bt]').forEach((e) => { e.textContent = t(e.dataset.bt); });
  root.querySelectorAll('[data-bt-aria]').forEach((e) => e.setAttribute('aria-label', t(e.dataset.btAria)));
  const tabs = $('bench-missions');
  MISSIONS.forEach((m) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'bench-tab' + (m.elon ? ' is-elon' : ''); b.dataset.mission = m.id; b.setAttribute('role', 'tab'); b.textContent = t(`bench.m.${m.id}.title`); tabs.appendChild(b); });
  const pal = $('bench-palette-list');
  PART_TYPES.forEach((p) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'bench-chip'; b.dataset.partAdd = p; b.innerHTML = '<span class="bp-mark" aria-hidden="true">+</span> '; b.append(partName(p)); pal.appendChild(b); });
  const cols = $('bench-colors');
  Object.entries(COLORS).forEach(([k, v]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'bench-color'; b.dataset.color = k; b.style.setProperty('--c', v); b.setAttribute('aria-label', t('bench.color.' + k)); b.setAttribute('aria-pressed', k === state.color); cols.appendChild(b); });
  root.addEventListener('click', (e) => {
    const svgHit = e.target.closest('#bench-svg');
    const pin = e.target.closest('[data-pin]'); if (pin) return onPin(pin.dataset.pin);
    const act = e.target.closest('[data-act]');
    if (act) {
      const a = act.dataset.act;
      if (a === 'press') return press();
      if (a === 'variant') { state.servo = state.servo === 'mg996r' ? 'sg90' : 'mg996r'; return changed(); }
      if (a === 'delete') { state.wires = state.wires.filter((w) => w.id !== state.selWire); state.selWire = null; changed(); return idleStatus(); }
      if (a === 'clear') { state.wires = []; state.parts.clear(); state.sel = null; state.selWire = null; changed(); return idleStatus(); }
      if (a === 'solution') { const m = mission(); return load(m.id, m.parts, m.solution); }
      if (a === 'run') { if (sim.running) return stop(); return run(); }
    }
    const w = e.target.closest('[data-wire]'); if (w) { state.sel = null; state.selWire = w.dataset.wire; draw(); $('bench-delete').disabled = false; return idleStatus(); }
    const mt = e.target.closest('[data-mission]'); if (mt) return setMission(mt.dataset.mission);
    const pa = e.target.closest('[data-part-add]'); if (pa) return togglePart(pa.dataset.partAdd);
    const c = e.target.closest('[data-color]'); if (c) { state.color = c.dataset.color; cols.querySelectorAll('[data-color]').forEach((x) => x.setAttribute('aria-pressed', x === c)); const sw = state.wires.find((x) => x.id === state.selWire); if (sw) { sw.color = state.color; draw(); } saveBench(); return; }
    if (svgHit && (state.sel || state.selWire)) { state.sel = null; state.selWire = null; draw(); $('bench-delete').disabled = true; idleStatus(); }
  });
  let rz; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { const host = $('bench-svg').parentElement; const mode = host.clientWidth < 600 ? 'p' : 'w'; if (mode !== layoutMode) draw(); }, 80); }).observe($('bench-svg').parentElement);
  onLangChange(async (l) => {
    LANG = l; S = await (await fetch(`strings/bench.${LANG}.json`)).json();
    root.querySelectorAll('[data-bt]').forEach((e) => { e.textContent = t(e.dataset.bt); });
    root.querySelectorAll('[data-bt-aria]').forEach((e) => e.setAttribute('aria-label', t(e.dataset.btAria)));
    tabs.querySelectorAll('[data-mission]').forEach((b) => { b.textContent = t(`bench.m.${b.dataset.mission}.title`); });
    pal.querySelectorAll('[data-part-add]').forEach((b) => { b.replaceChildren(); const m = document.createElement('span'); m.className = 'bp-mark'; m.setAttribute('aria-hidden', 'true'); b.append(m, ' ', partName(b.dataset.partAdd)); });
    cols.querySelectorAll('[data-color]').forEach((b) => b.setAttribute('aria-label', t('bench.color.' + b.dataset.color)));
    setMission(state.mission, true); renderPalette(); draw(); renderResults();
    if (statusMsg && statusMsg.key) setStatus(null, statusMsg.key, statusMsg.vars); else idleStatus();
    $('bench-run').textContent = t(sim.running ? 'bench.stop' : 'bench.run');
  });
  const restored = restoreBench();
  draw(); setMission(restored ? state.mission : 'blink'); renderPalette(); $('bench-delete').disabled = true;
  cols.querySelectorAll('[data-color]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.color === state.color));
  window.__bench = { ready: true, missions: MISSIONS.map(({ id, parts, solution, elon }) => ({ id, parts, solution, elon: !!elon })), state, sim, get lastCheck() { return lastCheck; }, load, run, stop, check };
}
init();
