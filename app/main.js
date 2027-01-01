// App shell: routing, sidebar, top bar, command palette, sign-in.
import { html, render, useState, useEffect, useMemo, useRef } from './vendor/preact-htm.js?v=3a00a0c-1798772229';
import cfg from './config.js?v=3a00a0c-1798772229';
import { hub, boot, signIn, signOut, refresh, getMe, setMe, updateItem, applyTheme, theme, oauthEnabled, startOAuth } from './store.js?v=3a00a0c-1798772229';
import { Icon, Avatar, Toasts, ago, TASK_STATUS } from './ui.js?v=3a00a0c-1798772229';
import { Overview } from './views/overview.js?v=3a00a0c-1798772229';
import { Tasks } from './views/tasks.js?v=3a00a0c-1798772229';
import { Experiments } from './views/experiments.js?v=3a00a0c-1798772229';
import { Directions } from './views/directions.js?v=3a00a0c-1798772229';
import { Decisions } from './views/decisions.js?v=3a00a0c-1798772229';
import { Docs } from './views/docs.js?v=3a00a0c-1798772229';
import { Roadmap } from './views/roadmap.js?v=3a00a0c-1798772229';
import { Team, PersonEditor } from './views/team.js?v=3a00a0c-1798772229';
import { Resources } from './views/resources.js?v=3a00a0c-1798772229';

function useHub() {
  const [, tick] = useState(0);
  useEffect(() => { const off = hub.subscribe(() => tick((x) => x + 1)); tick((x) => x + 1); return off; }, []);
  return hub.state;
}
function parseHash() {
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  const [p, q] = h.split('?');
  return { parts: p.split('/').filter(Boolean), query: new URLSearchParams(q || '') };
}
function useRoute() {
  const [r, setR] = useState(parseHash());
  useEffect(() => {
    const f = () => { setR(parseHash()); };
    addEventListener('hashchange', f); return () => removeEventListener('hashchange', f);
  }, []);
  return r;
}

const NAV = [
  { section: 'Work' },
  { id: 'overview', label: 'Overview', icon: 'overview' },
  { id: 'tasks', label: 'Tasks', icon: 'tasks', count: (db) => db.tasks.filter((t) => t.status !== 'done').length },
  { id: 'roadmap', label: 'Roadmap', icon: 'flag', count: (db) => db.milestones.filter((m) => m.status !== 'done').length },
  { section: 'Research' },
  { id: 'experiments', label: 'Experiments', icon: 'flask', count: (db) => db.experiments.length },
  { id: 'directions', label: 'Directions', icon: 'compass', count: (db) => db.directions.length },
  { id: 'decisions', label: 'Decisions', icon: 'branch', count: (db) => db.decisions.length },
  { section: 'Team' },
  { id: 'handoffs', label: 'Agent handoffs', icon: 'bot', count: (db) => db.docs.filter((d) => d.root === 'handoffs').length },
  { id: 'meetings', label: 'Meetings', icon: 'calendar', count: (db) => db.docs.filter((d) => d.root === 'meetings').length },
  { id: 'team', label: 'People', icon: 'users', count: (db) => db.people.length },
  { id: 'resources', label: 'Resources', icon: 'link', count: (db) => db.resources.length },
];

function Sidebar({ page, s, onSearch }) {
  const me = getMe();
  const dark = theme() === 'dark';
  return html`<nav class="sidebar">
    <div class="brand"><div class="brand-mark"><${Icon} name="logo" size=${19} stroke=${2.2} /></div>
      <div><div class="brand-name">${cfg.title}</div><div class="brand-sub">${cfg.subtitle}</div></div></div>
    <button class="search-btn" onClick=${onSearch}><${Icon} name="search" /> Search<span class="kbd">⌘K</span></button>
    <div class="nav">
      ${NAV.map((n) => n.section
        ? html`<div class="nav-section">${n.section}</div>`
        : html`<a href=${`#/${n.id}`} class=${page === n.id ? 'active' : ''}><${Icon} name=${n.icon} />${n.label}
            ${n.count ? html`<span class="count">${n.count(s.db) || ''}</span>` : null}</a>`)}
    </div>
    <div class="sidebar-foot">
      ${s.user ? html`<span class="avatar" style="width:28px;height:28px"><img src=${s.user.avatar_url} alt="" /></span>`
        : me ? html`<${Avatar} person=${me} size=${28} />` : html`<span class="avatar" style="width:28px;height:28px;background:var(--gray)">?</span>`}
      <div class="who"><b class="ellipsis">${me?.name || s.user?.login || 'Local preview'}</b>
        <span class="muted small ellipsis">${s.user ? '@' + s.user.login : 'not signed in'}</span></div>
      <button class="btn ghost icon sm" title=${dark ? 'Light mode' : 'Dark mode'} onClick=${() => applyTheme(dark ? 'light' : 'dark')}>
        <${Icon} name=${dark ? 'sun' : 'moon'} /></button>
      ${s.mode === 'github' ? html`<button class="btn ghost icon sm" title="Sign out" onClick=${signOut}><${Icon} name="logout" /></button>` : null}
    </div></nav>`;
}

function Topbar({ crumbs, s, actions }) {
  return html`<header class="topbar">
    <div class="crumbs">${crumbs.map((c, i) => html`${i ? html`<${Icon} name="right" size=${14} />` : null}
      ${c.href ? html`<a href=${c.href}>${c.label}</a>` : html`<b class="ellipsis">${c.label}</b>`}`)}</div>
    <span class="spacer"></span>
    ${actions}
    <span class="sync" title=${s.syncedAt ? 'Synced ' + s.syncedAt.toLocaleTimeString() : ''}>
      <span class=${`dot ${s.busy ? 'busy' : s.mode === 'github' ? '' : 'off'}`}></span>
      ${s.busy ? 'Saving…' : s.mode === 'github' ? (s.stale ? 'Syncing…' : `Synced ${ago(s.syncedAt)}`) : 'Local preview'}</span>
    ${s.mode === 'github' ? html`<button class="btn ghost icon sm" title="Refresh" onClick=${refresh}><${Icon} name="refresh" /></button>` : null}
  </header>`;
}

// ---------------------------------------------------------------- command palette
function Palette({ onClose }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const db = hub.state.db;
  const all = useMemo(() => [
    ...NAV.filter((n) => n.id).map((n) => ({ kind: 'Page', title: n.label, href: `#/${n.id}`, text: n.label })),
    ...db.tasks.map((t) => ({ kind: 'Task', id: t.id, title: t.title, href: `#/tasks/${t.id}`, text: `${t.id} ${t.title} ${t.description || ''}` })),
    ...db.experiments.map((e) => ({ kind: 'Experiment', id: e.id, title: e.title, href: `#/experiments/${e.id}`, text: `${e.id} ${e.title} ${e.conclusion || ''} ${(e.tags || []).join(' ')} ${e.head || ''}` })),
    ...db.directions.map((d) => ({ kind: 'Direction', title: d.title, href: `#/directions/${d.id}`, text: `${d.title} ${d.question || ''} ${(d.variants || []).map((v) => v.name).join(' ')}` })),
    ...db.directions.flatMap((d) => (d.variants || []).map((v) => ({ kind: 'Variant', title: `${v.name}`, sub: d.title, href: `#/directions/${d.id}`, text: `${v.name} ${v.summary || ''} ${v.result || ''}` }))),
    ...db.decisions.map((x) => ({ kind: 'Decision', id: x.id, title: x.title, href: `#/decisions?focus=${x.id}`, text: `${x.id} ${x.title} ${x.decision || ''}` })),
    ...db.docs.map((d) => ({ kind: d.root === 'meetings' ? 'Meeting' : 'Handoff', title: d.meta.title || d.name, sub: d.folder, href: `#/${d.root}/${d.path.split('/').slice(1).join('/')}`, text: `${d.meta.title || ''} ${d.path} ${d.body.slice(0, 4000)}` })),
    ...db.people.map((p) => ({ kind: 'Person', title: p.name || p.id, href: `#/team`, text: `${p.name} ${p.id} ${p.role || ''}` })),
    ...db.resources.map((r) => ({ kind: 'Resource', title: r.title, href: r.url, ext: true, text: `${r.title} ${r.note || ''} ${r.category || ''}` })),
  ], [db]);
  const res = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const scored = all.map((x) => {
      const t = x.text.toLowerCase(); const ti = x.title.toLowerCase();
      if (!terms.every((w) => t.includes(w))) return null;
      return { x, s: terms.reduce((a, w) => a + (ti.includes(w) ? 3 : 1) + (ti.startsWith(w) ? 2 : 0), 0) };
    }).filter(Boolean);
    scored.sort((a, b) => b.s - a.s);
    return scored.slice(0, 40).map((r) => r.x);
  }, [q, all]);
  const go = (x) => { if (!x) return; if (x.ext) window.open(x.href, '_blank'); else location.hash = x.href; onClose(); };
  const ref = useRef();
  useEffect(() => ref.current?.focus(), []);
  return html`<div class="overlay" onMouseDown=${(e) => e.target === e.currentTarget && onClose()}>
    <div class="palette">
      <input ref=${ref} placeholder="Search tasks, experiments, directions, handoffs…" value=${q}
        onInput=${(e) => { setQ(e.target.value); setSel(0); }}
        onKeyDown=${(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setSel(Math.min(sel + 1, res.length - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(Math.max(sel - 1, 0)); }
          else if (e.key === 'Enter') go(res[sel]);
          else if (e.key === 'Escape') onClose();
        }} />
      <div class="res">${res.length ? res.map((x, i) => html`<div class=${`it ${i === sel ? 'sel' : ''}`} onMouseEnter=${() => setSel(i)} onClick=${() => go(x)}>
          <span class="k">${x.kind}</span>${x.id ? html`<span class="idchip">${x.id}</span>` : null}
          <span class="ellipsis grow">${x.title}</span>${x.sub ? html`<span class="muted small ellipsis" style="max-width:180px">${x.sub}</span>` : null}</div>`)
        : html`<div class="empty" style="padding:24px">No matches</div>`}</div>
    </div></div>`;
}

// ---------------------------------------------------------------- sign in
function SignIn({ s }) {
  const [tok, setTok] = useState('');
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const repo = `${cfg.owner}/${cfg.repo}`;
  return html`<div class="signin">
    <div class="signin-art">
      <div class="row" style="gap:12px"><div class="brand-mark" style="width:40px;height:40px;background:rgba(255,255,255,.16)"><${Icon} name="logo" size=${22} /></div>
        <b style="font-size:17px">${cfg.title}</b></div>
      <div><h1>One place to run the IEO project.</h1>
        <p>Tasks, experiment results, what we have tried in every research direction, decisions, and the agent handoffs that keep everyone's AI assistant in sync.</p></div>
      <div class="feat">
        <div><b>Tasks & roadmap</b>Kanban board, owners, deadlines, milestones.</div>
        <div><b>Experiment log</b>Every run with setup, result tables and conclusions.</div>
        <div><b>Exploration map</b>Architectures, heads, data mixes: tried, kept, rejected.</div>
        <div><b>Agent handoffs</b>Personal and shared folders your agent reads.</div>
      </div></div>
    <div class="signin-form">${oauthEnabled && !showToken ? html`<div class="box">
      <div><h2>Welcome</h2><p class="muted" style="margin:6px 0 0">Sign in with the GitHub account that has access to${' '}
        <a href=${`https://github.com/${repo}`} target="_blank">${repo}</a>. Your edits become commits under your name.</p></div>
      <button class="btn primary gh-btn" onClick=${() => startOAuth(remember)}><${Icon} name="github" size=${18} /> Sign in with GitHub</button>
      <label class="row small" style="color:var(--text-2)"><input type="checkbox" class="check" checked=${remember} onChange=${(e) => setRemember(e.target.checked)} />
        Keep me signed in on this device</label>
      ${s.error ? html`<div class="err">${s.error}</div>` : null}
      <p class="muted small" style="margin:0">No access yet? Ask a project lead to add your GitHub account to the repository.
        · <a href="#" onClick=${(e) => { e.preventDefault(); setShowToken(true); }}>Use a personal access token instead</a></p>
    </div>` : html`<form class="box" onSubmit=${async (e) => { e.preventDefault(); setBusy(true); await signIn(tok, remember); setBusy(false); }}>
      <div><h2>Sign in with a token</h2><p class="muted" style="margin:6px 0 0">The hub lives in the private repository <a href=${`https://github.com/${repo}`} target="_blank">${repo}</a>.
        Your edits become commits under your GitHub account.</p></div>
      <ol class="steps">
        <li>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank">GitHub → Fine-grained token</a>.</li>
        <li>Resource owner: <b>${cfg.owner}</b>. Repository access: only <b>${cfg.repo}</b>.</li>
        <li>Permissions → Repository permissions → <b>Add permissions</b> → <b>Contents</b>, set access to <b>Read and write</b>. Generate and copy.</li>
      </ol>
      <div class="field"><label>Personal access token</label>
        <input class="input" type="password" autocomplete="off" placeholder="github_pat_…" value=${tok} onInput=${(e) => setTok(e.target.value)} /></div>
      <label class="row small" style="color:var(--text-2)"><input type="checkbox" class="check" checked=${remember} onChange=${(e) => setRemember(e.target.checked)} />
        Remember on this device</label>
      ${s.error ? html`<div class="err">${s.error}</div>` : null}
      <button class="btn primary" style="height:38px" disabled=${!tok.trim() || busy}>${busy ? 'Checking…' : 'Continue'}</button>
      <p class="muted small" style="margin:0">The token stays in this browser only and is sent only to api.github.com.
        ${oauthEnabled ? html`<a href="#" onClick=${(e) => { e.preventDefault(); setShowToken(false); }}>← Back to Sign in with GitHub</a>` : 'A classic token with the repo scope also works.'}</p>
    </form>`}</div></div>`;
}

function PickMe({ s }) {
  const [adding, setAdding] = useState(false);
  if (getMe() || s.mode === 'local' && !s.db.people.length) return null;
  const login = s.user?.login;
  const free = s.db.people.filter((p) => !p.github);
  const pick = async (p) => {
    setMe(p.id);
    if (login && !p.github) await updateItem(p, (o) => { o.github = login; }, `people: link ${p.id} to @${login}`, 'Linked to your GitHub account');
  };
  return html`<div class="banner info"><${Icon} name="users" />
    ${login ? html`Signed in as <b>@${login}</b>, but not on the team list yet.` : 'Which teammate are you?'}
    ${free.length ? html`<span class="muted small">This is me:</span>` : null}
    ${free.map((p) => html`<button class="btn sm" onClick=${() => pick(p)}><${Avatar} person=${p} size=${18} /> ${p.name}</button>`)}
    ${login ? html`<button class="btn sm primary" onClick=${() => setAdding(true)}><${Icon} name="plus" /> Add me to the team</button>` : null}
    ${adding ? html`<${PersonEditor} p=${{}} onClose=${() => setAdding(false)} />` : null}</div>`;
}

// ---------------------------------------------------------------- app
const VIEWS = {
  overview: Overview, tasks: Tasks, roadmap: Roadmap, experiments: Experiments, directions: Directions,
  decisions: Decisions, handoffs: Docs, meetings: Docs, team: Team, resources: Resources,
};
function App() {
  const s = useHub();
  const route = useRoute();
  const [palette, setPalette] = useState(false);
  useEffect(() => {
    const k = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); } };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, []);
  if (s.phase === 'boot' || s.phase === 'loading') return html`<div class="loading"><div><div class="spinner"></div>Loading the hub…</div></div>`;
  if (s.phase === 'signin' || (s.phase === 'error' && !s.db.tasks.length && s.mode !== 'local')) return html`<${SignIn} s=${s} /><${Toasts} />`;
  const page = VIEWS[route.parts[0]] ? route.parts[0] : 'overview';
  const View = VIEWS[page];
  return html`<div class="shell">
    <${Sidebar} page=${page} s=${s} onSearch=${() => setPalette(true)} />
    <main class="main">
      ${s.mode === 'local' ? html`<div class="banner"><${Icon} name="alert" /> Local preview from a snapshot: edits stay in this tab and are not saved to GitHub.</div>` : null}
      ${s.errors.length ? html`<div class="banner"><${Icon} name="alert" /> ${s.errors.length} file(s) could not be read: ${s.errors.map((e) => e.path).join(', ')}</div>` : null}
      <${PickMe} s=${s} />
      <${View} key=${page} route=${route} page=${page} s=${s} Topbar=${(p) => html`<${Topbar} s=${s} ...${p} />`} />
    </main>
    ${palette ? html`<${Palette} onClose=${() => setPalette(false)} />` : null}
    <${Toasts} />
  </div>`;
}

render(html`<${App} />`, document.getElementById('app'));
boot();
