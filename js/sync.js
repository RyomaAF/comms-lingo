/* Comms Lingo: ログインと学習記録の同期（Supabase）
 * 外部ライブラリを使わず fetch で Auth と REST を直接呼ぶ。
 * - アカウントは管理画面で作る（新規登録はオフ）。ID は「dozi」のように入れれば「dozi@ins.test」として扱う
 * - 記録は progress 表に1人1行（data に localStorage と同じ中身）
 * - スタッフ（staff 表に入っている人）は全員の progress を読める
 * ここに書くキーは公開前提の publishable キー。秘密のキーは絶対に置かない。 */
(function () {
  'use strict';

  const URL_ = 'https://snjvwwwjbamdkkahqbap.supabase.co';
  const KEY = 'sb_publishable_O7b8aMveCAS6ttmFsJTVgw_yjhe6-_s';
  const ID_DOMAIN = 'ins.test';
  const STORE = 'commslingo:auth';

  let session = null;
  try { session = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { session = null; }

  function keep(s) {
    session = s;
    try { s ? localStorage.setItem(STORE, JSON.stringify(s)) : localStorage.removeItem(STORE); } catch (e) { /* ignore */ }
  }
  const toEmail = (id) => (id.includes('@') ? id : `${id}@${ID_DOMAIN}`).trim().toLowerCase();
  const nameOf = (email) => String(email || '').replace('@' + ID_DOMAIN, '');

  async function authCall(path, body) {
    const res = await fetch(`${URL_}/auth/v1/${path}`, {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(json.error_description || json.msg || json.message || 'auth'); err.status = res.status; throw err; }
    return json;
  }
  function fromToken(j, staff) {
    return {
      access: j.access_token,
      refresh: j.refresh_token,
      exp: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600),
      uid: j.user.id,
      email: j.user.email,
      name: nameOf(j.user.email),
      staff: !!staff,
    };
  }
  async function refresh() {
    let j;
    try {
      j = await authCall('token?grant_type=refresh_token', { refresh_token: session.refresh });
    } catch (e) {
      // 更新用のトークンが無効（管理画面でユーザーを消した等）ならログアウト扱い
      if (e.status === 400 || e.status === 401) { keep(null); e.loggedOut = true; }
      throw e;
    }
    keep(fromToken(j, session.staff));
  }
  // REST 呼び出し。期限切れ間近なら先に更新し、401 なら1回だけ更新してやり直す
  async function rest(path, opts, retried) {
    if (!session) throw new Error('not logged in');
    if (session.exp - 60 < Date.now() / 1000) await refresh();
    const res = await fetch(`${URL_}/rest/v1/${path}`, Object.assign({}, opts, {
      headers: Object.assign({ apikey: KEY, Authorization: `Bearer ${session.access}`, 'Content-Type': 'application/json' }, (opts && opts.headers) || {}),
    }));
    if (res.status === 401 && !retried) { await refresh(); return rest(path, opts, true); }
    if (!res.ok) { const err = new Error(`rest ${res.status}`); err.status = res.status; throw err; }
    return res.status === 204 ? null : res.json().catch(() => null);
  }

  async function login(id, password) {
    const j = await authCall('token?grant_type=password', { email: toEmail(id), password });
    keep(fromToken(j, false));
    try {
      const rows = await rest('staff?select=user_id');
      session.staff = Array.isArray(rows) && rows.length > 0;
      keep(session);
    } catch (e) { /* スタッフ判定に失敗しても、ログイン自体は成功させる */ }
    return session;
  }
  async function logout() {
    const s = session;
    keep(null);
    if (s) fetch(`${URL_}/auth/v1/logout?scope=local`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${s.access}` } }).catch(() => {});
  }
  // 自分の記録。無ければ null
  async function pull() {
    const rows = await rest(`progress?select=data,updated_at&user_id=eq.${session.uid}`);
    return rows && rows[0] ? rows[0].data : null;
  }
  async function push(data) {
    await rest('progress?on_conflict=user_id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ user_id: session.uid, name: session.name, data, updated_at: new Date().toISOString() }),
    });
  }
  // スタッフ用: 全員の記録（RLS でスタッフ以外は自分の行しか返らない）
  async function listAll() {
    return rest('progress?select=user_id,name,data,updated_at&order=name.asc');
  }

  window.CL_SYNC = {
    get session() { return session; },
    login, logout, pull, push, listAll,
  };
})();
