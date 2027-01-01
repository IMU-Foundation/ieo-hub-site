// Data layer: reads the hub repository through the GitHub API (or a local snapshot),
// parses it into collections, and writes changes back as one commit per edit.
import cfg from './config.js?v=fc9f836-1798772445';

const API = 'https://api.github.com';
const LS = { token: 'ieohub.token', oauth: 'ieohub.oauth', me: 'ieohub.me', cache: 'ieohub.cache.v1', theme: 'ieohub.theme' };

export const COLLECTIONS = {
  people: 'data/people',
  tasks: 'data/tasks',
  experiments: 'data/experiments',
  directions: 'data/directions',
  decisions: 'data/decisions',
  milestones: 'data/milestones',
  resources: 'data/resources',
};
const ID_FORMAT = { tasks: ['T-', 4], experiments: ['E-', 4], decisions: ['D-', 4], milestones: ['M-', 2] };

const emptyDb = () => ({ people: [], tasks: [], experiments: [], directions: [], decisions: [], milestones: [], resources: [], docs: [], figures: [] });

const listeners = new Set();
export const hub = {
  state: {
    phase: 'boot',          // boot | signin | loading | ready | error
    mode: null,             // 'github' | 'local'
    token: null,
    user: null,             // GitHub user {login, avatar_url, name}
    headOid: null,
    files: new Map(),       // path -> {text, oid, binary}
    db: emptyDb(),
    errors: [],             // files that failed to parse
    syncedAt: null,
    busy: 0,
    error: null,
    commits: [],
    toasts: [],
    stale: false,
  },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};
const emit = () => { for (const fn of listeners) fn(); };
const set = (patch) => { Object.assign(hub.state, patch); emit(); };

// ---------------------------------------------------------------- utilities
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const enc = (p) => p.split('/').map(encodeURIComponent).join('/');
function b64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function unb64(s) {
  const bin = atob(s.replace(/\s/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
export const toJson = (o) => JSON.stringify(clean(o), null, 2) + '\n';
export function clean(o) {
  const c = {};
  for (const [k, v] of Object.entries(o)) if (!k.startsWith('_')) c[k] = v;
  return c;
}
export const slugify = (s) => (s || '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '')
  .trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 60) || 'untitled';

export function toast(text, kind = 'ok') {
  const id = Math.random().toString(36).slice(2);
  set({ toasts: [...hub.state.toasts, { id, text, kind }] });
  setTimeout(() => set({ toasts: hub.state.toasts.filter((t) => t.id !== id) }), kind === 'error' ? 7000 : 3200);
}

// ---------------------------------------------------------------- front matter
export function parseFrontMatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text || '');
  if (!m) return { meta: {}, body: text || '' };
  const meta = {};
  let key = null;
  for (const raw of m[1].split(/\r?\n/)) {
    const line = raw.replace(/\s+#.*$/, '');
    if (!line.trim()) continue;
    const li = /^\s*-\s+(.*)$/.exec(line);
    if (li && key) { (meta[key] = Array.isArray(meta[key]) ? meta[key] : []).push(unq(li[1])); continue; }
    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!kv) continue;
    key = kv[1];
    const v = kv[2].trim();
    if (v === '') meta[key] = [];
    else if (v.startsWith('[') && v.endsWith(']')) meta[key] = v.slice(1, -1).split(',').map((s) => unq(s.trim())).filter(Boolean);
    else meta[key] = unq(v);
  }
  return { meta, body: text.slice(m[0].length) };
}
const unq = (s) => s.replace(/^["']|["']$/g, '');
export function stringifyFrontMatter(meta, body) {
  const lines = Object.entries(meta)
    .filter(([, v]) => v !== undefined && v !== null && !(Array.isArray(v) && !v.length) && v !== '')
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? `[${v.join(', ')}]` : (/[:#\[\]{}]/.test(String(v)) ? JSON.stringify(String(v)) : v)}`);
  return `---\n${lines.join('\n')}\n---\n\n${(body || '').replace(/^\n+/, '')}`;
}

// ---------------------------------------------------------------- parsing
function buildDb(files) {
  const db = emptyDb();
  const errors = [];
  for (const [path, f] of files) {
    if (f.binary || f.text == null) {
      if (/^data\/figures\//.test(path)) db.figures.push(path);
      continue;
    }
    let matched = false;
    for (const [k, dir] of Object.entries(COLLECTIONS)) {
      if (path.startsWith(dir + '/') && path.endsWith('.json') && !path.slice(dir.length + 1).includes('/')) {
        matched = true;
        try {
          const o = JSON.parse(f.text);
          if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('not an object');
          o._path = path; o._oid = f.oid;
          if (!o.id) o.id = path.split('/').pop().replace(/\.json$/, '');
          db[k].push(o);
        } catch (e) { errors.push({ path, msg: e.message }); }
      }
    }
    if (!matched && /^(handoffs|meetings)\/.+\.md$/.test(path)) {
      const { meta, body } = parseFrontMatter(f.text);
      const parts = path.split('/');
      db.docs.push({ path, oid: f.oid, meta, body, root: parts[0], folder: parts.slice(1, -1).join('/'), name: parts[parts.length - 1] });
    }
  }
  const byId = (a, b) => String(a.id).localeCompare(String(b.id), undefined, { numeric: true });
  for (const k of Object.keys(COLLECTIONS)) db[k].sort(byId);
  db.directions.sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || byId(a, b));
  db.milestones.sort((a, b) => String(a.date || '9999').localeCompare(String(b.date || '9999')));
  db.index = {};
  for (const k of Object.keys(COLLECTIONS)) for (const o of db[k]) db.index[`${k}:${o.id}`] = o;
  return { db, errors };
}
const rebuild = () => { const { db, errors } = buildDb(hub.state.files); set({ db, errors }); };
export const find = (kind, id) => hub.state.db.index?.[`${kind}:${id}`];

// ---------------------------------------------------------------- GitHub sign-in (GitHub App user tokens)
// The browser cannot exchange the OAuth code itself (no CORS, needs the client secret), so a tiny
// worker (auth-worker/) does the exchange and refresh. Tokens are short-lived (8 h) and refreshed.
export const oauthEnabled = !!(cfg.oauth && cfg.oauth.clientId && cfg.oauth.exchangeUrl);
const redirectUri = () => location.origin + location.pathname;
let oauthSession = null;           // {access_token, refresh_token, expires_at, refresh_expires_at, remember}
function saveOauth(sess) {
  oauthSession = sess;
  localStorage.removeItem(LS.oauth); sessionStorage.removeItem(LS.oauth);
  if (sess) (sess.remember ? localStorage : sessionStorage).setItem(LS.oauth, JSON.stringify(sess));
}
function sessFrom(j, remember) {
  if (!j || !j.access_token) throw new Error(j && (j.error_description || j.error) || 'GitHub sign-in failed.');
  const now = Date.now();
  return { access_token: j.access_token, refresh_token: j.refresh_token || null,
    expires_at: j.expires_in ? now + j.expires_in * 1000 : null,
    refresh_expires_at: j.refresh_token_expires_in ? now + j.refresh_token_expires_in * 1000 : null, remember };
}
async function exchange(path, body) {
  const r = await fetch(cfg.oauth.exchangeUrl.replace(/\/$/, '') + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return r.json().catch(() => ({ error: `Sign-in service returned ${r.status}` }));
}
export function startOAuth(remember = true) {
  const state = Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join('');
  sessionStorage.setItem('ieohub.oauth.state', JSON.stringify({ state, remember, back: location.hash }));
  const q = new URLSearchParams({ client_id: cfg.oauth.clientId, redirect_uri: redirectUri(), state });
  location.assign(`https://github.com/login/oauth/authorize?${q}`);
}
let refreshing = null;
async function refreshOauth() {
  if (!oauthSession?.refresh_token) throw Object.assign(new Error('Your GitHub session expired. Sign in again.'), { status: 401 });
  refreshing ||= exchange('/refresh', { refresh_token: oauthSession.refresh_token })
    .then((j) => { const s = sessFrom(j, oauthSession.remember); saveOauth(s); hub.state.token = s.access_token; })
    .finally(() => { refreshing = null; });
  return refreshing;
}
async function ensureFresh() {
  if (oauthSession?.expires_at && oauthSession.expires_at - Date.now() < 5 * 60 * 1000) await refreshOauth();
}
async function authed(doFetch) {
  await ensureFresh();
  let r = await doFetch();
  if (r.status === 401 && oauthSession?.refresh_token) {
    try { await refreshOauth(); r = await doFetch(); } catch {}
  }
  return r;
}

// ---------------------------------------------------------------- GitHub API
async function rest(method, path, body, extraHeaders = {}) {
  const r = await authed(() => fetch(API + path, {
    method,
    headers: {
      Authorization: `Bearer ${hub.state.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...extraHeaders,
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  }));
  if (!r.ok) {
    let msg = r.statusText;
    try { msg = (await r.json()).message || msg; } catch {}
    const e = new Error(`GitHub ${r.status}: ${msg}`); e.status = r.status; throw e;
  }
  return r;
}
async function gql(query, variables = {}) {
  const r = await authed(() => fetch(API + '/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${hub.state.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  }));
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.errors) {
    const e = new Error(j.errors?.map((x) => x.message).join('; ') || `GitHub ${r.status}: ${j.message || r.statusText}`);
    e.status = r.status; throw e;
  }
  return j.data;
}
const BLOB = '... on Blob { oid text isBinary }';
const tree = (d) => `... on Tree { entries { name object { ${BLOB} ${d > 0 ? tree(d - 1) : ''} } } }`;
const ROOTS = ['data', 'handoffs', 'meetings'];
function fullQuery() {
  const br = cfg.branch.replace(/"/g, '');
  const roots = ROOTS.map((r) => `${r}: object(expression: "${br}:${r}") { ${tree(4)} }`).join('\n');
  return `query($o: String!, $n: String!, $q: String!) { repository(owner: $o, name: $n) {
    ref(qualifiedName: $q) { target { oid } }
    ${roots}
  } }`;
}
function flatten(prefix, node, out) {
  for (const e of node?.entries || []) {
    const p = `${prefix}/${e.name}`;
    const o = e.object || {};
    if (o.entries) flatten(p, o, out);
    else if (o.oid) out.set(p, { text: o.isBinary ? null : o.text, oid: o.oid, binary: !!o.isBinary });
  }
}

async function loadGithub({ quiet } = {}) {
  set({ busy: hub.state.busy + 1 });
  try {
    const d = await gql(fullQuery(), { o: cfg.owner, n: cfg.repo, q: `refs/heads/${cfg.branch}` });
    if (!d.repository) throw new Error(`This token cannot see ${cfg.owner}/${cfg.repo}.`);
    const files = new Map();
    for (const r of ROOTS) flatten(r, d.repository[r], files);
    hub.state.files = files;
    const { db, errors } = buildDb(files);
    set({ db, errors, headOid: d.repository.ref?.target?.oid || null, syncedAt: new Date(), phase: 'ready', stale: false, error: null });
    saveCache();
    loadCommits();
  } catch (e) {
    const msg = explain(e);
    if (e.status === 401 || /not accessible by personal access token|cannot see/i.test(e.message)) {
      signOut(); set({ error: msg }); return;
    }
    if (!quiet) set({ phase: hub.state.phase === 'ready' ? 'ready' : 'error', error: msg });
    toast(msg, 'error');
  } finally { set({ busy: hub.state.busy - 1 }); }
}
function explain(e) {
  const m = [...new Set(String(e.message).split('; '))].join('; ');
  if (/not accessible by personal access token/i.test(m))
    return `Your token can see ${cfg.owner}/${cfg.repo} but not its files. On GitHub, edit the token → Repository permissions → set "Contents" to "Read and write" (click "Add permissions" if the list is empty), save, then sign in again. If the token shows "pending", an org owner must approve it first.`;
  if (oauthSession && /cannot see|not accessible/i.test(m))
    return `Signed in, but you don't have access to ${cfg.owner}/${cfg.repo}. Ask a project lead to add you to the repository (and make sure the IEO Hub app is installed on it).`;
  if (/cannot see/i.test(m))
    return `This token cannot see ${cfg.owner}/${cfg.repo}. Make sure the token's resource owner is ${cfg.owner} and the repository ${cfg.repo} is selected; if it shows "pending", an org owner must approve it.`;
  return m;
}
async function loadCommits() {
  if (hub.state.mode !== 'github') return;
  try {
    const r = await rest('GET', `/repos/${cfg.owner}/${cfg.repo}/commits?sha=${cfg.branch}&per_page=30`);
    set({ commits: await r.json() });
  } catch {}
}
function saveCache() {
  try {
    localStorage.setItem(LS.cache, JSON.stringify({ repo: `${cfg.owner}/${cfg.repo}`, headOid: hub.state.headOid, files: [...hub.state.files] }));
  } catch {}
}
function loadCache() {
  try {
    const c = JSON.parse(localStorage.getItem(LS.cache) || 'null');
    if (!c || c.repo !== `${cfg.owner}/${cfg.repo}`) return false;
    hub.state.files = new Map(c.files);
    const { db, errors } = buildDb(hub.state.files);
    set({ db, errors, headOid: c.headOid, phase: 'ready', stale: true });
    return true;
  } catch { return false; }
}

let pollTimer = null;
function startPolling() {
  clearInterval(pollTimer);
  pollTimer = setInterval(async () => {
    if (document.hidden || hub.state.mode !== 'github' || hub.state.busy) return;
    try {
      const d = await gql('query($o:String!,$n:String!,$q:String!){repository(owner:$o,name:$n){ref(qualifiedName:$q){target{oid}}}}',
        { o: cfg.owner, n: cfg.repo, q: `refs/heads/${cfg.branch}` });
      const oid = d.repository?.ref?.target?.oid;
      if (oid && oid !== hub.state.headOid) { await loadGithub({ quiet: true }); toast('Synced new changes from teammates'); }
    } catch {}
  }, (cfg.pollSeconds || 60) * 1000);
}

// ---------------------------------------------------------------- session
export async function boot() {
  applyTheme(localStorage.getItem(LS.theme) || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  // returning from GitHub's authorize page
  const qs = new URLSearchParams(location.search);
  if (oauthEnabled && (qs.get('code') || qs.get('error'))) {
    const saved = JSON.parse(sessionStorage.getItem('ieohub.oauth.state') || 'null');
    sessionStorage.removeItem('ieohub.oauth.state');
    history.replaceState(null, '', redirectUri() + (saved?.back || ''));
    if (qs.get('error')) { set({ phase: 'signin', error: qs.get('error_description') || 'GitHub sign-in was cancelled.' }); return; }
    if (!saved || saved.state !== qs.get('state')) { set({ phase: 'signin', error: 'Sign-in check failed (state mismatch). Please try again.' }); return; }
    set({ phase: 'loading' });
    try {
      const sess = sessFrom(await exchange('/token', { code: qs.get('code') }), saved.remember);
      saveOauth(sess);
      return startGithub(sess.access_token);
    } catch (e) { set({ phase: 'signin', error: e.message }); return; }
  }
  const o = localStorage.getItem(LS.oauth) || sessionStorage.getItem(LS.oauth);
  if (o) {
    try {
      const sess = JSON.parse(o);
      if (!sess.refresh_expires_at || sess.refresh_expires_at > Date.now()) { oauthSession = sess; return startGithub(sess.access_token, { fromBoot: true }); }
    } catch {}
    saveOauth(null);
  }
  const token = localStorage.getItem(LS.token) || sessionStorage.getItem(LS.token);
  if (token) return startGithub(token, { fromBoot: true });
  if (window.__HUB_SNAPSHOT__) return startLocal();
  set({ phase: 'signin' });
}
export async function signIn(token, remember) {
  token = token.trim();
  set({ token, error: null });
  try {
    const r = await rest('GET', '/user');
    const user = await r.json();
    (remember ? localStorage : sessionStorage).setItem(LS.token, token);
    return startGithub(token, { user });
  } catch (e) {
    set({ token: null, error: e.status === 401 ? 'GitHub rejected this token.' : e.message });
    return false;
  }
}
async function startGithub(token, { user, fromBoot } = {}) {
  set({ mode: 'github', token, phase: hub.state.phase === 'ready' ? 'ready' : 'loading' });
  if (fromBoot) loadCache();
  if (!user) {
    try { user = await (await rest('GET', '/user')).json(); }
    catch (e) { if (e.status === 401) { signOut(); set({ error: oauthEnabled ? 'Your session expired. Sign in again.' : 'Your saved token expired. Paste a new one.' }); return; } }
  }
  set({ user: user ? { login: user.login, avatar_url: user.avatar_url, name: user.name } : null });
  await loadGithub();
  startPolling();
  return true;
}
function startLocal() {
  const snap = window.__HUB_SNAPSHOT__;
  const files = new Map();
  for (const [p, text] of Object.entries(snap.files || {})) files.set(p, { text, oid: 'local', binary: text === null });
  hub.state.files = files;
  const { db, errors } = buildDb(files);
  set({ mode: 'local', db, errors, phase: 'ready', syncedAt: new Date(snap.generated || Date.now()) });
}
export function signOut() {
  localStorage.removeItem(LS.token); sessionStorage.removeItem(LS.token); localStorage.removeItem(LS.cache); saveOauth(null);
  clearInterval(pollTimer);
  hub.state.files = new Map();
  set({ token: null, user: null, mode: null, phase: 'signin', db: emptyDb(), commits: [] });
}
export const refresh = () => (hub.state.mode === 'github' ? loadGithub() : Promise.resolve());

export function getMe() {
  const { user, db } = hub.state;
  if (user) {
    const p = db.people.find((x) => x.github && x.github.toLowerCase() === user.login.toLowerCase());
    if (p) return p;
  }
  const id = localStorage.getItem(LS.me);
  return db.people.find((x) => x.id === id) || null;
}
export const setMe = (id) => { localStorage.setItem(LS.me, id); emit(); };
export function applyTheme(t) { document.documentElement.dataset.theme = t; localStorage.setItem(LS.theme, t); emit(); }
export const theme = () => document.documentElement.dataset.theme || 'light';

// ---------------------------------------------------------------- writing
const canWrite = () => hub.state.mode === 'github' || hub.state.mode === 'local';
const by = () => (hub.state.user ? ` (via hub, @${hub.state.user.login})` : ' (via hub)');

async function putFile(path, text, message, oid) {
  if (hub.state.mode === 'local') {
    hub.state.files.set(path, { text, oid: 'local-' + Math.random().toString(36).slice(2) });
    rebuild();
    return;
  }
  const r = await rest('PUT', `/repos/${cfg.owner}/${cfg.repo}/contents/${enc(path)}`,
    { message: message + by(), content: b64(text), branch: cfg.branch, ...(oid ? { sha: oid } : {}) });
  const j = await r.json();
  hub.state.files.set(path, { text, oid: j.content.sha });
  hub.state.headOid = j.commit.sha;
  rebuild(); saveCache(); loadCommits();
}
async function getFile(path) {
  const r = await rest('GET', `/repos/${cfg.owner}/${cfg.repo}/contents/${enc(path)}?ref=${cfg.branch}`);
  const j = await r.json();
  return { text: unb64(j.content), oid: j.sha };
}
async function withBusy(fn, okMsg) {
  if (!canWrite()) { toast('Sign in to edit.', 'error'); throw new Error('read-only'); }
  set({ busy: hub.state.busy + 1 });
  try { const out = await fn(); if (okMsg) toast(okMsg); return out; }
  catch (e) { toast(e.message, 'error'); throw e; }
  finally { set({ busy: hub.state.busy - 1 }); }
}
const isConflict = (e) => e.status === 409 || (e.status === 422 && /sha/i.test(e.message));

/** Apply `mutate` to the latest version of a JSON item and save it. Retries once on a conflict. */
export function updateItem(item, mutate, message, okMsg = 'Saved') {
  return withBusy(async () => {
    const path = item._path;
    const cur = hub.state.files.get(path);
    const next = (base) => { const o = structuredClone(clean(base)); return mutate(o) || o; };
    try {
      await putFile(path, toJson(next(JSON.parse(cur.text))), message, cur.oid);
    } catch (e) {
      if (!isConflict(e) || hub.state.mode !== 'github') throw e;
      const latest = await getFile(path);
      hub.state.files.set(path, latest);
      await putFile(path, toJson(next(JSON.parse(latest.text))), message, latest.oid);
      toast('A teammate edited this at the same time; both changes were kept');
    }
  }, okMsg);
}

/** Create a JSON item. For sequential kinds (tasks, experiments, …) the id is assigned here. */
export function createItem(kind, obj, message) {
  return withBusy(async () => {
    const dir = COLLECTIONS[kind];
    const fmt = ID_FORMAT[kind];
    let attempt = 0;
    for (;;) {
      let id = obj.id;
      if (fmt) {
        const nums = hub.state.db[kind].map((x) => parseInt(String(x.id).replace(/\D/g, ''), 10)).filter((n) => !isNaN(n));
        id = fmt[0] + String((nums.length ? Math.max(...nums) : 0) + 1 + attempt).padStart(fmt[1], '0');
      }
      const path = `${dir}/${id}.json`;
      if (!fmt && hub.state.files.has(path)) throw new Error(`${path} already exists`);
      const o = { id, ...clean(obj) }; o.id = id;
      try {
        await putFile(path, toJson(o), (message || `${kind}: add ${id}`).replace('{id}', id));
        return find(kind, id) || o;
      } catch (e) {
        if (fmt && e.status === 422 && attempt < 5) { attempt++; continue; }
        throw e;
      }
    }
  }, 'Created');
}

export function deleteItem(item, message) {
  return withBusy(async () => {
    const path = item._path || item.path;
    const f = hub.state.files.get(path);
    if (hub.state.mode === 'github') {
      await rest('DELETE', `/repos/${cfg.owner}/${cfg.repo}/contents/${enc(path)}`, { message: message + by(), sha: f.oid, branch: cfg.branch });
    }
    hub.state.files.delete(path);
    rebuild(); saveCache(); loadCommits();
  }, 'Deleted');
}

/** Save a Markdown document (create when `oid` is missing). */
export function saveDoc(path, text, message) {
  return withBusy(async () => {
    const cur = hub.state.files.get(path);
    await putFile(path, text, message, cur?.oid);
  }, 'Saved');
}

export function uploadFigure(file) {
  return withBusy(async () => {
    const ext = (file.name.split('.').pop() || 'png').toLowerCase();
    const base = slugify(file.name.replace(/\.[^.]+$/, ''));
    let path = `data/figures/${base}.${ext}`;
    for (let i = 2; hub.state.files.has(path); i++) path = `data/figures/${base}-${i}.${ext}`;
    const buf = new Uint8Array(await file.arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    if (hub.state.mode === 'github') {
      const r = await rest('PUT', `/repos/${cfg.owner}/${cfg.repo}/contents/${enc(path)}`,
        { message: `figures: add ${path.split('/').pop()}` + by(), content: btoa(bin), branch: cfg.branch });
      const j = await r.json();
      hub.state.files.set(path, { text: null, oid: j.content.sha, binary: true });
    } else {
      hub.state.files.set(path, { text: null, oid: 'local', binary: true });
      imageCache.set(path, URL.createObjectURL(file));
    }
    rebuild();
    return path;
  }, 'Figure uploaded');
}

// ---------------------------------------------------------------- images (private repo needs auth)
const imageCache = new Map();
export async function imageUrl(path) {
  path = path.replace(/^\.?\//, '');
  if (imageCache.has(path)) return imageCache.get(path);
  if (hub.state.mode !== 'github') return path;
  const p = (async () => {
    const r = await rest('GET', `/repos/${cfg.owner}/${cfg.repo}/contents/${enc(path)}?ref=${cfg.branch}`, null,
      { Accept: 'application/vnd.github.raw+json' });
    return URL.createObjectURL(await r.blob());
  })();
  imageCache.set(path, p);
  return p;
}

export const repoUrl = (path = '') => `https://github.com/${cfg.owner}/${cfg.repo}${path ? `/blob/${cfg.branch}/${path}` : ''}`;
export const editUrl = (path) => `https://github.com/${cfg.owner}/${cfg.repo}/edit/${cfg.branch}/${path}`;
