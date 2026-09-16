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
      days: []
    };
  }
  function load() {
    const d = defaults();
    try {
      const o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (o) {
        return {
          settings: Object.assign(d.settings, o.settings),
          progress: Object.assign(d.progress, o.progress),
          favs: Array.isArray(o.favs) ? o.favs : [],
          days: Array.isArray(o.days) ? o.days : []
        };
      }
    } catch (e) { /* storage unavailable */ }
    return d;
  }
  const S = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
  }

  const ui = { tab: 'list', listCat: 'all', query: '', cardCats: new Set(), quizCats: new Set(), quizMode: 'meaning' };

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
  function streak() {
    const set = new Set(S.days);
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
  function speak(text, lang) {
    if (!hasTts) { toast(t('noTts')); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === 'ko' ? 'ko-KR' : 'ja-JP';
    const v = pickVoice(lang);
    if (v) u.voice = v;
    else if (!warnedVoice && voices.length) { warnedVoice = true; toast(t('voiceMissing', { lang: langName(lang) })); }
    u.rate = S.settings.rate;
    speechSynthesis.speak(u);
  }
  function speakItem(it) {
    const lang = S.settings.target;
    speak(lang === 'ko' ? (it.koSay || it.ko) : (it.jaSay || it.ja), lang);
  }

  /* ---------- shared bits ---------- */
  function catChips(selected, { multi, withFav } = {}) {
    const chip = (id, label, count) => {
      const on = multi ? selected.has(id) || (id === 'all' && selected.size === 0) : selected === id;
      return `<button class="chip${on ? ' on' : ''}" data-cat="${id}" aria-pressed="${on}">${label}${count != null ? ` <span class="chip-n">${count}</span>` : ''}</button>`;
    };
    let html = chip('all', t('all'));
    if (withFav) html += chip('fav', '★ ' + esc(t('favs')), S.favs.length);
    cats.forEach((c) => { html += chip(c.id, c.icon + ' ' + esc(c[S.settings.ui])); });
    return `<div class="chips" role="group">${html}</div>`;
  }
  function poolFor(set) {
    return set.size === 0 ? items : items.filter((it) => set.has(it.cat));
  }
  function toggleMulti(set, id) {
    if (id === 'all') set.clear();
    else if (set.has(id)) set.delete(id);
    else set.add(id);
  }
  const speakerIcon = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>';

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
    let list = ui.listCat === 'all' ? items : ui.listCat === 'fav' ? items.filter((it) => S.favs.includes(it.id)) : items.filter((it) => it.cat === ui.listCat);
    if (q) {
      list = list.filter((it) => [it.en, it.ja, it.jaRead, it.ko, it.koKana, it.koSay].some((f) => f && f.toLowerCase().includes(q)));
    }
    const rows = list.map((it) => {
      const fav = S.favs.includes(it.id);
      const note = it.note ? it.note[S.settings.ui] || it.note.en : '';
      return `<article class="phrase" data-id="${it.id}">
        <div class="ph-body">
          <div class="ph-target" lang="${htmlLang(target)}">${levelDot(it)}${esc(textIn(it, target))}</div>
          <div class="ph-read">${readings(it).map((r) => `<span>${esc(r)}</span>`).join('')}</div>
          <div class="ph-native" lang="${htmlLang(native)}">${esc(textIn(it, native))}</div>
          ${note ? `<p class="ph-note">💡 ${esc(note)}</p>` : ''}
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

  /* ---------- settings dialog ---------- */
  const dlg = $('#settings');

  function renderSettings() {
    const s = S.settings;
    const opt = (v, cur, label) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${esc(label)}</option>`;
    const langOpts = (cur, list) => list.map((l) => opt(l, cur, t(l === 'ja' ? 'langJa' : l === 'ko' ? 'langKo' : 'langEn'))).join('');
    const voiceState = (l) => {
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
      <h3>${esc(t('about'))}</h3>
      <p class="muted small">${esc(t('installHint'))}</p>
      ${deferredInstall ? `<button class="btn primary" data-act="install">${esc(t('install'))}</button>` : ''}
      <p class="muted small">${esc(t('disclaimer'))}</p>
      <p class="muted small">Clutch Lingo v${window.CL_VERSION}</p>`;
  }

  function onSettingsChange(e) {
    const s = S.settings;
    const id = e.target.id;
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
      $('.tab-label', b).textContent = t({ list: 'tabList', cards: 'tabCards', quiz: 'tabQuiz', stats: 'tabStats' }[b.dataset.tab]);
    });
  }

  function render() {
    if (ui.tab === 'list') renderList();
    else if (ui.tab === 'cards') (session ? renderCard() : renderCardsSetup());
    else if (ui.tab === 'quiz') (quiz ? (quiz.finished ? renderQuizResult() : renderQuestion()) : renderQuizSetup());
    else renderStats();
  }

  $('#view').addEventListener('click', (e) => {
    if (ui.tab === 'list') onListClick(e);
    else if (ui.tab === 'cards') onCardsClick(e);
    else if (ui.tab === 'quiz') onQuizClick(e);
    else onStatsClick(e);
  });
  $('#view').addEventListener('change', (e) => {
    if (e.target.id === 'rev') { S.settings.reverse = e.target.checked; save(); }
  });
  document.querySelector('.tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-tab]');
    if (!b) return;
    if (ui.tab === b.dataset.tab) { session = null; quiz = null; }
    ui.tab = b.dataset.tab;
    if (hasTts) speechSynthesis.cancel();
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
    if (b.dataset.act === 'test') speak(S.settings.target === 'ko' ? '안녕하세요, 한 명 남았어!' : 'こんにちは、ラスト1人！', S.settings.target);
    if (b.dataset.act === 'install' && deferredInstall) { deferredInstall.prompt(); deferredInstall = null; renderSettings(); }
  });
  dlg.addEventListener('change', onSettingsChange);
  dlg.addEventListener('input', (e) => { if (e.target.id === 'set-rate') onSettingsChange(e); });

  /* ---------- PWA ---------- */
  let deferredInstall = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  applyChrome();
  render();
})();
