/* Clutch Lingo — app */
(function () {
  'use strict';

  const { cats, items } = window.CL_DATA;
  const STR = window.CL_I18N;
  const R = window.CL_READING;

  const KEY = 'clutchlingo:v1';
  const DAY = 86400000;
  const INTERVALS = [0, 1, 2, 4, 8, 16]; // days per Leitner box
  const MASTERED = 4;
  const LANG_NAMES = {
    ja: { ja: '日本語', ko: '韓国語', en: '英語' },
    ko: { ja: '일본어', ko: '한국어', en: '영어' },
    en: { ja: 'Japanese', ko: 'Korean', en: 'English' }
  };
  const byId = Object.fromEntries(items.map((it) => [it.id, it]));
  const catById = Object.fromEntries(cats.map((c) => [c.id, c]));

  /* ---------- state ---------- */
  function defaults() {
    const nl = (navigator.language || '').toLowerCase();
    const ui = nl.startsWith('ko') ? 'ko' : nl.startsWith('ja') ? 'ja' : 'en';
    return {
      settings: { ui, native: ui, target: ui === 'ko' ? 'ja' : 'ko', rate: 0.9, roma: false, reverse: false },
      progress: { ja: {}, ko: {} },
      favs: [],
      days: [],
      // 一気見（大量流し見）: 1週間同じセットを毎日流す
      // tests: 週末テストの結果 / weak: 苦手リスト（id → { miss: 間違えた回数, hits: 正解した日（dayNum）} 別々の日に2回正解で外れる）
      flow: { size: 100, sec: 3, ear: true, testSec: 5, week: { ja: null, ko: null }, stat: { ja: {}, ko: {} }, tests: { ja: [], ko: [] }, weak: { ja: {}, ko: {} } },
      meta: { savedAt: 0, owner: null }
    };
  }
  // 保存された記録（端末でもサーバーでも同じ形）を、足りない項目を補った状態にする
  function normalize(o) {
    const d = defaults();
    if (!o) return d;
    return {
      settings: Object.assign(d.settings, o.settings),
      progress: Object.assign(d.progress, o.progress),
      favs: Array.isArray(o.favs) ? o.favs : [],
      days: Array.isArray(o.days) ? o.days : [],
      flow: o.flow ? Object.assign(d.flow, o.flow, {
        week: Object.assign(d.flow.week, o.flow.week),
        stat: Object.assign(d.flow.stat, o.flow.stat),
        tests: Object.assign(d.flow.tests, o.flow.tests),
        weak: Object.assign(d.flow.weak, o.flow.weak)
      }) : d.flow,
      // savedAt: 最後に保存した時刻（同期でどちらが新しいかの判定に使う） / owner: この記録の持ち主（ログイン中の人の id）
      meta: Object.assign(d.meta, o.meta)
    };
  }
  function load() {
    try { return normalize(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { return defaults(); }
  }
  const S = load();
  function replaceState(o) {
    const n = normalize(o);
    Object.keys(S).forEach((k) => delete S[k]);
    Object.assign(S, n);
  }
  function save() {
    S.meta.savedAt = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
    schedulePush();
  }

  const ui = { tab: 'flow', flowFold: false, listCat: 'all', query: '', cardCats: new Set(), quizCats: new Set(), quizMode: 'meaning' };

  /* ---------- helpers ---------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function t(key, vars) {
    let s = (STR[S.settings.ui] || STR.en)[key];
    if (s == null) s = STR.en[key] != null ? STR.en[key] : key;
    if (vars) Object.keys(vars).forEach((k) => { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }
  const langName = (l) => LANG_NAMES[S.settings.ui][l];
  const catName = (c) => (catById[c] ? catById[c][S.settings.ui] : c);
  const shuffle = (a) => {
    const arr = a.slice();
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  };
  const textIn = (it, lang) => (lang === 'en' ? it.en : lang === 'ja' ? it.ja : it.ko);
  const htmlLang = (l) => (l === 'ja' ? 'ja' : l === 'ko' ? 'ko' : 'en');
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };

  // Pronunciation aids for the target language, tailored to the learner's language
  function readings(it) {
    const { target, native, roma } = S.settings;
    const out = [];
    if (target === 'ko') {
      const say = it.koSay || it.ko;
      if (it.koSay) out.push(it.koSay);
      if (native === 'ja') out.push(it.koKana);
      if (native !== 'ja' || roma) out.push(R.hangulToRoma(say));
    } else {
      if (it.jaRead !== it.ja) out.push(it.jaRead);
      const pron = it.jaPron || it.jaRead;
      if (native === 'ko') out.push(R.kanaToHangul(pron));
      if (native !== 'ko' || roma) out.push(R.kanaToRoma(pron));
    }
    return out.filter((v, i, a) => v && a.indexOf(v) === i);
  }

  function prog(id) { return S.progress[S.settings.target][id]; }
  function markStudied() {
    const d = today();
    if (!S.days.includes(d)) { S.days.push(d); if (S.days.length > 400) S.days.shift(); }
  }
  function grade(it, ok) {
    const store = S.progress[S.settings.target];
    const p = store[it.id] || { b: 0, d: 0 };
    p.b = ok ? Math.min(p.b + 1, INTERVALS.length - 1) : 0;
    p.d = Date.now() + INTERVALS[p.b] * DAY - 3600000; // 1h slack so "tomorrow" is due in the morning
    store[it.id] = p;
    markStudied();
    save();
  }
  function streak(days) {
    const set = new Set(days || S.days);
    const d = new Date();
    const key = (x) => x.getFullYear() + '-' + (x.getMonth() + 1) + '-' + x.getDate();
    if (!set.has(key(d))) d.setDate(d.getDate() - 1);
    let n = 0;
    while (set.has(key(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  let toastTimer;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  /* ---------- speech ---------- */
  const hasTts = 'speechSynthesis' in window;
  let voices = [];
  function refreshVoices() { voices = hasTts ? speechSynthesis.getVoices() : []; }
  if (hasTts) { refreshVoices(); speechSynthesis.addEventListener('voiceschanged', () => { refreshVoices(); if (dlg.open) renderSettings(); }); }
  function pickVoice(lang) {
    const code = lang === 'ko' ? 'ko' : 'ja';
    const list = voices.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(code));
    return list.find((v) => /natural|online|google/i.test(v.name)) || list[0] || null;
  }
  let warnedVoice = false;

  // 日本語は VOICEVOX で作った音声ファイル（audio/ja/<id>.mp3）を優先する。無い語と韓国語は端末の読み上げ
  const audioJa = window.CL_AUDIO_JA || {};
  const player = typeof Audio === 'function' ? new Audio() : null;
  let playerDone = null;
  let playToken = 0;
  if (player) {
    player.preload = 'auto';
    player.addEventListener('ended', () => { const f = playerDone; playerDone = null; if (f) f(); });
  }
  function hush() {
    playerDone = null;
    playToken++;
    if (player) player.pause();
    if (hasTts) speechSynthesis.cancel();
  }
  function playFile(id, fallbackText, onend) {
    hush();
    playerDone = onend || null;
    const token = ++playToken;
    // ファイルが読めない（オフラインで未キャッシュなど）ときは端末の読み上げに切り替える
    const fallback = () => { if (token !== playToken) return; playToken++; speak(fallbackText, 'ja', onend); };
    player.onerror = fallback;
    player.src = `audio/ja/${id}.mp3?v=${audioJa[id]}`;
    // 読み上げの速さの既定（0.9）を音声ファイルの等倍にあてる
    player.playbackRate = Math.min(1.5, Math.max(0.5, S.settings.rate / 0.9));
    const p = player.play();
    if (p && p.catch) p.catch(fallback);
  }
  function speak(text, lang, onend) {
    hush();
    if (!hasTts) { toast(t('noTts')); if (onend) onend(); return; }
    const u = new SpeechSynthesisUtterance(text);
    if (onend) { u.onend = onend; u.onerror = onend; }
    u.lang = lang === 'ko' ? 'ko-KR' : 'ja-JP';
    const v = pickVoice(lang);
    if (v) u.voice = v;
    else if (!warnedVoice && voices.length) { warnedVoice = true; toast(t('voiceMissing', { lang: langName(lang) })); }
    u.rate = S.settings.rate;
    speechSynthesis.speak(u);
  }
  function speakItem(it, onend) {
    const lang = S.settings.target;
    if (lang === 'ja' && player && audioJa[it.id]) return playFile(it.id, it.jaSay || it.ja, onend);
    speak(lang === 'ko' ? (it.koSay || it.ko) : (it.jaSay || it.ja), lang, onend);
  }

  /* ---------- shared bits ---------- */
  function catChips(selected, { multi, withFav } = {}) {
    const chip = (id, label, count) => {
      const on = multi ? selected.has(id) || (id === 'all' && selected.size === 0) : selected === id;
      return `<button class="chip${on ? ' on' : ''}" data-cat="${id}" aria-pressed="${on}">${label}${count != null ? ` <span class="chip-n">${count}</span>` : ''}</button>`;
    };
    let html = chip('all', t('all'));
    if (withFav) html += chip('fav', '★ ' + esc(t('favs')), S.favs.length);
    if (insCount) html += chip('ins', '🎙 ' + esc(t('insComms')), withFav ? insCount : null);
    cats.forEach((c) => { html += chip(c.id, c.icon + ' ' + esc(c[S.settings.ui])); });
    return `<div class="chips" role="group">${html}</div>`;
  }
  // freq: INSのスクリムの文字起こしで、その語が出た発話の数（data.js で付ける）
  const insCount = items.filter((it) => it.freq).length;
  const inCat = (it, c) => (c === 'ins' ? !!it.freq : it.cat === c);
  function poolFor(set) {
    return set.size === 0 ? items : items.filter((it) => [...set].some((c) => inCat(it, c)));
  }
  function toggleMulti(set, id) {
    if (id === 'all') set.clear();
    else if (set.has(id)) set.delete(id);
    else set.add(id);
  }
  const speakerIcon = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>';

  // 語に付いたコール例（data-ins.js で ex に例文の id が入る）
  function exHtml(it, max) {
    if (!it.ex || !it.ex.length) return '';
    const { target, native } = S.settings;
    const rows = it.ex.slice(0, max || 3).map((id) => byId[id]).filter(Boolean).map((x) => `
      <li><button class="icon-btn speak sm" data-act="speakex" data-ex="${x.id}" aria-label="${esc(t('speak'))}">${speakerIcon}</button>
        <span><span class="ex-t" lang="${htmlLang(target)}">${esc(textIn(x, target))}</span><span class="ex-n" lang="${htmlLang(native)}">${esc(textIn(x, native))}</span></span></li>`).join('');
    return `<ul class="ex-list" aria-label="${esc(t('examples'))}">${rows}</ul>`;
  }

  function levelDot(it) {
    const p = prog(it.id);
    const lvl = !p ? 'new' : p.b >= MASTERED ? 'done' : 'learn';
    const label = lvl === 'new' ? t('unseen') : lvl === 'done' ? t('mastered') : t('learning');
    return `<span class="dot dot-${lvl}" title="${esc(label)}" aria-label="${esc(label)}"></span>`;
  }

  /* ---------- view: list ---------- */
  function renderList() {
    $('#view').innerHTML = `
      <div class="search"><input id="q" type="search" placeholder="${esc(t('search'))}" value="${esc(ui.query)}" autocomplete="off" enterkeyhint="search"></div>
      <div id="list-chips"></div>
      <p class="count" id="list-count"></p>
      <div class="phrases" id="list-body"></div>`;
    // Only the results are re-rendered while typing, so IME composition (日本語/한국어) is never interrupted
    $('#q').addEventListener('input', (e) => { ui.query = e.target.value; renderListBody(); });
    renderListBody();
  }

  function renderListBody() {
    const { target, native } = S.settings;
    const q = ui.query.trim().toLowerCase();
    let list = ui.listCat === 'all' ? items : ui.listCat === 'fav' ? items.filter((it) => S.favs.includes(it.id)) : items.filter((it) => inCat(it, ui.listCat));
    // 単語を出現回数順に並べ、コール例はその後ろにまとめる（コール例の freq は元の語から借りた値なので）
    if (ui.listCat === 'ins') list = list.slice().sort((a, b) => (a.cat === 'example') - (b.cat === 'example') || b.freq - a.freq);
    if (q) {
      list = list.filter((it) => [it.en, it.ja, it.jaRead, it.ko, it.koKana, it.koSay].some((f) => f && f.toLowerCase().includes(q)));
    }
    const rows = list.map((it) => {
      const fav = S.favs.includes(it.id);
      const note = it.note ? it.note[S.settings.ui] || it.note.en : '';
      return `<article class="phrase" data-id="${it.id}">
        <div class="ph-body">
          <div class="ph-target" lang="${htmlLang(target)}">${levelDot(it)}${esc(textIn(it, target))}${it.freq && it.cat !== 'example' ? `<span class="freq" title="${esc(t('insComms'))}">×${it.freq}</span>` : ''}</div>
          <div class="ph-read">${readings(it).map((r) => `<span>${esc(r)}</span>`).join('')}</div>
          <div class="ph-native" lang="${htmlLang(native)}">${esc(textIn(it, native))}</div>
          ${note ? `<p class="ph-note">💡 ${esc(note)}</p>` : ''}
          ${exHtml(it)}
        </div>
        <div class="ph-actions">
          <button class="icon-btn speak" data-act="speak" aria-label="${esc(t('speak'))}">${speakerIcon}</button>
          <button class="icon-btn fav${fav ? ' on' : ''}" data-act="fav" aria-pressed="${fav}" aria-label="${esc(t('fav'))}">${fav ? '★' : '☆'}</button>
        </div>
      </article>`;
    }).join('');
    const empty = ui.listCat === 'fav' && !q ? t('emptyFav') : t('noResults');
    $('#list-chips').innerHTML = catChips(ui.listCat, { withFav: true });
    $('#list-count').textContent = list.length;
    $('#list-body').innerHTML = rows || `<p class="empty">${esc(empty)}</p>`;
  }

  function onListClick(e) {
    const chip = e.target.closest('.chip');
    if (chip) { ui.listCat = chip.dataset.cat; renderListBody(); return; }
    const btn = e.target.closest('[data-act]');
    if (btn && btn.dataset.act === 'speakex') return speakItem(byId[btn.dataset.ex]);
    const card = e.target.closest('.phrase');
    if (!card) return;
    const it = byId[card.dataset.id];
    if (btn && btn.dataset.act === 'fav') {
      const i = S.favs.indexOf(it.id);
      if (i >= 0) S.favs.splice(i, 1); else S.favs.push(it.id);
      save();
      renderListBody();
      return;
    }
    speakItem(it);
  }

  /* ---------- view: flashcards ---------- */
  let session = null;

  function renderCardsSetup() {
    const pool = poolFor(ui.cardCats);
    const now = Date.now();
    const due = pool.filter((it) => prog(it.id) && prog(it.id).d <= now).length;
    const fresh = pool.filter((it) => !prog(it.id)).length;
    $('#view').innerHTML = `
      <section class="panel">
        <h2>${esc(t('tabCards'))}</h2>
        <p class="muted">${esc(t('cardsIntro'))}</p>
        ${catChips(ui.cardCats, { multi: true })}
        <div class="stat-row">
          <div class="stat"><b>${due}</b><span>${esc(t('due'))}</span></div>
          <div class="stat"><b>${fresh}</b><span>${esc(t('newCards'))}</span></div>
        </div>
        <label class="switch"><input type="checkbox" id="rev" ${S.settings.reverse ? 'checked' : ''}><span>${esc(t('reverse'))}</span></label>
        <button class="btn primary big" data-act="start">${esc(t('start'))}</button>
      </section>`;
  }

  function startSession(practice) {
    const pool = poolFor(ui.cardCats);
    const now = Date.now();
    let queue;
    if (practice) {
      queue = shuffle(pool).slice(0, 20);
    } else {
      const due = shuffle(pool.filter((it) => prog(it.id) && prog(it.id).d <= now));
      const fresh = shuffle(pool.filter((it) => !prog(it.id))).slice(0, 10);
      queue = due.concat(fresh).slice(0, 20);
    }
    if (!queue.length) {
      $('#view').innerHTML = `<section class="panel center">
        <div class="big-emoji">✅</div>
        <p>${esc(t('nothingDue'))}</p>
        <button class="btn primary" data-act="practice">${esc(t('practiceAll'))}</button>
        <button class="btn ghost" data-act="setup">${esc(t('backToSetup'))}</button>
      </section>`;
      return;
    }
    session = { queue, done: 0, total: queue.length, flipped: false, seen: new Set() };
    renderCard();
  }

  function renderCard() {
    const it = session.queue[0];
    if (!it) {
      $('#view').innerHTML = `<section class="panel center">
        <div class="big-emoji">🏆</div>
        <h2>${esc(t('sessionDone'))}</h2>
        <p>${esc(t('sessionDoneSub', { n: session.seen.size }))}</p>
        <button class="btn primary" data-act="setup">${esc(t('backToSetup'))}</button>
      </section>`;
      session = null;
      return;
    }
    const { target, native, reverse } = S.settings;
    const front = reverse
      ? `<div class="fc-big" lang="${htmlLang(target)}">${esc(textIn(it, target))}</div><div class="ph-read">${readings(it).map((r) => `<span>${esc(r)}</span>`).join('')}</div>`
      : `<div class="fc-big" lang="${htmlLang(native)}">${esc(textIn(it, native))}</div>`;
    const back = reverse
      ? `<div class="fc-ans" lang="${htmlLang(native)}">${esc(textIn(it, native))}</div>`
      : `<div class="fc-ans" lang="${htmlLang(target)}">${esc(textIn(it, target))}</div><div class="ph-read">${readings(it).map((r) => `<span>${esc(r)}</span>`).join('')}</div>`;
    const note = it.note ? it.note[S.settings.ui] || it.note.en : '';
    const pct = Math.round((session.done / session.total) * 100);

    $('#view').innerHTML = `
      <div class="progress"><div style="width:${pct}%"></div></div>
      <div class="fc-top"><span class="tag">${catById[it.cat].icon} ${esc(catName(it.cat))}</span><span class="muted">${session.done} / ${session.total}</span></div>
      <button class="flashcard${session.flipped ? ' flipped' : ''}" data-act="flip" aria-live="polite">
        ${front}
        ${session.flipped ? `<hr>${back}${note ? `<p class="ph-note">💡 ${esc(note)}</p>` : ''}` : `<span class="hint">${esc(t('tapToFlip'))}</span>`}
      </button>
      <div class="fc-actions">
        <button class="icon-btn speak lg" data-act="say" aria-label="${esc(t('speak'))}">${speakerIcon}</button>
        ${session.flipped ? `
          <button class="btn again" data-act="again">${esc(t('again'))}</button>
          <button class="btn good" data-act="good">${esc(t('gotIt'))}</button>` : ''}
      </div>`;
    if (reverse && !session.flipped) speakItem(it);
  }

  function onCardsClick(e) {
    const chip = e.target.closest('.chip');
    if (chip && !session) { toggleMulti(ui.cardCats, chip.dataset.cat); renderCardsSetup(); return; }
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    if (act === 'start') return startSession(false);
    if (act === 'practice') return startSession(true);
    if (act === 'setup') { session = null; return renderCardsSetup(); }
    if (!session) return;
    const it = session.queue[0];
    if (act === 'say') return speakItem(it);
    if (act === 'flip' && !session.flipped) {
      session.flipped = true;
      renderCard();
      if (!S.settings.reverse) speakItem(it);
      return;
    }
    if (act === 'again' || act === 'good') {
      const ok = act === 'good';
      grade(it, ok);
      session.seen.add(it.id);
      session.queue.shift();
      if (ok) session.done++;
      else session.queue.splice(Math.min(3, session.queue.length), 0, it);
      session.flipped = false;
      renderCard();
    }
  }

  /* ---------- view: quiz ---------- */
  let quiz = null;

  function renderQuizSetup() {
    const mode = (id, label) => `<button class="seg${ui.quizMode === id ? ' on' : ''}" data-mode="${id}" aria-pressed="${ui.quizMode === id}">${esc(label)}</button>`;
    $('#view').innerHTML = `
      <section class="panel">
        <h2>${esc(t('tabQuiz'))}</h2>
        <p class="muted">${esc(t('quizIntro'))}</p>
        <div class="segs">${mode('meaning', t('modeMeaning'))}${mode('phrase', t('modePhrase'))}${mode('listen', '🎧 ' + t('modeListen'))}</div>
        ${catChips(ui.quizCats, { multi: true })}
        <button class="btn primary big" data-act="qstart">${esc(t('start'))}</button>
      </section>`;
  }

  function startQuiz(fromList) {
    const pool = poolFor(ui.quizCats);
    const qs = shuffle(fromList || pool).slice(0, 10);
    quiz = { qs, i: 0, score: 0, answered: null, wrong: [], options: [] };
    nextQuestion();
  }

  function buildOptions(it) {
    const { target, native } = S.settings;
    const answerLang = ui.quizMode === 'meaning' ? target : native;
    const same = items.filter((x) => x.cat === it.cat && x.id !== it.id);
    const others = items.filter((x) => x.cat !== it.cat);
    const seen = new Set([textIn(it, answerLang)]);
    const opts = [it];
    for (const x of shuffle(same).concat(shuffle(others))) {
      const txt = textIn(x, answerLang);
      if (seen.has(txt)) continue;
      seen.add(txt);
      opts.push(x);
      if (opts.length === 4) break;
    }
    return shuffle(opts);
  }

  function nextQuestion() {
    const it = quiz.qs[quiz.i];
    quiz.options = buildOptions(it);
    quiz.answered = null;
    renderQuestion();
    if (ui.quizMode === 'listen') speakItem(it);
  }

  function renderQuestion() {
    const it = quiz.qs[quiz.i];
    const { target, native } = S.settings;
    const mode = ui.quizMode;
    const answered = quiz.answered !== null;
    const answerLang = mode === 'meaning' ? target : native;

    let prompt;
    if (mode === 'meaning') {
      prompt = `<p class="q-label">${esc(t('qMeaning', { lang: langName(target) }))}</p><div class="fc-big" lang="${htmlLang(native)}">${esc(textIn(it, native))}</div>`;
    } else if (mode === 'phrase') {
      prompt = `<p class="q-label">${esc(t('qPhrase'))}</p><div class="fc-big" lang="${htmlLang(target)}">${esc(textIn(it, target))}</div>
        <div class="ph-read">${readings(it).map((r) => `<span>${esc(r)}</span>`).join('')}</div>`;
    } else {
      prompt = `<p class="q-label">${esc(t('qListen'))}</p>
        <button class="icon-btn speak xl" data-act="say" aria-label="${esc(t('playAgain'))}">${speakerIcon}</button>
        ${answered ? `<div class="fc-big" lang="${htmlLang(target)}">${esc(textIn(it, target))}</div><div class="ph-read">${readings(it).map((r) => `<span>${esc(r)}</span>`).join('')}</div>` : ''}`;
    }

    const opts = quiz.options.map((o, idx) => {
      let cls = 'opt';
      if (answered) {
        if (o.id === it.id) cls += ' right';
        else if (idx === quiz.answered) cls += ' bad';
      }
      const sub = answered && answerLang === target ? `<small>${esc(readings(o)[0] || '')}</small>` : '';
      return `<button class="${cls}" data-opt="${idx}" ${answered ? 'disabled' : ''} lang="${htmlLang(answerLang)}">${esc(textIn(o, answerLang))}${sub}</button>`;
    }).join('');

    const last = quiz.i === quiz.qs.length - 1;
    const ok = answered && quiz.options[quiz.answered].id === it.id;
    const pct = Math.round((quiz.i / quiz.qs.length) * 100);
    $('#view').innerHTML = `
      <div class="progress"><div style="width:${pct}%"></div></div>
      <div class="fc-top"><span class="tag">${catById[it.cat].icon} ${esc(catName(it.cat))}</span><span class="muted">${quiz.i + 1} / ${quiz.qs.length}</span></div>
      <section class="panel center quiz-q">${prompt}</section>
      <div class="opts">${opts}</div>
      ${answered ? `<div class="feedback ${ok ? 'ok' : 'ng'}">
          <b>${esc(ok ? t('correct') : t('wrong'))}</b>
          ${mode !== 'listen' ? `<button class="icon-btn speak" data-act="say" aria-label="${esc(t('speak'))}">${speakerIcon}</button>` : ''}
          <button class="btn primary" data-act="qnext">${esc(last ? t('finish') : t('next'))}</button>
        </div>` : ''}`;
  }

  function renderQuizResult() {
    const { target, native } = S.settings;
    const total = quiz.qs.length;
    const wrongRows = quiz.wrong.map((it) => `<li><span lang="${htmlLang(target)}">${esc(textIn(it, target))}</span><span class="muted" lang="${htmlLang(native)}">${esc(textIn(it, native))}</span></li>`).join('');
    $('#view').innerHTML = `
      <section class="panel center">
        <div class="big-emoji">${quiz.score === total ? '🏆' : quiz.score >= total * 0.7 ? '🎯' : '💪'}</div>
        <h2>${esc(quiz.score === total ? t('perfect') : t('score', { n: quiz.score, total }))}</h2>
        ${quiz.score === total ? `<p>${esc(t('score', { n: quiz.score, total }))}</p>` : ''}
      </section>
      ${wrongRows ? `<section class="panel"><h3>${esc(t('mistakes'))}</h3><ul class="miss">${wrongRows}</ul></section>` : ''}
      <div class="row-btns">
        ${quiz.wrong.length ? `<button class="btn primary" data-act="qretrywrong">${esc(t('retry'))} (${quiz.wrong.length})</button>` : ''}
        <button class="btn ${quiz.wrong.length ? 'ghost' : 'primary'}" data-act="qsetup">${esc(t('backToSetup'))}</button>
      </div>`;
  }

  function onQuizClick(e) {
    const seg = e.target.closest('.seg');
    if (seg) { ui.quizMode = seg.dataset.mode; renderQuizSetup(); return; }
    const chip = e.target.closest('.chip');
    if (chip && !quiz) { toggleMulti(ui.quizCats, chip.dataset.cat); renderQuizSetup(); return; }
    const opt = e.target.closest('[data-opt]');
    if (opt && quiz && quiz.answered === null) {
      const it = quiz.qs[quiz.i];
      quiz.answered = Number(opt.dataset.opt);
      const ok = quiz.options[quiz.answered].id === it.id;
      if (ok) quiz.score++;
      else { quiz.wrong.push(it); if (prog(it.id)) grade(it, false); }
      markStudied();
      save();
      renderQuestion();
      if (ui.quizMode !== 'listen') speakItem(it);
      return;
    }
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    if (act === 'qstart') return startQuiz();
    if (act === 'qsetup') { quiz = null; return renderQuizSetup(); }
    if (act === 'qretrywrong') return startQuiz(quiz.wrong.slice());
    if (!quiz) return;
    if (act === 'say') return speakItem(quiz.qs[quiz.i]);
    if (act === 'qnext') {
      if (quiz.i < quiz.qs.length - 1) { quiz.i++; nextQuestion(); }
      else { quiz.finished = true; renderQuizResult(); }
    }
  }

  /* ---------- view: flow（一気見：大量の語を1週間毎日流す） ----------
   * 1週間は同じセット（既定100語）を毎日1周する。1語あたり「音声 → sec秒 → 意味 → 次へ」で自動送り。
   * 「？」を押した語だけ、その日の最後にもう1回流し、翌週のセットにも優先して残す。
   * セットの選び方: 先週「？」が付いた語 → まだ流していない語（freq＝スクリムでの出現回数の多い順）→ 流した回数の少ない語 */
  const FLOW_SIZES = [50, 100, 150];
  const FLOW_SECS = [2, 3, 5];
  const FLOW_EX_RATIO = 0.3; // 1週間のセットのうちコール例の割合
  const dayNum = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / DAY);
  let flow = null;
  let flowTimers = [];

  const F = () => S.flow;
  const flowStat = () => F().stat[S.settings.target];
  function flowWeek() {
    const tgt = S.settings.target;
    let w = F().week[tgt];
    // 7日たっても、週末テストを受けるか飛ばすまでは次の週に進まない（2週間たったら自動で進む）
    const age = w ? dayNum() - w.start : 0;
    if (!w || (age >= 7 && w.test) || age >= 14) { w = buildWeek(w); F().week[tgt] = w; save(); }
    const kept = w.ids.filter((id) => byId[id]);
    if (kept.length < w.ids.length && !Object.keys(w.done).length) {
      // データから消えた語があり、今週まだ1日も流していなければ、開始日はそのままでセットを作り直す
      w = Object.assign(buildWeek(null), { start: w.start });
      F().week[tgt] = w;
      save();
    } else w.ids = kept;
    return w;
  }
  function buildWeek(prev) {
    const st = flowStat();
    if (prev) prev.ids.forEach((id) => { const s = st[id] || (st[id] = { w: 0, u: 0, lu: 0 }); s.w++; s.lu = (prev.u || {})[id] || 0; });
    const order = new Map(items.map((it, i) => [it.id, i]));
    const freqSort = (a, b) => (b.freq || 0) - (a.freq || 0) || order.get(a.id) - order.get(b.id);
    const s = (it) => st[it.id] || { w: 0, u: 0, lu: 0 };
    // 苦手リスト（テストで間違えた語）→ 先週「？」を押した語 → まだ流していない語 → 流した回数の少ない語
    const weak = F().weak[S.settings.target] || {};
    const rank = (pool) => {
      const wk = pool.filter((it) => weak[it.id]).sort((a, b) => weak[b.id].miss - weak[a.id].miss || freqSort(a, b));
      const rest0 = pool.filter((it) => !weak[it.id]);
      const unsure = rest0.filter((it) => s(it).lu > 0).sort((a, b) => s(b).lu - s(a).lu || freqSort(a, b));
      const fresh = rest0.filter((it) => !s(it).w && !s(it).lu).sort(freqSort);
      const rest = rest0.filter((it) => s(it).w && !s(it).lu).sort((a, b) => s(a).w - s(b).w || freqSort(a, b));
      return wk.concat(unsure, fresh, rest);
    };
    // 単語とコール例を FLOW_EX_RATIO の割合で混ぜる。片方が足りなければもう片方で埋める
    const size = F().size;
    const words = rank(items.filter((it) => it.cat !== 'example'));
    const exs = rank(items.filter((it) => it.cat === 'example'));
    const nEx = Math.min(exs.length, Math.round(size * FLOW_EX_RATIO));
    const nWord = Math.min(words.length, size - nEx);
    const picked = words.slice(0, nWord).concat(exs.slice(0, size - nWord));
    return { start: dayNum(), ids: picked.map((it) => it.id), done: {}, u: {} };
  }
  function clearFlowTimers() { flowTimers.forEach(clearTimeout); flowTimers = []; }
  function stopFlow() { clearFlowTimers(); hush(); }

  const ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect fill="currentColor" x="6" y="5" width="4" height="14" rx="1.2"/><rect fill="currentColor" x="14" y="5" width="4" height="14" rx="1.2"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 6.2v11.6a.9.9 0 0 0 1.38.76L15 13v4.5a1 1 0 0 0 2 0v-11a1 1 0 0 0-2 0V11L6.38 5.44A.9.9 0 0 0 5 6.2z"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    wave: '<svg viewBox="0 0 48 32" width="48" height="32" aria-hidden="true"><g fill="currentColor"><rect x="2" y="12" width="5" height="8" rx="2.5"/><rect x="11" y="6" width="5" height="20" rx="2.5"/><rect x="20" y="0" width="5" height="32" rx="2.5" fill="var(--hot)"/><rect x="29" y="6" width="5" height="20" rx="2.5"/><rect x="38" y="12" width="5" height="8" rx="2.5"/></g></svg>',
  };

  function weekDots(w) {
    const di = dayNum() - w.start;
    return `<div class="week">${[0, 1, 2, 3, 4, 5, 6].map((i) => {
      const cls = w.done[i] ? 'done' : i === di ? 'today' : i < di ? 'miss' : '';
      return `<div class="wd ${cls}" title="Day ${i + 1}"><i></i>${i + 1}</div>`;
    }).join('')}</div>`;
  }

  function renderFlowSetup() {
    const w = flowWeek();
    const f = F();
    const di = dayNum() - w.start;
    const seg = (key, v, label) => `<button class="seg${f[key] === v ? ' on' : ''}" data-fset="${key}" data-v="${v}" aria-pressed="${f[key] === v}">${esc(label)}</button>`;
    const minutes = Math.max(1, Math.round((w.ids.length * (f.sec + 1.8)) / 60));
    const exN = w.ids.filter((id) => byId[id].cat === 'example').length;
    const testOpen = di >= 6 && !w.test;
    const overdue = di >= 7 && !w.test;
    const tests = F().tests[S.settings.target];
    const lastTest = tests[tests.length - 1];
    const weakIds = Object.keys(weakStore()).filter((id) => byId[id]);
    const testCard = testOpen ? `
      <section class="panel test-card">
        <span class="eyebrow">${esc(t('testEyebrow'))}</span>
        <h3>${esc(t('testTitle'))}</h3>
        <p class="muted small">${esc(overdue ? t('testOverdue') : t('testDesc', { n: w.ids.length, sec: F().testSec }))}</p>
        <button class="btn primary big" data-act="tstart">${ICON.play}${esc(t('testStart'))}</button>
        ${overdue ? `<button class="btn ghost small test-skip" data-act="tskip">${esc(t('testSkip'))}</button>` : ''}
      </section>` : '';
    const weakCard = weakIds.length || lastTest ? `
      <section class="panel weak-card">
        <div class="weak-top"><div><span class="eyebrow">${esc(t('weakEyebrow'))}</span><h3>${esc(t('weakTitle'))} <small>${weakIds.length}</small></h3></div>
          ${lastTest ? `<span class="tag">${esc(t('testLast', { ok: lastTest.ok, n: lastTest.n }))}</span>` : ''}</div>
        ${weakIds.length ? `<p class="muted small">${esc(t('weakDesc'))}</p>
          <ul class="team-unsure">${weakIds.slice(0, 8).map((id) => `<li lang="${htmlLang(S.settings.target)}">${esc(textIn(byId[id], S.settings.target))}</li>`).join('')}${weakIds.length > 8 ? `<li>+${weakIds.length - 8}</li>` : ''}</ul>
          <button class="btn big" data-act="tweak">${esc(t('weakStart'))}</button>` : `<p class="muted small">${esc(t('weakNone'))}</p>`}
      </section>` : '';
    $('#view').innerHTML = `
      ${overdue ? testCard : ''}
      <section class="hero${overdue ? ' is-locked' : ''}">
        <div class="hero-top">
          <div><span class="eyebrow">${esc(t('flowEyebrow'))}</span><h2>DAY ${Math.min(di + 1, 7)} <small>/ 7</small></h2></div>
          <span class="hero-wave">${ICON.wave}</span>
        </div>
        ${weekDots(w)}
        <div class="hero-stats">
          <div><b>${w.ids.length - exN}</b><span>${esc(t('statWords'))}</span></div>
          <div><b>${exN}</b><span>${esc(t('examples'))}</span></div>
          <div><b>${minutes}</b><span>${esc(t('statMin'))}</span></div>
        </div>
        ${overdue ? '' : `<button class="btn primary big" data-act="fstart">${ICON.play}${esc(w.done[di] ? t('flowAgain') : t('flowStart', { m: minutes }))}</button>`}
        <p class="hero-intro">${esc(t('flowIntro'))}</p>
      </section>
      ${overdue ? '' : testCard}
      ${weakCard}
      <details class="fold">
        <summary>${esc(t('flowSettings'))}</summary>
        <div class="fold-body">
          <span class="eyebrow">${esc(t('flowSize'))}</span>
          <div class="segs">${FLOW_SIZES.map((n) => seg('size', n, t('flowWords', { n }))).join('')}</div>
          <span class="eyebrow">${esc(t('flowSec'))}</span>
          <div class="segs">${FLOW_SECS.map((n) => seg('sec', n, t('flowSecN', { n }))).join('')}</div>
          <label class="switch"><input type="checkbox" id="flow-ear" ${f.ear ? 'checked' : ''}><span>${esc(t('flowEar'))}</span></label>
          <span class="eyebrow">${esc(t('testSecLabel'))}</span>
          <div class="segs">${TEST_SECS.map((n) => seg('testSec', n, t('flowSecN', { n }))).join('')}</div>
          <p class="muted small">${esc(t('flowSizeNote'))}</p>
        </div>
      </details>`;
    if (ui.flowFold) $('.fold').open = true;
    $('.fold').addEventListener('toggle', (e) => { ui.flowFold = e.target.open; });
  }

  function startFlow() {
    const w = flowWeek();
    flow = { w, queue: shuffle(w.ids.map((id) => byId[id])), i: 0, phase: 0, paused: false, repeated: new Set(), marked: new Set() };
    stepFlow();
  }

  function stepFlow() {
    clearFlowTimers();
    if (flow.i >= flow.queue.length) return finishFlow();
    flow.phase = 0;
    renderFlowCard();
    const it = flow.queue[flow.i];
    // 前の語の音声を cancel すると、その語の onend が遅れて届く。語ごとの番号で古い通知を無視する
    const token = flow.step = (flow.step || 0) + 1;
    let spoken = false, waited = false;
    const tryReveal = () => { if (spoken && waited && flow && flow.step === token && !flow.paused && flow.phase === 0) revealFlow(); };
    flowTimers.push(setTimeout(() => { waited = true; tryReveal(); }, F().sec * 1000));
    flowTimers.push(setTimeout(() => { spoken = true; tryReveal(); }, 6000)); // 音声の終了通知が来ない端末向け
    speakItem(it, () => { spoken = true; tryReveal(); });
  }

  function revealFlow() {
    clearFlowTimers();
    flow.step = (flow.step || 0) + 1;
    flow.phase = 1;
    renderFlowCard();
    flowTimers.push(setTimeout(() => { if (flow && !flow.paused) { flow.i++; stepFlow(); } }, 1800));
  }

  function renderFlowCard() {
    const it = flow.queue[flow.i];
    const { target, native } = S.settings;
    const showWord = flow.phase === 1 || !F().ear;
    const note = it.note ? it.note[S.settings.ui] || it.note.en : '';
    const pct = Math.round((flow.i / flow.queue.length) * 100);
    const isMarked = flow.marked.has(it.id + ':' + flow.i);
    const read = `<div class="ph-read">${readings(it).map((r) => `<span>${esc(r)}</span>`).join('')}</div>`;
    const cd = flow.paused ? '' : flow.phase === 0
      ? `<div class="cd"><i style="animation-duration:${F().sec}s"></i></div>`
      : '<div class="cd next"><i style="animation-duration:1.8s"></i></div>';
    $('#view').innerHTML = `
      <div class="progress"><div style="width:${pct}%"></div></div>
      <div class="player-top"><span class="tag">${catById[it.cat].icon} ${esc(catName(it.cat))}</span><span class="count-big"><b>${flow.i + 1}</b> / ${flow.queue.length}</span></div>
      <button class="stage${it.cat === 'example' ? ' is-ex' : ''}" data-act="fsay" aria-live="polite">
        ${showWord
          ? `<div class="stage-word" lang="${htmlLang(target)}">${esc(textIn(it, target))}</div>${read}`
          : `<div class="wave${flow.paused ? ' paused' : ''}"><i></i><i></i><i></i><i></i><i></i></div><span class="listen">${esc(t('flowListen'))}</span>`}
        ${flow.phase === 1 ? `<hr><div class="stage-mean" lang="${htmlLang(native)}">${esc(textIn(it, native))}</div>${note ? `<p class="ph-note">💡 ${esc(note)}</p>` : ''}` : ''}
        ${cd}
      </button>
      ${flow.phase === 1 ? exHtml(it, 1) : ''}
      <div class="controls">
        <button class="btn ctl" data-act="fpause" aria-label="${esc(flow.paused ? t('flowResume') : t('flowPause'))}">${flow.paused ? ICON.play : ICON.pause}</button>
        <button class="btn again${isMarked ? ' on' : ''}" data-act="funsure" aria-pressed="${isMarked}">？ ${esc(t('flowUnsure'))}</button>
        <button class="btn ctl" data-act="fnext" aria-label="${esc(t('next'))}">${ICON.next}</button>
      </div>`;
  }

  function finishFlow() {
    clearFlowTimers();
    const w = flow.w;
    w.done[dayNum() - w.start] = true;
    markStudied();
    save();
    const { target, native } = S.settings;
    const list = [...new Set([...flow.marked].map((k) => k.split(':')[0]))].map((id) => byId[id]);
    const rows = list.map((it) => `<li><span lang="${htmlLang(target)}">${esc(textIn(it, target))}</span><span class="muted" lang="${htmlLang(native)}">${esc(textIn(it, native))}</span></li>`).join('');
    $('#view').innerHTML = `
      <section class="panel done-hero">
        <div class="done-mark">${ICON.check}</div>
        <h2>${esc(t('flowDone'))}</h2>
        <p>${esc(t('flowDoneSub', { n: w.ids.length, u: list.length }))}</p>
        ${weekDots(w)}
      </section>
      ${rows ? `<section class="panel"><h3>${esc(t('flowUnsureList'))}</h3><ul class="miss">${rows}</ul></section>` : ''}
      <button class="btn primary big" data-act="fsetup">${esc(t('backToSetup'))}</button>`;
    flow = null;
  }

  function onFlowClick(e) {
    const opt = e.target.closest('[data-topt]');
    if (opt && ftest) return answerTest(Number(opt.dataset.topt), false);
    const btn = e.target.closest('[data-act], [data-fset]');
    if (!btn) return;
    if (btn.dataset.fset) {
      const f = F();
      f[btn.dataset.fset] = Number(btn.dataset.v);
      // 週の途中でセットを作り直すと「1週間同じ語」が崩れるので、まだ1日も流していない週だけ作り直す
      const w = f.week[S.settings.target];
      if (btn.dataset.fset === 'size' && w && !Object.keys(w.done).length) f.week[S.settings.target] = buildWeek(null);
      save();
      return renderFlowSetup();
    }
    const act = btn.dataset.act;
    if (ftest) return onTestClick(act, btn);
    if (act === 'tstart') return startTest('week', flowWeek().ids.map((id) => byId[id]));
    if (act === 'tweak') return startTest('weak', Object.keys(weakStore()).map((id) => byId[id]).filter(Boolean));
    if (act === 'tskip') { flowWeek().test = 'skip'; save(); return renderFlowSetup(); }
    if (act === 'fstart') return startFlow();
    if (act === 'fsetup') { stopFlow(); flow = null; return renderFlowSetup(); }
    if (!flow) return;
    const it = flow.queue[flow.i];
    if (act === 'fsay') return speakItem(it);
    if (act === 'speakex') {
      // 例文を聞くあいだは自動送りを止める
      flow.paused = true; clearFlowTimers(); renderFlowCard();
      return speakItem(byId[btn.dataset.ex]);
    }
    if (act === 'fpause') {
      flow.paused = !flow.paused;
      if (flow.paused) { stopFlow(); renderFlowCard(); } else if (flow.phase === 0) stepFlow(); else revealFlow();
      return;
    }
    if (act === 'funsure') {
      const key = it.id + ':' + flow.i;
      if (flow.marked.has(key)) return;
      flow.marked.add(key);
      flow.w.u[it.id] = (flow.w.u[it.id] || 0) + 1;
      const st = flowStat();
      (st[it.id] || (st[it.id] = { w: 0, u: 0, lu: 0 })).u++;
      if (!flow.repeated.has(it.id)) { flow.repeated.add(it.id); flow.queue.push(it); }
      save();
      if (flow.phase === 0) revealFlow(); else renderFlowCard();
      return;
    }
    if (act === 'fnext') {
      if (flow.phase === 0) { flow.paused = false; return revealFlow(); }
      flow.paused = false; flow.i++; stepFlow();
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && flow && !flow.paused) { flow.paused = true; stopFlow(); renderFlowCard(); }
    if (document.hidden) pauseTest();
  });

  /* ---------- 週末テスト・苦手復習 ----------
   * 音声だけを流し、意味を4択（＋「わからない」）で選ぶ。音声が終わってから testSec 秒で時間切れ。
   * 間違い・わからない・時間切れは苦手リストへ。苦手の語は別々の日に2回正解すると外れる。 */
  const TEST_SECS = [3, 5, 8];
  let ftest = null;
  let testTimers = [];
  const weakStore = () => F().weak[S.settings.target];
  function clearTestTimers() { testTimers.forEach(clearTimeout); testTimers = []; }
  function pauseTest() {
    if (!ftest || ftest.done) return;
    clearTestTimers(); hush();
    if (ftest.answered === null) { ftest.paused = true; ftest.timing = false; }
    if (ui.tab === 'flow') renderTest();
  }
  function startTest(kind, list) {
    stopFlow(); flow = null;
    if (!list.length) return;
    ftest = { kind, qs: shuffle(list), i: 0, answered: null, options: [], results: [], paused: false, token: 0 };
    nextTest();
    window.scrollTo(0, 0);
  }
  // 誤答の選択肢: 同じ分類から、意味の表記が重ならないものを3つ。足りなければ単語どうし・例文どうしから
  function testOptions(it) {
    const native = S.settings.native;
    const isEx = it.cat === 'example';
    const seen = new Set([textIn(it, native)]);
    const out = [];
    const take = (pool) => {
      for (const x of shuffle(pool)) {
        if (out.length >= 3) break;
        const l = textIn(x, native);
        if (x.id === it.id || !l || seen.has(l)) continue;
        seen.add(l); out.push(x);
      }
    };
    take(items.filter((x) => x.cat === it.cat));
    take(items.filter((x) => (x.cat === 'example') === isEx));
    return shuffle([it].concat(out));
  }
  function nextTest() {
    clearTestTimers();
    if (ftest.i >= ftest.qs.length) return finishTest();
    Object.assign(ftest, { options: testOptions(ftest.qs[ftest.i]), answered: null, paused: false, timing: false });
    renderTest();
    playTestAudio();
  }
  function playTestAudio() {
    const token = ++ftest.token;
    const it = ftest.qs[ftest.i];
    let started = false;
    const begin = () => {
      if (started || !ftest || ftest.token !== token || ftest.answered !== null || ftest.paused) return;
      started = true;
      ftest.timing = true;
      renderTest();
      testTimers.push(setTimeout(() => { if (ftest && ftest.token === token && ftest.answered === null) answerTest(-1, true); }, F().testSec * 1000));
    };
    ftest.begin = begin;
    testTimers.push(setTimeout(begin, 6000)); // 音声の終了通知が来ない端末向け
    speakItem(it, begin);
  }
  function recordWeak(id, ok) {
    const W = weakStore();
    const d = dayNum();
    if (!ok) {
      const w = W[id] || { miss: 0, hits: [] };
      w.miss++; w.hits = []; w.last = d;
      W[id] = w;
      return;
    }
    const w = W[id];
    if (!w) return;
    if (!w.hits.includes(d)) w.hits.push(d);
    if (w.hits.length >= 2) delete W[id];
  }
  function answerTest(idx, timeout) {
    if (!ftest || ftest.done || ftest.answered !== null || ftest.paused) return;
    clearTestTimers(); hush();
    const it = ftest.qs[ftest.i];
    const ok = idx >= 0 && ftest.options[idx].id === it.id;
    Object.assign(ftest, { answered: idx, timeout: !!timeout, timing: false });
    ftest.results.push({ id: it.id, ok });
    recordWeak(it.id, ok);
    markStudied();
    save();
    renderTest();
    if (!ok) speakItem(it); // 間違えたときは、答えを見ながらもう一度聞く
    testTimers.push(setTimeout(() => { if (ftest && ftest.answered !== null && !ftest.done) { ftest.i++; nextTest(); } }, ok ? 1100 : 3200));
  }
  function finishTest() {
    clearTestTimers(); hush();
    const res = ftest.results;
    const okN = res.filter((r) => r.ok).length;
    const wrong = [...new Set(res.filter((r) => !r.ok).map((r) => r.id))];
    if (ftest.kind === 'week') {
      const w = flowWeek();
      w.test = 'done';
      const list = F().tests[S.settings.target];
      list.push({ week: w.start, at: Date.now(), n: res.length, ok: okN, wrong });
      if (list.length > 30) list.shift();
    }
    save();
    ftest.done = { okN, n: res.length, wrong };
    renderTestResult();
  }
  function renderTest() {
    if (ftest.done) return renderTestResult();
    const it = ftest.qs[ftest.i];
    const { target, native } = S.settings;
    const a = ftest.answered;
    const pct = Math.round((ftest.i / ftest.qs.length) * 100);
    const title = { week: t('testTitle'), weak: t('weakTitle'), retry: t('testRetry') }[ftest.kind];
    let stage;
    if (ftest.paused) {
      stage = `<div class="wave paused"><i></i><i></i><i></i><i></i><i></i></div><span class="listen">${esc(t('testPaused'))}</span>`;
    } else if (a === null) {
      stage = `<div class="wave"><i></i><i></i><i></i><i></i><i></i></div><span class="listen">${esc(t('testListen'))}</span>`
        + (ftest.timing ? `<div class="cd hot"><i style="animation-duration:${F().testSec}s"></i></div>` : '');
    } else {
      const ok = a >= 0 && ftest.options[a].id === it.id;
      const verdict = ok ? t('testRight') : ftest.timeout ? t('testTimeout') : a < 0 ? t('testGaveUp') : t('testWrong');
      stage = `<span class="verdict ${ok ? 'ok' : 'ng'}">${esc(verdict)}</span>
        <div class="stage-word" lang="${htmlLang(target)}">${esc(textIn(it, target))}</div>
        <div class="ph-read">${readings(it).map((r) => `<span>${esc(r)}</span>`).join('')}</div>
        <hr><div class="stage-mean" lang="${htmlLang(native)}">${esc(textIn(it, native))}</div>`;
    }
    const opts = ftest.options.map((o, i) => {
      let cls = '';
      if (a !== null) cls = o.id === it.id ? ' right' : i === a ? ' bad' : '';
      return `<button class="opt${cls}" data-topt="${i}" lang="${htmlLang(native)}" ${a !== null || ftest.paused ? 'disabled' : ''}>${esc(textIn(o, native))}</button>`;
    }).join('');
    $('#view').innerHTML = `
      <div class="progress"><div style="width:${pct}%"></div></div>
      <div class="player-top"><span class="tag">${esc(title)}</span><span class="count-big"><b>${ftest.i + 1}</b> / ${ftest.qs.length}</span></div>
      <button class="stage test-stage${it.cat === 'example' ? ' is-ex' : ''}" data-act="tsay" aria-live="polite">${stage}</button>
      <div class="opts test-opts">${opts}
        <button class="opt unknown${a === -1 && !ftest.timeout ? ' bad' : ''}" data-topt="-1" ${a !== null || ftest.paused ? 'disabled' : ''}>？ ${esc(t('testUnknown'))}</button>
      </div>
      <div class="row-btns test-foot">
        <button class="btn ghost" data-act="tquit">${esc(t('testQuit'))}</button>
        ${ftest.paused ? `<button class="btn primary" data-act="tresume">${ICON.play}${esc(t('flowResume'))}</button>`
          : a !== null ? `<button class="btn primary" data-act="tnext">${esc(t('next'))} ${ICON.next}</button>` : ''}
      </div>`;
  }
  function renderTestResult() {
    const { okN, n, wrong } = ftest.done;
    const { target, native } = S.settings;
    const rows = wrong.map((id) => byId[id]).filter(Boolean).map((it) => `<li><span class="miss-row"><button class="icon-btn speak sm" data-act="tspeak" data-id="${it.id}" aria-label="${esc(t('speak'))}">${speakerIcon}</button>
      <span><span lang="${htmlLang(target)}">${esc(textIn(it, target))}</span><br><span class="muted" lang="${htmlLang(native)}">${esc(textIn(it, native))}</span></span></span></li>`).join('');
    $('#view').innerHTML = `
      <section class="panel done-hero">
        <div class="done-mark">${ICON.check}</div>
        <span class="eyebrow">${esc({ week: t('testTitle'), weak: t('weakTitle'), retry: t('testRetry') }[ftest.kind])}</span>
        <div class="score-big"><b>${okN}</b> / ${n}</div>
        <p>${esc(wrong.length ? t('testDoneSub', { w: wrong.length }) : t('testPerfect'))}</p>
      </section>
      ${rows ? `<section class="panel"><h3>${esc(t('testWrongList'))}</h3><ul class="miss">${rows}</ul></section>` : ''}
      <div class="row-btns">
        ${wrong.length ? `<button class="btn primary" data-act="tretry">${esc(t('testRetryWrong'))}</button>` : ''}
        <button class="btn ${wrong.length ? 'ghost' : 'primary'}" data-act="tback">${esc(t('backToSetup'))}</button>
      </div>`;
  }
  function onTestClick(act, btn) {
    if (act === 'tspeak') return speakItem(byId[btn.dataset.id]);
    if (act === 'tback') { clearTestTimers(); ftest = null; return renderFlowSetup(); }
    if (act === 'tretry') return startTest('retry', ftest.done.wrong.map((id) => byId[id]).filter(Boolean));
    if (ftest.done) return;
    if (act === 'tsay') {
      const it = ftest.qs[ftest.i];
      return ftest.answered === null && !ftest.paused ? speakItem(it, ftest.begin) : speakItem(it);
    }
    if (act === 'tresume') return nextTest();
    if (act === 'tnext') { clearTestTimers(); ftest.i++; return nextTest(); }
    if (act === 'tquit') {
      if (!confirm(t('testQuitConfirm'))) return;
      clearTestTimers(); hush(); ftest = null;
      return renderFlowSetup();
    }
  }

  /* ---------- view: stats ---------- */
  function renderStats() {
    const target = S.settings.target;
    const count = (list) => {
      let done = 0, learn = 0;
      list.forEach((it) => { const p = prog(it.id); if (p) { if (p.b >= MASTERED) done++; else learn++; } });
      return { done, learn, fresh: list.length - done - learn, total: list.length };
    };
    const all = count(items);
    const bar = (c) => `<div class="bar" role="img" aria-label="${c.done}/${c.total}">
      <span class="b-done" style="width:${(c.done / c.total) * 100}%"></span><span class="b-learn" style="width:${(c.learn / c.total) * 100}%"></span></div>`;
    const catRows = cats.map((cat) => {
      const c = count(items.filter((it) => it.cat === cat.id));
      return `<li><div class="cat-line"><span>${cat.icon} ${esc(cat[S.settings.ui])}</span><span class="muted">${c.done} / ${c.total}</span></div>${bar(c)}</li>`;
    }).join('');

    $('#view').innerHTML = `
      <section class="panel">
        <h2>${esc(t('statsFor', { lang: langName(target) }))}</h2>
        <div class="stat-row three">
          <div class="stat"><b class="c-done">${all.done}</b><span>${esc(t('mastered'))}</span></div>
          <div class="stat"><b class="c-learn">${all.learn}</b><span>${esc(t('learning'))}</span></div>
          <div class="stat"><b>${all.fresh}</b><span>${esc(t('unseen'))}</span></div>
        </div>
        ${bar(all)}
        <div class="streak">🔥 ${esc(t('streak'))} <b>${esc(t('days', { n: streak() }))}</b></div>
      </section>
      <section class="panel"><ul class="cat-stats">${catRows}</ul></section>
      <button class="btn danger" data-act="reset">${esc(t('resetProgress'))}</button>`;
  }

  function onStatsClick(e) {
    const btn = e.target.closest('[data-act="reset"]');
    if (!btn) return;
    if (confirm(t('resetConfirm', { lang: langName(S.settings.target) }))) {
      S.progress[S.settings.target] = {};
      save();
      renderStats();
    }
  }

  /* ---------- sync（ログインした人の記録をサーバーに保存） ----------
   * 記録は丸ごと1つの JSON で、新しい方（meta.savedAt）を正とする。
   * meta.owner はこの端末の記録の持ち主。別の人がログインしたら、端末の記録は使わずその人の記録を読む。
   * ログアウトしたら端末の記録は消す（サーバーには残る）。 */
  const SY = window.CL_SYNC;
  const sync = { ready: false, busy: false, ok: 0, err: false, timer: null };
  function busyNow() { return !!(flow || session || quiz || (ftest && !ftest.done)); }
  function schedulePush() {
    if (!SY || !SY.session || !sync.ready) return;
    clearTimeout(sync.timer);
    sync.timer = setTimeout(pushNow, 2500);
  }
  async function pushNow() {
    clearTimeout(sync.timer);
    if (!SY || !SY.session || !sync.ready) return;
    try {
      S.meta.owner = SY.session.uid;
      await SY.push(JSON.parse(JSON.stringify(S)));
      sync.ok = Date.now(); sync.err = false;
    } catch (e) {
      sync.err = true;
      if (e.loggedOut) onLoggedOut();
    }
    if (dlg.open) renderSettings();
  }
  // サーバーの記録と端末の記録を突き合わせる（ログイン直後、起動時、アプリに戻ってきたとき）
  async function reconcile(quiet) {
    if (!SY || !SY.session || sync.busy) return;
    sync.busy = true;
    const uid = SY.session.uid;
    try {
      const remote = await SY.pull();
      const mine = S.meta.owner === uid;
      const remoteNewer = remote && (!mine || ((remote.meta && remote.meta.savedAt) || 0) > S.meta.savedAt);
      if (remoteNewer) {
        if (busyNow() && quiet) return; // 学習の途中なら、ここでは入れ替えない（次の機会に）
        stopFlow(); clearTestTimers(); flow = null; session = null; quiz = null; ftest = null;
        replaceState(remote);
        S.meta.owner = uid;
        try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
        applyChrome(); render();
        if (mine) toast(t('syncLoaded'));
      } else {
        if (!remote && S.meta.owner && !mine) {
          // 別の人の記録が残っている端末に、記録の無い人がログインした: 端末の記録は引き継がない
          replaceState(null); applyChrome(); render();
        }
        S.meta.owner = uid;
        sync.ready = true;
        save();
        await pushNow();
      }
      sync.ready = true; sync.ok = Date.now(); sync.err = false;
    } catch (e) {
      sync.err = true;
      if (e.loggedOut) onLoggedOut();
    } finally {
      sync.busy = false;
      if (dlg.open) renderSettings();
    }
  }
  function onLoggedOut() {
    sync.ready = false;
    if (ui.tab === 'team') { ui.tab = 'flow'; applyChrome(); render(); }
  }
  async function doLogin(id, pw) {
    try {
      await SY.login(id, pw);
    } catch (e) {
      toast(t(e.status === 400 ? 'loginFail' : 'netFail'));
      return;
    }
    await reconcile(false);
    toast(t('loginOk', { id: SY.session ? SY.session.name : id }));
  }
  async function doLogout() {
    if (!confirm(t('logoutConfirm'))) return;
    await pushNow();
    await SY.logout();
    sync.ready = false;
    stopFlow(); clearTestTimers(); flow = null; session = null; quiz = null; ftest = null;
    replaceState(null);
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
    if (ui.tab === 'team') ui.tab = 'flow';
    applyChrome(); render(); renderSettings();
  }
  document.addEventListener('visibilitychange', () => {
    if (!SY || !SY.session) return;
    if (document.hidden) pushNow(); else reconcile(true);
  });

  /* ---------- view: team（スタッフ用: メンバーの進み具合） ---------- */
  let team = null; // null: まだ読んでいない / { rows, at } / { err }
  async function loadTeam() {
    team = { loading: true };
    renderTeam();
    try { team = { rows: await SY.listAll(), at: Date.now() }; } catch (e) { team = { err: true }; if (e.loggedOut) onLoggedOut(); }
    if (ui.tab === 'team') renderTeam();
  }
  function renderTeam() {
    const fmt = (ms) => new Date(ms).toLocaleString(S.settings.ui === 'ko' ? 'ko-KR' : S.settings.ui === 'en' ? 'en-US' : 'ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const head = `<div class="team-head"><div><span class="eyebrow">${esc(t('teamEyebrow'))}</span><h2>${esc(t('teamTitle'))}</h2></div>
      <button class="btn small" data-act="trefresh">${esc(t('teamRefresh'))}</button></div>`;
    if (!team || team.loading) { $('#view').innerHTML = head + `<p class="empty">${esc(t('teamLoading'))}</p>`; return; }
    if (team.err) { $('#view').innerHTML = head + `<p class="empty">${esc(t('netFail'))}</p>`; return; }
    const cards = team.rows.map((row) => {
      const d = normalize(row.data);
      const tgt = d.settings.target;
      const w = d.flow.week[tgt];
      const store = d.progress[tgt] || {};
      let done = 0, learn = 0;
      Object.values(store).forEach((p) => { if (p.b >= MASTERED) done++; else learn++; });
      const last = d.days.length ? d.days[d.days.length - 1] : '';
      let weekHtml = `<p class="muted small">${esc(t('teamNoWeek'))}</p>`;
      let unsureHtml = '';
      // 週末テストの点数（新しい順に4回分）と苦手リスト（間違えた回数の多い順）
      const tests = (d.flow.tests[tgt] || []).slice(-4).reverse();
      const testHtml = tests.length ? `<div class="team-tests"><span class="eyebrow">${esc(t('teamTests'))}</span>
        <div class="team-scores">${tests.map((x, i) => `<span class="${i ? 'old' : 'now'}"><b>${x.ok}</b>/${x.n}</span>`).join('')}</div></div>` : '';
      const weak = Object.entries(d.flow.weak[tgt] || {}).filter(([id]) => byId[id]).sort((a, b) => b[1].miss - a[1].miss);
      const weakHtml = weak.length ? `<p class="eyebrow">${esc(t('teamWeak', { n: weak.length }))}</p><ul class="team-unsure weak">${weak.slice(0, 12).map(([id, x]) =>
        `<li><span lang="${htmlLang(tgt)}">${esc(textIn(byId[id], tgt))}</span>${x.miss > 1 ? ` <b>×${x.miss}</b>` : ''}</li>`).join('')}${weak.length > 12 ? `<li>+${weak.length - 12}</li>` : ''}</ul>` : '';
      if (w) {
        const di = dayNum() - w.start;
        const nDone = Object.keys(w.done || {}).length;
        weekHtml = `<div class="team-week"><span>${esc(t('teamWeek', { d: Math.min(di + 1, 7), n: nDone, size: w.ids.length }))}</span>${weekDots(w)}</div>`;
        const unsure = Object.entries(w.u || {}).filter(([id]) => byId[id]).sort((a, b) => b[1] - a[1]);
        if (unsure.length) {
          unsureHtml = `<p class="eyebrow">${esc(t('teamUnsure', { n: unsure.length }))}</p><ul class="team-unsure">${unsure.slice(0, 12).map(([id, n]) =>
            `<li><span lang="${htmlLang(tgt)}">${esc(textIn(byId[id], tgt))}</span>${n > 1 ? ` <b>×${n}</b>` : ''}</li>`).join('')}</ul>`;
        }
      }
      return `<section class="panel team-card">
        <div class="team-top"><h3>${esc(row.name || '?')}</h3><span class="muted small">${esc(t('teamUpdated', { at: fmt(Date.parse(row.updated_at)) }))}</span></div>
        <p class="muted small">${esc(langName(d.settings.native))} → ${esc(langName(tgt))}${last ? ' · ' + esc(t('teamLastDay', { d: last })) : ''}</p>
        ${weekHtml}
        <div class="stat-row three">
          <div class="stat"><b>${streak(d.days)}</b><span>${esc(t('teamStreak'))}</span></div>
          <div class="stat"><b class="c-done">${done}</b><span>${esc(t('mastered'))}</span></div>
          <div class="stat"><b class="c-learn">${learn}</b><span>${esc(t('learning'))}</span></div>
        </div>
        ${testHtml}
        ${unsureHtml}
        ${weakHtml}
      </section>`;
    }).join('');
    $('#view').innerHTML = head + `<p class="count">${esc(t('teamAt', { at: fmt(team.at) }))}</p>` + (cards || `<p class="empty">${esc(t('teamEmpty'))}</p>`);
  }
  function onTeamClick(e) {
    const b = e.target.closest('[data-act]');
    if (b && b.dataset.act === 'trefresh') loadTeam();
  }

  /* ---------- settings dialog ---------- */
  const dlg = $('#settings');

  function accountHtml() {
    if (!SY) return '';
    const s = SY.session;
    if (!s) {
      return `<h3>${esc(t('account'))}</h3>
        <p class="muted small">${esc(t('accountNote'))}</p>
        <form id="login-form" class="login">
          <label class="field"><span>${esc(t('loginId'))}</span><input id="acc-id" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
          <label class="field"><span>${esc(t('password'))}</span><input id="acc-pw" name="password" type="password" autocomplete="current-password" required></label>
          <button class="btn primary" type="submit">${esc(t('login'))}</button>
        </form>`;
    }
    const state = sync.err ? `<p class="warn">⚠ ${esc(t('syncFail'))}</p>`
      : sync.ok ? `<p class="ok">✔ ${esc(t('syncOk', { at: new Date(sync.ok).toLocaleTimeString() }))}</p>`
      : `<p class="muted small">${esc(t('syncing'))}</p>`;
    return `<h3>${esc(t('account'))}</h3>
      <p>${esc(t('loggedInAs', { id: s.name }))}${s.staff ? ` <span class="tag">${esc(t('staff'))}</span>` : ''}</p>
      ${state}
      <div class="row-btns">
        ${s.staff ? `<button class="btn primary" data-act="team">${esc(t('teamTitle'))}</button>` : ''}
        <button class="btn ghost" data-act="logout">${esc(t('logout'))}</button>
      </div>`;
  }

  function renderSettings() {
    const s = S.settings;
    const opt = (v, cur, label) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${esc(label)}</option>`;
    const langOpts = (cur, list) => list.map((l) => opt(l, cur, t(l === 'ja' ? 'langJa' : l === 'ko' ? 'langKo' : 'langEn'))).join('');
    const voiceState = (l) => {
      if (l === 'ja' && player && Object.keys(audioJa).length) return `<p class="ok">✔ ${esc(t('voiceFile'))}</p>`;
      if (!hasTts) return `<p class="warn">${esc(t('noTts'))}</p>`;
      return pickVoice(l)
        ? `<p class="ok">✔ ${esc(t('voiceOk', { lang: langName(l) }))}</p>`
        : `<p class="warn">⚠ ${esc(t('voiceMissing', { lang: langName(l) }))}</p>`;
    };
    $('#settings-body').innerHTML = `
      <label class="field"><span>${esc(t('uiLang'))}</span><select id="set-ui">${langOpts(s.ui, ['ja', 'ko', 'en'])}</select></label>
      <label class="field"><span>${esc(t('myLang'))}</span><select id="set-native">${langOpts(s.native, ['ja', 'ko', 'en'])}</select></label>
      <label class="field"><span>${esc(t('learnLang'))}</span><select id="set-target">${langOpts(s.target, ['ko', 'ja'].filter((l) => l !== s.native))}</select></label>
      <label class="switch"><input type="checkbox" id="set-roma" ${s.roma ? 'checked' : ''}><span>${esc(t('showRoma'))}</span></label>
      <label class="field"><span>${esc(t('rate'))} <b id="rate-val">${s.rate.toFixed(2)}×</b></span>
        <input type="range" id="set-rate" min="0.5" max="1.3" step="0.05" value="${s.rate}"></label>
      <button class="btn ghost" data-act="test">🔊 ${esc(t('testVoice'))}</button>
      ${voiceState(s.target)}
      <p class="muted small">${esc(t('readingNote'))}</p>
      ${accountHtml()}
      <h3>${esc(t('about'))}</h3>
      <p class="muted small">${esc(t('installHint'))}</p>
      ${deferredInstall ? `<button class="btn primary" data-act="install">${esc(t('install'))}</button>` : ''}
      <p class="muted small">${esc(t('disclaimer'))}</p>
      <p class="muted small">${esc(t('voiceCredit'))}</p>
      <p class="muted small">Comms Lingo v${window.CL_VERSION}</p>`;
  }

  function onSettingsChange(e) {
    const s = S.settings;
    const id = e.target.id;
    if (!id.startsWith('set-')) return; // ログイン欄の入力では何もしない
    if (id === 'set-ui') s.ui = e.target.value;
    if (id === 'set-native') {
      s.native = e.target.value;
      if (s.target === s.native) s.target = s.native === 'ko' ? 'ja' : 'ko';
    }
    if (id === 'set-target') s.target = e.target.value;
    if (id === 'set-roma') s.roma = e.target.checked;
    if (id === 'set-rate') { s.rate = Number(e.target.value); }
    save();
    if (id === 'set-rate') { $('#rate-val').textContent = s.rate.toFixed(2) + '×'; return; }
    session = null;
    quiz = null;
    stopFlow();
    flow = null;
    clearTestTimers();
    ftest = null;
    applyChrome();
    renderSettings();
    render();
  }

  /* ---------- chrome & routing ---------- */
  function applyChrome() {
    document.documentElement.lang = S.settings.ui;
    $('#app-sub').textContent = t('appSub');
    $('#lang-pill').textContent = `${langName(S.settings.native)} → ${langName(S.settings.target)}`;
    $('#open-settings').setAttribute('aria-label', t('settings'));
    $('#settings-title').textContent = t('settings');
    $('#close-settings').textContent = t('close');
    document.querySelectorAll('.tabs button').forEach((b) => {
      const on = b.dataset.tab === ui.tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-current', on ? 'page' : 'false');
      $('.tab-label', b).textContent = t({ list: 'tabList', flow: 'tabFlow', cards: 'tabCards', quiz: 'tabQuiz', stats: 'tabStats' }[b.dataset.tab]);
    });
  }

  function render() {
    if (ui.tab === 'list') renderList();
    else if (ui.tab === 'flow') (ftest ? renderTest() : flow ? renderFlowCard() : renderFlowSetup());
    else if (ui.tab === 'cards') (session ? renderCard() : renderCardsSetup());
    else if (ui.tab === 'quiz') (quiz ? (quiz.finished ? renderQuizResult() : renderQuestion()) : renderQuizSetup());
    else if (ui.tab === 'team') renderTeam();
    else renderStats();
  }

  $('#view').addEventListener('click', (e) => {
    if (ui.tab === 'list') onListClick(e);
    else if (ui.tab === 'flow') onFlowClick(e);
    else if (ui.tab === 'cards') onCardsClick(e);
    else if (ui.tab === 'quiz') onQuizClick(e);
    else if (ui.tab === 'team') onTeamClick(e);
    else onStatsClick(e);
  });
  $('#view').addEventListener('change', (e) => {
    if (e.target.id === 'rev') { S.settings.reverse = e.target.checked; save(); }
    if (e.target.id === 'flow-ear') { S.flow.ear = e.target.checked; save(); }
  });
  document.querySelector('.tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-tab]');
    if (!b) return;
    if (ui.tab === b.dataset.tab) { session = null; quiz = null; }
    // 一気見は自動送りなので、タブを離れたら必ず止めて最初からやり直す
    stopFlow();
    flow = null;
    pauseTest(); // テストは途中で止めておき、一気見タブに戻ったら続きから
    ui.tab = b.dataset.tab;
    hush();
    applyChrome();
    render();
    window.scrollTo(0, 0);
  });
  $('#open-settings').addEventListener('click', () => { renderSettings(); dlg.showModal(); });
  $('#lang-pill').addEventListener('click', () => { renderSettings(); dlg.showModal(); });
  $('#close-settings').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'test') (S.settings.target === 'ja' && byId['c-last'] ? speakItem(byId['c-last']) : speak(S.settings.target === 'ko' ? '안녕하세요, 한 명 남았어!' : 'こんにちは、ラスト1人！', S.settings.target));
    if (b.dataset.act === 'install' && deferredInstall) { deferredInstall.prompt(); deferredInstall = null; renderSettings(); }
    if (b.dataset.act === 'logout') doLogout();
    if (b.dataset.act === 'team') {
      dlg.close();
      stopFlow(); clearTestTimers(); flow = null; session = null; quiz = null; ftest = null;
      ui.tab = 'team'; applyChrome(); loadTeam(); window.scrollTo(0, 0);
    }
  });
  dlg.addEventListener('submit', (e) => {
    if (e.target.id !== 'login-form') return;
    e.preventDefault();
    const id = $('#acc-id').value.trim(), pw = $('#acc-pw').value;
    if (!id || !pw) return;
    e.target.querySelector('button[type="submit"]').disabled = true;
    doLogin(id, pw).finally(() => renderSettings());
  });
  dlg.addEventListener('change', onSettingsChange);
  dlg.addEventListener('input', (e) => { if (e.target.id === 'set-rate') onSettingsChange(e); });

  /* ---------- PWA ---------- */
  let deferredInstall = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    // 新しい版の Service Worker に切り替わったら1回だけ読み込み直す（初回のインストール時は除く）
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded || flow) return;
      reloaded = true;
      location.reload();
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  }

  applyChrome();
  render();
  if (SY && SY.session) reconcile(true);
})();
