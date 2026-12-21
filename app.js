'use strict';
/* 花言葉クイズ — 正解は1〜4個（複数選択式） */

const LS = { stats: 'hanaquiz.stats.v1', settings: 'hanaquiz.settings.v1' };
let FLOWERS = [];
let BYID = {};
let ALLWORDS = [];        // 全花の「全般」の花言葉（重複なし）
let OWNERS = {};          // 花言葉 → その言葉を持つ花の名前
let game = null;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

function loadJSON(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; }
}
function saveJSON(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }
function shuffle(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const randInt = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function show(id) {
  $$('.screen').forEach((s) => s.classList.toggle('active', s.id === 'screen-' + id));
  window.scrollTo(0, 0);
  if (id === 'home') refreshHome();
  if (id === 'stats') renderStats();
  if (id === 'zukan') renderZukan();
  if (id === 'credits') renderCredits();
}

async function init() {
  FLOWERS = await (await fetch('flowers.json')).json();
  FLOWERS.forEach((f) => (BYID[f.id] = f));
  ALLWORDS = [...new Set(FLOWERS.flatMap((f) => f.words))];
  FLOWERS.forEach((f) => f.words.forEach((w) => (OWNERS[w] ||= []).push(f.name)));

  $$('[data-go]').forEach((b) => b.addEventListener('click', () => show(b.dataset.go)));
  const st = loadJSON(LS.settings, {});
  if (st.range) $('#set-range').value = st.range;
  if (st.count) $('#set-count').value = st.count;
  $('#set-hint').checked = !!st.hint;
  $('#settings').addEventListener('change', refreshHome);
  $('#settings').addEventListener('submit', (e) => { e.preventDefault(); startGame(false); });
  $('#btn-review').addEventListener('click', () => startGame(true));
  $('#btn-review2').addEventListener('click', () => startGame(true));
  $('#btn-submit').addEventListener('click', submitAnswer);
  $('#btn-next').addEventListener('click', nextQuestion);
  $('#btn-prev').addEventListener('click', prevQuestion);
  $('#btn-reset-stats').addEventListener('click', () => {
    if (confirm('成績をすべて消しますか？')) { saveJSON(LS.stats, {}); renderStats(); }
  });
  $('#zukan-q').addEventListener('input', renderZukan);
  $('#zukan-range').addEventListener('change', renderZukan);
  document.addEventListener('keydown', onKey);
  refreshHome();
}

function readSettings() {
  const s = {
    range: $('#set-range').value,
    count: Math.max(1, Math.min(400, parseInt($('#set-count').value, 10) || 10)),
    hint: $('#set-hint').checked,
  };
  saveJSON(LS.settings, s);
  return s;
}
const poolFor = (range) => FLOWERS.filter((f) => range === 'all' || f.famous);
function wrongIds() {
  const stats = loadJSON(LS.stats, {});
  return Object.keys(stats).filter((id) => BYID[id] && stats[id].last === false);
}
function refreshHome() {
  const s = readSettings();
  $('#review-count').textContent = wrongIds().length;
  $('#btn-review').disabled = wrongIds().length === 0;
  $('#pool-info').textContent = `出題対象 ${poolFor(s.range).length} 種類（全 ${FLOWERS.length} 種類）`;
}

/* ---------- 問題づくり ---------- */
// 似た言葉（片方がもう片方を含む）は「別の出典では正解」になりかねないので、不正解の選択肢から外す
function related(a, b) { return a === b || (a.length >= 2 && b.includes(a)) || (b.length >= 2 && a.includes(b)); }

function buildQuestion(f) {
  const own = f.words;
  const k = randInt(1, Math.min(4, own.length));            // 正解の数（1〜4、花言葉の数まで）
  const correct = shuffle(own).slice(0, k);
  const block = [...own, ...Object.values(f.variants || {}).flat()];
  const pool = shuffle(ALLWORDS.filter((w) => !block.some((b) => related(w, b))));
  const wrong = [];
  for (const w of pool) {
    if (wrong.length >= 4 - k) break;
    if (wrong.some((x) => related(x, w)) || correct.some((x) => related(x, w))) continue;
    wrong.push(w);
  }
  const options = shuffle([...correct.map((w) => ({ w, ok: true })), ...wrong.map((w) => ({ w, ok: false }))]);
  return { id: f.id, options, selected: new Set(), answered: false, perfect: null };
}

function startGame(review) {
  const s = readSettings();
  let ids = review ? wrongIds() : poolFor(s.range).map((f) => f.id);
  if (!ids.length) { alert('出題できる花がありません'); return; }
  ids = shuffle(ids).slice(0, review ? ids.length : s.count);
  game = { qs: ids.map((id) => buildQuestion(BYID[id])), cur: 0, hint: s.hint, review };
  show('quiz');
  renderQuestion();
}

/* ---------- 出題画面 ---------- */
function renderQuestion() {
  const q = game.qs[game.cur];
  const f = BYID[q.id];
  const n = game.qs.length;
  $('#q-progress').textContent = `${game.cur + 1} / ${n}`;
  $('#q-score').textContent = `完全正解 ${game.qs.filter((x) => x.perfect).length}`;
  $('#q-bar').style.width = `${(game.qs.filter((x) => x.answered).length / n) * 100}%`;
  const img = $('#q-img');
  img.src = f.img; img.alt = f.name + 'の写真';
  $('#q-name').textContent = f.name;
  $('#q-aka').textContent = f.aka?.length ? `（${f.aka.join('・')}）` : '';
  const nOk = q.options.filter((o) => o.ok).length;
  $('#q-prompt').innerHTML = game.hint
    ? `この花の花言葉をすべて選んでください <span class="hint">（正解は ${nOk} つ）</span>`
    : 'この花の花言葉をすべて選んでください <span class="muted small">（1〜4つ）</span>';

  const box = $('#choices');
  box.innerHTML = '';
  const keys = ['A', 'S', 'D', 'F'];
  q.options.forEach((o, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'choice';
    b.innerHTML = `<span class="w">${esc(o.w)}</span><span class="mark"></span><kbd>${keys[i]}</kbd>`;
    b.addEventListener('click', () => toggle(i));
    box.appendChild(b);
  });
  paintChoices();
  // 次の写真を先読み
  const nx = game.qs[game.cur + 1];
  if (nx) { const p = new Image(); p.src = BYID[nx.id].img; }
}

function paintChoices() {
  const q = game.qs[game.cur];
  const btns = $$('#choices .choice');
  q.options.forEach((o, i) => {
    const b = btns[i];
    const sel = q.selected.has(i);
    b.classList.toggle('selected', sel);
    b.classList.remove('hit', 'miss', 'wrong', 'okno', 'done');
    const mark = b.querySelector('.mark');
    mark.textContent = '';
    if (q.answered) {
      b.classList.add('done');
      if (o.ok && sel) { b.classList.add('hit'); mark.textContent = '○ 正解（選べた）'; }
      else if (o.ok && !sel) { b.classList.add('miss'); mark.textContent = '△ 正解（見逃し）'; }
      else if (!o.ok && sel) { b.classList.add('wrong'); mark.textContent = `× 不正解（${ownerText(o.w)}）`; }
      else { b.classList.add('okno'); mark.textContent = `― 選ばなくて正解（${ownerText(o.w)}）`; }
    }
  });
  $('#btn-submit').classList.toggle('hidden', q.answered);
  $('#btn-submit').disabled = q.selected.size === 0;
  $('#btn-next').classList.toggle('hidden', !q.answered);
  $('#btn-next').firstChild.textContent = game.cur === game.qs.length - 1 ? '結果を見る ' : '次へ ▶ ';
  $('#btn-prev').classList.toggle('hidden', game.cur === 0);
  if (q.answered) renderExplain(q); else $('#explain').classList.add('hidden');
}

function ownerText(w) {
  const o = OWNERS[w] || [];
  return o.length ? `${o.slice(0, 2).join('・')}${o.length > 2 ? 'など' : ''}の花言葉` : '別の花の花言葉';
}

function toggle(i) {
  const q = game.qs[game.cur];
  if (q.answered || i >= q.options.length) return;
  q.selected.has(i) ? q.selected.delete(i) : q.selected.add(i);
  paintChoices();
}

function submitAnswer() {
  const q = game.qs[game.cur];
  if (q.answered || q.selected.size === 0) return;
  q.answered = true;
  q.perfect = q.options.every((o, i) => o.ok === q.selected.has(i));
  q.optHits = q.options.filter((o, i) => o.ok === q.selected.has(i)).length;
  recordResult(q.id, q.perfect);
  playEffect(q.perfect);
  paintChoices();
  $('#q-score').textContent = `完全正解 ${game.qs.filter((x) => x.perfect).length}`;
  $('#q-bar').style.width = `${(game.qs.filter((x) => x.answered).length / game.qs.length) * 100}%`;
  $('#explain').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderExplain(q) {
  const f = BYID[q.id];
  const inQ = new Set(q.options.filter((o) => o.ok).map((o) => o.w));
  const variants = Object.entries(f.variants || {});
  const p = f.photo || {};
  $('#explain').innerHTML = `
    <h3><span class="verdict ${q.perfect ? 'ok' : 'ng'}">${q.perfect ? '◎ 完全正解' : `△ 惜しい（4つ中 ${q.optHits} つ合っています）`}</span></h3>
    <p class="small muted">${esc(f.name)}の花言葉（全般）</p>
    <div class="tags">${f.words.map((w) => `<span class="tag ${inQ.has(w) ? 'inq' : ''}">${esc(w)}</span>`).join('')}</div>
    ${variants.length ? `<p class="small muted">色・種類別の花言葉（出題の正解には含めていません）</p>
      <dl class="variants">${variants.map(([k, ws]) => `<dt>${esc(k)}</dt><dd>${ws.map(esc).join('、')}</dd>`).join('')}</dl>` : ''}
    <p class="small">出典: <a href="${esc(f.src)}" target="_blank" rel="noopener">花言葉-由来「${esc(f.name)}」</a>${f.wiki ? ` ／ <a href="https://ja.wikipedia.org/wiki/${encodeURIComponent(f.wiki)}" target="_blank" rel="noopener">Wikipedia「${esc(f.wiki)}」</a>` : ''}</p>
    <p class="credit">写真: ${esc(p.artist || '不明')}（${esc(p.license || '')}）<a href="${esc(p.page || '#')}" target="_blank" rel="noopener">Wikimedia Commons</a></p>`;
  $('#explain').classList.remove('hidden');
}

function nextQuestion() {
  if (!game.qs[game.cur].answered) return;
  if (game.cur < game.qs.length - 1) { game.cur++; renderQuestion(); window.scrollTo(0, 0); }
  else finishGame();
}
function prevQuestion() {
  if (game.cur > 0) { game.cur--; renderQuestion(); window.scrollTo(0, 0); }
}

function finishGame() {
  const qs = game.qs.filter((q) => q.answered);
  const perfect = qs.filter((q) => q.perfect).length;
  const opt = qs.reduce((a, q) => a + q.optHits, 0);
  $('#r-score').textContent = `${perfect} / ${qs.length} 問 完全正解`;
  $('#r-sub').textContent = `選択肢ごとの正答率 ${qs.length ? Math.round((opt / (qs.length * 4)) * 100) : 0}%（「選ぶ／選ばない」が合っていた割合）`;
  $('#r-list').innerHTML = qs.map((q) => {
    const f = BYID[q.id];
    return `<li><img src="${esc(f.img)}" alt=""><div><b class="${q.perfect ? 'ok' : 'ng'}">${q.perfect ? '◎' : '△'}</b> <b>${esc(f.name)}</b><br>
      <span class="small muted">${f.words.map(esc).join('・')}</span></div></li>`;
  }).join('');
  show('result');
}

/* ---------- 成績 ---------- */
function recordResult(id, ok) {
  const stats = loadJSON(LS.stats, {});
  const s = stats[id] || { n: 0, ok: 0 };
  s.n++; if (ok) s.ok++; s.last = ok; s.t = Date.now();
  stats[id] = s;
  saveJSON(LS.stats, stats);
}
function renderStats() {
  const stats = loadJSON(LS.stats, {});
  const rows = Object.entries(stats).filter(([id]) => BYID[id]);
  if (!rows.length) { $('#stats-body').innerHTML = '<p class="muted">まだ記録がありません。</p>'; return; }
  const n = rows.reduce((a, [, s]) => a + s.n, 0), ok = rows.reduce((a, [, s]) => a + s.ok, 0);
  rows.sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n || b[1].n - a[1].n);
  $('#stats-body').innerHTML = `<p>出題 ${n} 回／完全正解 ${ok} 回（${Math.round((ok / n) * 100)}%）・出題した花 ${rows.length} 種類</p>
    <table class="stats"><tr><th>花</th><th>完全正解</th><th>直近</th></tr>
    ${rows.map(([id, s]) => `<tr><td>${esc(BYID[id].name)}</td><td>${s.ok} / ${s.n}</td><td class="${s.last ? 'ok' : 'ng'}">${s.last ? '◎' : '△'}</td></tr>`).join('')}</table>`;
}

/* ---------- 図鑑 ---------- */
function renderZukan() {
  const q = $('#zukan-q').value.trim();
  const range = $('#zukan-range').value;
  const stats = loadJSON(LS.stats, {});
  const list = poolFor(range).filter((f) => !q || f.name.includes(q) || f.aka.some((a) => a.includes(q))
    || f.words.some((w) => w.includes(q)) || Object.values(f.variants).flat().some((w) => w.includes(q)));
  $('#zukan-info').textContent = `${list.length} 種類`;
  $('#zukan-body').innerHTML = list.map((f) => {
    const s = stats[f.id];
    const v = Object.entries(f.variants);
    return `<div class="zcard"><img loading="lazy" src="${esc(f.img)}" alt="${esc(f.name)}"><div class="body">
      <div class="nm">${esc(f.name)}${f.aka.length ? ` <span class="small muted">（${esc(f.aka.join('・'))}）</span>` : ''}</div>
      <div class="tags">${f.words.map((w) => `<span class="tag">${esc(w)}</span>`).join('')}</div>
      ${v.length ? `<dl class="variants">${v.map(([k, ws]) => `<dt>${esc(k)}</dt><dd>${ws.map(esc).join('、')}</dd>`).join('')}</dl>` : ''}
      ${s ? `<div class="rec muted">成績 ${s.ok} / ${s.n}</div>` : ''}
      <a class="small" href="${esc(f.src)}" target="_blank" rel="noopener">出典</a></div></div>`;
  }).join('');
}

function renderCredits() {
  if ($('#credits-body').childElementCount) return;
  $('#credits-body').innerHTML = FLOWERS.map((f) => {
    const p = f.photo || {};
    return `<p><b>${esc(f.name)}</b>: ${esc(p.artist || '不明')} — ${esc(p.license || '')} — <a href="${esc(p.page || '#')}" target="_blank" rel="noopener">${esc(p.file || '')}</a></p>`;
  }).join('');
}

/* ---------- キー操作・効果音 ---------- */
function onKey(e) {
  if (!$('#screen-quiz').classList.contains('active') || !game) return;
  if (e.target.matches('input,select,textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  const map = { a: 0, s: 1, d: 2, f: 3, 1: 0, 2: 1, 3: 2, 4: 3 };
  const q = game.qs[game.cur];
  if (k in map) { toggle(map[k]); e.preventDefault(); }
  else if (k === 'j' || (k === 'enter' && !q.answered)) { submitAnswer(); e.preventDefault(); }
  else if (k === 'k' || (k === 'enter' && q.answered)) { nextQuestion(); e.preventDefault(); }
  else if (k === 'h') { prevQuestion(); e.preventDefault(); }
}

let actx = null;
function playEffect(ok) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const notes = ok ? [880, 1318.5] : [330, 262];
    notes.forEach((fr, i) => {
      const o = actx.createOscillator(), g = actx.createGain();
      const t = actx.currentTime + i * 0.12;
      o.type = ok ? 'sine' : 'triangle'; o.frequency.value = fr;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.3);
    });
  } catch {}
}

init();

// 新しい版が出たとき、自動で読み込み直してよい画面か（update.js）。ホームだけ
window.canReload = () => $('#screen-home').classList.contains('active');
