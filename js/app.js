// Page logic: strings (separate file), sections, quiz and assembly wiring.
import { getLang, setLang, onLangChange } from './i18n.js';
let LANG = getLang();
let S = {};
const t = (key, vars) => {
  let s = S[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll('{' + k + '}', v);
  return s;
};

async function loadStrings() {
  const r = await fetch(`strings/${LANG}.json`);
  S = await r.json();
  document.documentElement.lang = LANG;
  document.title = t('meta.title');
  const md = document.querySelector('meta[name="description"]'); if (md) md.setAttribute('content', t('meta.description'));
  document.querySelectorAll('#lang-toggle [data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === LANG)));
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll('[data-t-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.tAria)); });
}

const PART_ORDER = ['module', 'antenna', 'usb-uart', 'usb-native', 'btn-reset', 'btn-boot', 'rgb-led', 'power-led', 'bridge', 'ldo', 'header-left', 'header-right'];

const MISSIONS = [
  { n: 1, url: 'https://wokwi.com/projects/new/esp32-s3', code:
`const int LED_PIN = 4;

void setup() {
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  delay(1000);
  digitalWrite(LED_PIN, LOW);
  delay(1000);
}` },
  { n: 2, url: 'https://wokwi.com/projects/new/esp32-s3', code:
`const int LED_PIN = 4;
const int BUTTON_PIN = 5;

void setup() {
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
}

void loop() {
  bool pressed = digitalRead(BUTTON_PIN) == LOW;
  digitalWrite(LED_PIN, pressed ? HIGH : LOW);
}` },
  { n: 3, url: 'https://wokwi.com/projects/new/esp32-s3', code:
`int counter = 0;

void setup() {
  Serial.begin(115200);
}

void loop() {
  Serial.print("Hello from the ESP32-S3! Count: ");
  Serial.println(counter++);
  delay(1000);
}` },
  { n: 4, url: 'https://wokwi.com/projects/new/esp32-s3', code:
`// Needs the Adafruit NeoPixel library (add it in Wokwi's Library Manager).
#include <Adafruit_NeoPixel.h>

// GPIO38 on the official v1.1 board; many N16R8 clones use GPIO48.
#define RGB_PIN 48
Adafruit_NeoPixel rgb(1, RGB_PIN, NEO_GRB + NEO_KHZ800);

void setup() {
  rgb.begin();
}

void loop() {
  rgb.setPixelColor(0, rgb.Color(0, 150, 120));  // teal
  rgb.show();
  delay(1000);
  rgb.setPixelColor(0, rgb.Color(255, 120, 0));  // orange
  rgb.show();
  delay(1000);
}` },
];

// Code comments are English in the code; French comes from strings keys "cmt.<exact comment text>".
const localizeCode = (code) => code.replace(/\/\/([^\n]*)/g, (m, c) => { const k = 'cmt.' + c.trim(); return LANG !== 'en' && S[k] ? m.replace(c.trim(), S[k]) : m; });

// Dynamic messages remember their key so they can be re-translated on a language switch.
function setMsg(el, key, refs = {}) {
  el.dataset.msgKey = key; el.dataset.msgRefs = JSON.stringify(refs);
  const vars = {};
  for (const [k, v] of Object.entries(refs)) {
    if (typeof v === 'string' && /^part\..+\.name$/.test(v)) { // part reference: also expose the form with its article (per-part article field)
      vars[k] = t(v);
      vars[k + 'Art'] = S[v.replace(/\.name$/, '.withArticle')] ?? vars[k];
      vars[k + 'De'] = S[v.replace(/\.name$/, '.deArticle')] ?? vars[k];
    } else vars[k] = v;
  }
  el.textContent = key ? t(key, vars) : '';
}
function refreshMsg(el) { if (el && el.dataset.msgKey !== undefined) setMsg(el, el.dataset.msgKey, JSON.parse(el.dataset.msgRefs || '{}')); }

function buildSections() {
  document.querySelectorAll('#start-cards, #months, #mission-grid, #stats, #parts-list, #cmp tbody').forEach((c) => c.replaceChildren());
  // start cards
  const sc = document.getElementById('start-cards');
  const links = ['#hero', '#quiz', '#quiz', '#missions'];
  const acts = [null, 'quiz-start', 'asm-start', null];
  for (let i = 1; i <= 4; i++) {
    const a = document.createElement('article');
    a.className = 'scard card';
    a.innerHTML = `<span class="scard__tag"></span><h3></h3><p></p><a></a>`;
    a.querySelector('.scard__tag').textContent = t(`start.${i}.tag`);
    a.querySelector('h3').textContent = t(`start.${i}.title`);
    a.querySelector('p').textContent = t(`start.${i}.text`);
    const link = a.querySelector('a');
    link.textContent = t(`start.${i}.link`) + ' →';
    link.href = links[i - 1];
    if (acts[i - 1]) link.dataset.action = acts[i - 1];
    sc.appendChild(a);
  }
  // months
  const months = document.getElementById('months');
  for (let m = 1; m <= 4; m++) {
    const d = document.createElement('details');
    d.className = 'month';
    if (m === 1) d.open = true;
    d.innerHTML = `<summary><span class="month__label"></span><span class="month__title"></span></summary><ol></ol>`;
    d.querySelector('.month__label').textContent = t(`course.m${m}.label`);
    d.querySelector('.month__title').textContent = t(`course.m${m}.title`);
    const ol = d.querySelector('ol');
    for (let l = 1; l <= 4; l++) { const li = document.createElement('li'); li.textContent = t(`course.m${m}.l${l}`); ol.appendChild(li); }
    months.appendChild(d);
  }
  // missions
  const mg = document.getElementById('mission-grid');
  for (const m of MISSIONS) {
    const a = document.createElement('article');
    a.className = 'mission card';
    a.innerHTML = `
      <p class="mission__meta"><span class="scard__tag">0${m.n}</span><span>${t('missions.level')}</span><span>· ${t(`mission.${m.n}.time`)}</span></p>
      <h3></h3><p class="goal"></p>
      <div class="mission__block"><strong>${t('missions.wiring')}</strong><p class="wiring"></p></div>
      <div class="mission__block"><strong>${t('missions.code')}</strong><pre><code></code></pre></div>
      <div class="mission__foot">
        <a class="btn btn--teal btn--sm" target="_blank" rel="noopener"></a>
        <button class="btn btn--paper btn--sm" type="button" data-copy></button>
      </div>`;
    a.querySelector('h3').textContent = t(`mission.${m.n}.title`);
    a.querySelector('.goal').textContent = t(`mission.${m.n}.goal`);
    a.querySelector('.wiring').textContent = t(`mission.${m.n}.wiring`);
    const code = localizeCode(m.code);
    a.querySelector('code').textContent = code;
    const open = a.querySelector('.mission__foot a');
    open.href = m.url; open.textContent = t('missions.open') + ' ↗';
    const cp = a.querySelector('[data-copy]');
    cp.textContent = t('missions.copy');
    cp.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(code); cp.textContent = t('missions.copied'); }
      catch { const r = document.createRange(); r.selectNodeContents(a.querySelector('code')); getSelection().removeAllRanges(); getSelection().addRange(r); }
      setTimeout(() => (cp.textContent = t('missions.copy')), 1600);
    });
    mg.appendChild(a);
  }
  // stats
  const stats = document.getElementById('stats');
  for (const k of ['clock', 'flash', 'psram', 'gpio', 'wireless', 'logic']) {
    const d = document.createElement('div');
    d.className = 'stat';
    d.innerHTML = `<span></span><strong></strong>`;
    d.querySelector('span').textContent = t(`lesson.stat.${k}`);
    d.querySelector('strong').textContent = t(`lesson.stat.${k}.v`);
    stats.appendChild(d);
  }
  // parts list
  const pl = document.getElementById('parts-list');
  for (const id of PART_ORDER) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.showPart = id;
    b.innerHTML = `<strong></strong><span></span>`;
    b.querySelector('strong').textContent = t(`part.${id}.name`);
    b.querySelector('span').textContent = t('parts.show') + ' ↑';
    li.appendChild(b);
    pl.appendChild(li);
  }
  // compare
  const tb = document.querySelector('#cmp tbody');
  for (let r = 1; r <= 4; r++) {
    const tr = document.createElement('tr');
    if (r === 1) tr.className = 'is-shown';
    const th = document.createElement('th');
    th.scope = 'row';
    th.innerHTML = `<span class="nm"></span><span class="maker"></span>` + (r === 1 ? `<span class="chip-tag"></span>` : '');
    th.querySelector('.nm').textContent = t(`compare.r${r}.name`);
    th.querySelector('.maker').textContent = t(`compare.r${r}.maker`);
    if (r === 1) th.querySelector('.chip-tag').textContent = t('compare.shown');
    tr.appendChild(th);
    for (const c of ['chip', 'clock', 'flash', 'ram', 'gpio', 'wireless', 'logic', 'usb']) {
      const td = document.createElement('td');
      td.textContent = t(`compare.r${r}.${c}`);
      tr.appendChild(td);
    }
    tb.appendChild(tr);
  }
  document.getElementById('quiz-count').textContent = t('practice.find.count', { n: t('quiz.count') });
  document.getElementById('hint').textContent = t(matchMedia('(pointer: coarse)').matches ? 'hero.hint.touch' : 'hero.hint.desktop');
}

// ---------- menu ----------
function setupMenu() {
  const btn = document.getElementById('menu-btn');
  const nav = document.getElementById('nav');
  btn.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    btn.setAttribute('aria-expanded', String(open));
  });
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) { nav.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); } });
}

// ---------- 3D interactions ----------
function setup3D(scene, REMOVABLE) {
  const $ = (id) => document.getElementById(id);
  const info = $('info'), partcard = $('partcard'), quizpanel = $('quizpanel'), asmpanel = $('asmpanel');
  const hero = $('hero');

  const infoToggle = $('info-toggle');
  if (infoToggle) infoToggle.addEventListener('click', () => {
    const c = info.classList.toggle('is-collapsed');
    infoToggle.setAttribute('aria-expanded', String(!c));
  });
  function showPanel(which) {
    info.hidden = which !== 'info';
    if (which !== 'info' && scene.mobile) info.classList.add('is-collapsed');
    partcard.hidden = which !== 'part';
    quizpanel.hidden = which !== 'quiz';
    asmpanel.hidden = which !== 'assemble';
  }
  let partShown = null;
  function showPart(id) {
    partShown = id || null;
    if (!id) { scene.clearHighlight(); if (scene.mode === 'explore') showPanel('info'); return; }
    scene.setHighlight(id);
    $('partcard-title').textContent = t('part.' + id + '.name');
    $('partcard-desc').textContent = t('part.' + id + '.desc');
    showPanel('part');
  }
  function scrollToHero() { hero.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

  // views
  document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('[data-view]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    scene.setView(b.dataset.view);
  }));
  document.querySelector('[data-action="toggle-rotate"]').addEventListener('click', (e) => {
    scene.autoRotate = !scene.autoRotate;
    e.currentTarget.setAttribute('aria-pressed', String(scene.autoRotate));
  });
  document.querySelector('[data-action="toggle-labels"]').addEventListener('click', (e) => {
    scene.setLabels(!scene.labelsOn);
    e.currentTarget.setAttribute('aria-pressed', String(scene.labelsOn));
  });

  // ---- quiz ----
  const QN = Number(t('quiz.count'));
  const quiz = { i: 0, score: 0, tries: 0, hinted: false, answered: false };
  const fb = $('quiz-feedback');
  function quizQuestion() {
    const n = quiz.i + 1;
    $('quiz-progress').textContent = t('quiz.progress', { n, total: QN });
    $('quiz-question').textContent = t(`quiz.q${n}.text`);
    setMsg(fb, ''); fb.className = 'quizpanel__feedback';
    quiz.tries = 0; quiz.hinted = false; quiz.answered = false;
    $('quiz-actions').hidden = false; $('quiz-done').hidden = true;
    [...$('quiz-actions').querySelectorAll('[data-next]')].forEach((x) => x.remove()); // Next only after an answer
    scene.clearHighlight();
  }
  function startQuiz() {
    if (scene.mode === 'assemble') endAssembly();
    scene.mode = 'quiz';
    quiz.i = 0; quiz.score = 0;
    showPanel('quiz'); quizQuestion(); scrollToHero();
    setPressed('quiz-start', true); setPressed('asm-start', false);
  }
  function quizAdvance() {
    if (!quiz.answered) return;
    quiz.i++;
    if (quiz.i >= QN) {
      $('quiz-progress').textContent = '';
      $('quiz-question').textContent = t('quiz.done.title');
      setMsg(fb, 'quiz.done.score', { score: quiz.score, total: QN });
      $('quiz-actions').hidden = true; $('quiz-done').hidden = false;
      scene.clearHighlight();
      return;
    }
    quizQuestion();
  }
  function nextButton() {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn btn--teal btn--sm'; b.dataset.tNext = '1'; b.textContent = t('quiz.next') + ' →';
    b.addEventListener('click', quizAdvance);
    return b;
  }
  function quizPick(part) {
    if (quiz.answered || quiz.i >= QN) return;
    const target = t(`quiz.q${quiz.i + 1}.part`);
    const name = t('part.' + part + '.name');
    if (part === target) {
      quiz.answered = true;
      if (quiz.tries === 0 && !quiz.hinted) quiz.score++;
      setMsg(fb, 'quiz.correct', { part: 'part.' + target + '.name' }); fb.className = 'quizpanel__feedback is-ok';
      scene.setHighlight(target, '#2f9e62');
      $('quiz-actions').hidden = false;
      [...$('quiz-actions').querySelectorAll('[data-next]')].forEach((x) => x.remove());
      const nb = nextButton(); nb.dataset.next = '1'; $('quiz-actions').prepend(nb);
    } else {
      quiz.tries++;
      setMsg(fb, 'quiz.wrong', { part: 'part.' + part + '.name' }); fb.className = 'quizpanel__feedback is-bad';
    }
  }
  function endQuiz() {
    scene.mode = 'explore'; scene.clearHighlight(); showPanel('info');
    setPressed('quiz-start', false);
  }

  // ---- assembly ----
  const asm = { selected: null };
  const tray = $('tray');
  function buildTray() {
    tray.innerHTML = '';
    for (const id of REMOVABLE) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'tray__item'; b.dataset.tray = id;
      b.setAttribute('aria-pressed', 'false');
      b.textContent = t('part.' + id + '.name');
      b.addEventListener('click', () => {
        if (scene.placed.has(id)) return;
        asm.selected = asm.selected === id ? null : id;
        tray.querySelectorAll('.tray__item').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.tray === asm.selected)));
        if (asm.selected) setMsg($('asm-msg'), 'asm.selected', { part: 'part.' + asm.selected + '.name' }); else setMsg($('asm-msg'), 'asm.intro');
      });
      tray.appendChild(b);
    }
  }
  function asmProgress() {
    $('asm-progress').textContent = t('asm.progress', { placed: scene.placed.size, total: REMOVABLE.length });
    tray.querySelectorAll('.tray__item').forEach((x) => {
      const done = scene.placed.has(x.dataset.tray);
      x.classList.toggle('is-placed', done);
      if (done) x.setAttribute('aria-pressed', 'false');
    });
  }
  function startAssembly() {
    if (scene.mode === 'quiz') endQuiz();
    scene.startAssembly();
    asm.selected = null;
    buildTray(); asmProgress();
    setMsg($('asm-msg'), 'asm.intro');
    showPanel('assemble'); scrollToHero();
    scene.setView('iso');
    setPressed('asm-start', true); setPressed('quiz-start', false);
  }
  function endAssembly() {
    scene.endAssembly(); showPanel('info');
    setPressed('asm-start', false);
  }
  function assembleTap(hit) {
    if (!hit) return;
    const fpId = hit.footprint || (hit.part && hit.part !== 'pcb' && !scene.placed.has(hit.part) ? hit.part : null);
    if (!asm.selected) {
      if (hit.part && scene.placed.has(hit.part) && hit.part !== 'pcb') return;
      setMsg($('asm-msg'), 'asm.intro');
      return;
    }
    if (!fpId) return;
    if (fpId === asm.selected) {
      scene.placePart(fpId);
      setMsg($('asm-msg'), 'asm.placed', { part: 'part.' + fpId + '.name' });
      asm.selected = null;
      asmProgress();
      if (scene.placed.size === REMOVABLE.length) setMsg($('asm-msg'), 'asm.done');
    } else {
      scene.flashFootprint(fpId, '#e0402e');
      setMsg($('asm-msg'), 'asm.wrong', { part: 'part.' + asm.selected + '.name' });
    }
  }
  function setPressed(action, on) {
    document.querySelectorAll(`[data-action="${action}"]`).forEach((b) => b.setAttribute('aria-pressed', String(on)));
  }

  threeD = { relabel() {
    if (scene.markerEls) for (const [id, el] of Object.entries(scene.markerEls)) el.textContent = t('part.' + id + '.name');
    if (partShown) { $('partcard-title').textContent = t('part.' + partShown + '.name'); $('partcard-desc').textContent = t('part.' + partShown + '.desc'); }
    refreshMsg(fb); refreshMsg($('asm-msg'));
    document.querySelectorAll('#tray [data-tray]').forEach((b) => { b.textContent = t('part.' + b.dataset.tray + '.name'); });
    document.querySelectorAll('[data-t-next]').forEach((b) => { b.textContent = t('quiz.next') + ' →'; });
    if (scene.mode === 'quiz') {
      if (quiz.i >= QN) { $('quiz-progress').textContent = ''; $('quiz-question').textContent = t('quiz.done.title'); }
      else { const n = quiz.i + 1; $('quiz-progress').textContent = t('quiz.progress', { n, total: QN }); $('quiz-question').textContent = t(`quiz.q${n}.text`); }
    }
    asmProgress();
  } };
  scene.hooks.onPartPick = (id) => { if (scene.mode === 'explore') showPart(id); };
  scene.hooks.onQuizPick = quizPick;
  scene.hooks.onAssembleTap = assembleTap;

  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-action]');
    if (a) {
      const act = a.dataset.action;
      if (act === 'quiz-start') { e.preventDefault(); startQuiz(); }
      if (act === 'asm-start') { e.preventDefault(); scene.mode === 'assemble' ? endAssembly() : startAssembly(); }
      if (act === 'quiz-exit') endQuiz();
      if (act === 'quiz-again') { quiz.i = 0; quiz.score = 0; quizQuestion(); }
      if (act === 'quiz-hint') {
        if (quiz.answered || quiz.i >= QN) return;
        quiz.hinted = true;
        scene.setHighlight(t(`quiz.q${quiz.i + 1}.part`));
        setMsg(fb, 'quiz.hintShown'); fb.className = 'quizpanel__feedback';
      }
      if (act === 'quiz-skip') {
        if (quiz.answered || quiz.i >= QN) return;
        quiz.answered = true;
        const target = t(`quiz.q${quiz.i + 1}.part`);
        scene.setHighlight(target);
        setMsg(fb, 'quiz.skipped', { part: 'part.' + target + '.name' }); fb.className = 'quizpanel__feedback';
        const nb = nextButton(); nb.dataset.next = '1'; $('quiz-actions').prepend(nb);
      }
      if (act === 'asm-exit') endAssembly();
      if (act === 'asm-reset') { scene.endAssembly(); startAssembly(); }
      if (act === 'close-part') showPart(null);
    }
    const sp = e.target.closest('[data-show-part]');
    if (sp) {
      if (scene.mode !== 'explore') { scene.mode === 'assemble' ? endAssembly() : endQuiz(); }
      scrollToHero();
      scene.setView('iso');
      showPart(sp.dataset.showPart);
    }
  });
}

let threeD = null; // { scene } once loaded, for language refresh
async function applyLang(l) {
  LANG = l;
  await loadStrings();
  buildSections();
  if (threeD) threeD.relabel();
}
function setupLangToggle() {
  document.getElementById('lang-toggle')?.addEventListener('click', (e) => { const b = e.target.closest('[data-lang]'); if (b) setLang(b.dataset.lang); });
  onLangChange((l) => { applyLang(l); });
}
async function main() {
  await loadStrings();
  buildSections();
  setupMenu();
  setupLangToggle();
  const loader = document.getElementById('loader');
  try {
    const mod = await import('./scene3d.js');
    const scene = new mod.Scene3D(document.getElementById('viewer'), document.getElementById('markers'), t, {});
    scene.placed = new Set(mod.REMOVABLE);
    setup3D(scene, mod.REMOVABLE);
    loader.classList.add('is-hidden');
    window.__scene = scene; // for tests
  } catch (err) {
    console.error(err);
    loader.textContent = t('hero.nowebgl');
  }
}
main();
