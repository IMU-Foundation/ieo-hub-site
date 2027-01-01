// Markdown collections: agent handoffs (personal + shared folders) and meeting notes.
import { html, useState, useMemo } from '../vendor/preact-htm.js?v=3a00a0c-1798772229';
import cfg from '../config.js?v=3a00a0c-1798772229';
import { hub, saveDoc, deleteItem, getMe, today, slugify, stringifyFrontMatter, editUrl, repoUrl } from '../store.js?v=3a00a0c-1798772229';
import { Icon, Avatar, fmtDate, ago, Md, MdEditor, Modal, Confirm, Empty, IdChip, personName, copyText, Menu, Select } from '../ui.js?v=3a00a0c-1798772229';
import { toast } from '../store.js?v=3a00a0c-1798772229';

const HANDOFF_TEMPLATE = `## Summary
One paragraph: what this session was about and where it ended.

## Done
-

## Results
| Experiment | Result | Notes |
|---|---|---|
|  |  |  |

## Open problems
-

## Next steps
1.

## Pointers
- Paths, job ids, commands:
`;
const STATUS_TEMPLATE = `## Current focus
-

## Latest results
-

## Decisions
-

## Blockers / need from others
-

## Next
-
`;
const MEETING_TEMPLATE = `## Agenda
1.

## Notes
-

## Decisions
-

## Action items
- [ ] @who: what (by when)
`;

const docRoute = (d) => `#/${d.root}/${d.path.split('/').slice(1).join('/')}`;
const docDate = (d) => d.meta.date || (d.name.match(/^\d{4}-\d{2}-\d{2}/) || [''])[0];
const docTitle = (d) => d.meta.title || d.name.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-?/, '').replace(/[-_]/g, ' ') || d.name;

function prompts(me) {
  const id = me?.id || '<your-id>';
  const repo = `https://github.com/${cfg.owner}/${cfg.repo}.git`;
  return [
    { title: 'Load the team context', icon: 'sparkles', hint: 'Paste at the start of a session.',
      text: `Read the IEO team context before we start.
1. Update the hub: git clone ${repo} ~/${cfg.repo}  (or: git -C ~/${cfg.repo} pull --rebase)
2. Follow ~/${cfg.repo}/AGENTS.md section 1: read handoffs/shared/BRIEF.md, handoffs/shared/CONVENTIONS.md, every file in handoffs/shared/status/, the rest of handoffs/shared/, and my latest handoff in handoffs/${id}/.
3. Then tell me in a few bullets: what each teammate is doing, results or decisions that affect my work, and what I left open last time.` },
    { title: 'Write my handoff', icon: 'bot', hint: 'Paste at the end of a session.',
      text: `Write my handoff to the IEO hub, following ~/${cfg.repo}/AGENTS.md section 2:
1. Create handoffs/${id}/${today()}-<short-slug>.md with the front matter from AGENTS.md. Include everything my next session needs: what was done, exact paths, job ids and commands, results with numbers, open problems, next steps.
2. Overwrite handoffs/shared/status/${id}.md (at most 60 lines): current focus, latest results with experiment ids, decisions, blockers, what I need from others, next steps.
3. Update the tasks, experiments, directions and decisions under data/ that changed in this session (say which head IEO used in every experiment).
4. Run python3 tools/validate.py, then: git add -A && git commit -m "handoff(${id}): <summary>" && git pull --rebase && git push` },
    { title: 'Make it automatic', icon: 'lightbulb', hint: "Add once to your project's CLAUDE.md / AGENTS.md.",
      text: `## IEO team hub
- At the start of every session, run \`git -C ~/${cfg.repo} pull --rebase\` and read the team context as described in ~/${cfg.repo}/AGENTS.md section 1 (my id: ${id}).
- When I say "handoff", or before a long session ends, follow ~/${cfg.repo}/AGENTS.md section 2.` },
  ];
}

export function Docs({ s, route, page, Topbar }) {
  const { db } = s;
  const root = page; // 'handoffs' | 'meetings'
  const me = getMe();
  const rest = route.parts.slice(1).join('/');
  const docs = db.docs.filter((d) => d.root === root);
  const current = rest.endsWith('.md') ? docs.find((d) => d.path === `${root}/${rest}`) : null;
  const folder = !current && rest ? rest : null;
  const [editor, setEditor] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [collapsed, setCollapsed] = useState({});

  const groups = useMemo(() => {
    if (root === 'meetings') return [{ key: '', label: 'Meetings', docs: docs.sort((a, b) => String(docDate(b)).localeCompare(String(docDate(a)))) }];
    const by = {};
    for (const d of docs) { const top = d.folder.split('/')[0] || ''; (by[top] = by[top] || []).push(d); }
    const people = [...new Set([...db.people.map((p) => p.id), ...Object.keys(by).filter((k) => k && k !== 'shared')])];
    const sortDocs = (arr) => arr.sort((a, b) => (a.name === 'README.md' ? -1 : b.name === 'README.md' ? 1 : 0) || String(docDate(b)).localeCompare(String(docDate(a))) || a.path.localeCompare(b.path));
    const shared = by.shared || [];
    const sub = (f) => shared.filter((d) => d.folder === f);
    return [
      { key: 'shared', label: 'Shared — everyone reads', icon: 'users', docs: [...sub('shared').sort((a, b) => ['BRIEF.md', 'CONVENTIONS.md', 'README.md'].indexOf(b.name) - ['BRIEF.md', 'CONVENTIONS.md', 'README.md'].indexOf(a.name))] },
      { key: 'shared/status', label: 'Team status', icon: 'activity', docs: sub('shared/status').sort((a, b) => String(docDate(b)).localeCompare(String(docDate(a)))) },
      ...[...new Set(shared.map((d) => d.folder))].filter((f) => f !== 'shared' && f !== 'shared/status').map((f) => ({ key: f, label: f.replace(/^shared\//, 'Shared / '), icon: 'folder', docs: sub(f) })),
      ...people.map((p) => ({ key: p, label: personName(p), person: p, docs: sortDocs(by[p] || []) })),
    ];
  }, [docs, db.people, root]);

  const newHandoff = () => setEditor({ path: null, meta: { title: '', author: me?.id || '', date: today(), agent: '', tags: [] }, body: HANDOFF_TEMPLATE, kind: 'handoff' });
  const editStatus = () => {
    const id = me?.id; if (!id) return toast('Pick who you are first (banner at the top).', 'error');
    const ex = docs.find((d) => d.path === `handoffs/shared/status/${id}.md`);
    setEditor(ex ? { path: ex.path, meta: { ...ex.meta, date: today() }, body: ex.body, kind: 'status' }
      : { path: `handoffs/shared/status/${id}.md`, meta: { title: `${personName(id)}: current status`, author: id, date: today(), tags: [] }, body: STATUS_TEMPLATE, kind: 'status', isNew: true });
  };
  const newMeeting = () => setEditor({ path: null, meta: { title: '', author: me?.id || '', date: today(), attendees: [], tags: [] }, body: MEETING_TEMPLATE, kind: 'meeting' });

  const crumbs = [{ label: root === 'meetings' ? 'Meetings' : 'Agent handoffs', href: `#/${root}` }, ...(current ? [{ label: docTitle(current) }] : folder ? [{ label: folder }] : [])];
  const actions = root === 'meetings'
    ? html`<button class="btn sm primary" onClick=${newMeeting}><${Icon} name="plus" size=${14} />New meeting notes</button>`
    : html`<button class="btn sm" onClick=${editStatus}><${Icon} name="activity" size=${14} />Update my status</button>
       <button class="btn sm primary" onClick=${newHandoff}><${Icon} name="plus" size=${14} />New handoff</button>`;

  return html`
  <${Topbar} crumbs=${crumbs} actions=${actions} />
  <div class="page">
    <div class="docs">
      <nav class="card tree">${groups.map((g) => html`
        <div class="grp" onClick=${() => setCollapsed({ ...collapsed, [g.key]: !collapsed[g.key] })}>
          <${Icon} name=${collapsed[g.key] ? 'right' : 'down'} size=${13} />
          ${g.person ? html`<${Avatar} id=${g.person} size=${18} />` : html`<${Icon} name=${g.icon || 'folder'} size=${14} />`}
          <span class="ellipsis">${g.label}</span><span class="n">${g.docs.length}</span></div>
        ${collapsed[g.key] ? null : g.docs.length ? g.docs.map((d) => html`<a href=${docRoute(d)} class=${current?.path === d.path ? 'active' : ''} title=${d.path}>
            ${g.key === 'shared/status' ? html`<${Avatar} id=${d.meta.author || d.name.replace(/\.md$/, '')} size=${16} />` : html`<${Icon} name="file" size=${13} />`}
            <span class="ellipsis">${g.key === 'shared/status' ? personName(d.meta.author || d.name.replace(/\.md$/, '')) : docTitle(d)}</span>
            ${docDate(d) ? html`<span class="d">${fmtDate(docDate(d), { month: 'short', day: 'numeric' })}</span>` : null}</a>`)
          : html`<div class="muted small" style="padding:2px 8px 6px 28px">empty</div>`}`)}</nav>
      <div style="min-width:0">
        ${current ? html`<${DocView} d=${current} onEdit=${() => setEditor({ path: current.path, meta: { ...current.meta }, body: current.body, kind: root === 'meetings' ? 'meeting' : 'handoff' })}
            onDelete=${() => setConfirm(current)} />`
          : root === 'handoffs' ? html`<${HandoffHome} s=${s} me=${me} groups=${groups} onStatus=${editStatus} />`
          : html`<div class="card">${docs.length ? html`<div class="list">${groups[0].docs.map((d) => html`<a class="list-item link" href=${docRoute(d)} style="color:inherit;text-decoration:none">
              <${Icon} name="calendar" /><span class="title grow">${docTitle(d)}</span><span class="muted small">${fmtDate(docDate(d))}</span></a>`)}</div>`
            : html`<${Empty} icon="calendar" title="No meeting notes yet" action=${html`<button class="btn primary" onClick=${newMeeting}>Write the first one</button>`} />`}</div>`}
      </div>
    </div>
  </div>
  ${editor ? html`<${DocEditor} init=${editor} root=${root} onClose=${() => setEditor(null)} />` : null}
  ${confirm ? html`<${Confirm} text=${`Delete ${confirm.path}?`} onClose=${() => setConfirm(null)}
    onYes=${async () => { await deleteItem(confirm, `${root}: delete ${confirm.name}`); location.hash = `#/${root}`; }} />` : null}`;
}

function HandoffHome({ s, me, groups, onStatus }) {
  const ps = prompts(me);
  const status = groups.find((g) => g.key === 'shared/status')?.docs || [];
  const recent = s.db.docs.filter((d) => d.root === 'handoffs' && !d.folder.startsWith('shared') && d.name !== 'README.md')
    .sort((a, b) => String(docDate(b)).localeCompare(String(docDate(a)))).slice(0, 8);
  return html`
    <div class="card pad" style="margin-bottom:16px">
      <div class="row" style="align-items:flex-start;gap:14px">
        <div class="icbox" style="background:var(--accent-soft);color:var(--accent-text)"><${Icon} name="bot" size=${22} /></div>
        <div class="grow"><b style="font-size:16px">How agent handoffs work</b>
          <div style="color:var(--text-2);margin-top:4px">Each teammate's agent writes a detailed handoff into their <b>personal folder</b> at the end of a session,
            and a short summary into <span class="mono">${"shared/status/<id>.md"}</span>. At the start of a session, your agent reads the <b>shared folder</b>,
            so it knows what everyone else is doing. Copy a prompt below, or add the third one to your CLAUDE.md so it happens automatically.</div></div></div></div>
    <div class="prompt-box" style="grid-template-columns:repeat(3,minmax(0,1fr))">${ps.map((p) => html`<div class="card prompt">
      <div class="row"><${Icon} name=${p.icon} /><b>${p.title}</b><span class="spacer"></span>
        <button class="btn sm" onClick=${async () => { await copyText(p.text); toast('Copied to clipboard'); }}><${Icon} name="copy" size=${13} />Copy</button></div>
      <div class="muted small">${p.hint}</div><pre>${p.text}</pre></div>`)}</div>
    ${!me ? html`<div class="banner info" style="border-radius:var(--radius);margin-bottom:16px"><${Icon} name="users" />Pick who you are (banner at the top) so the prompts use your folder name.</div>` : null}

    <div class="section"><h2>Team status <span class="spacer"></span><button class="btn sm" onClick=${onStatus}><${Icon} name="pencil" size=${13} />Update mine</button></h2>
      ${status.length ? html`<div class="team-status">${status.map((d) => {
        const id = d.meta.author || d.name.replace(/\.md$/, '');
        return html`<a class="card link pad col" style="gap:8px;color:inherit;text-decoration:none" href=${docRoute(d)}>
          <div class="row"><${Avatar} id=${id} size=${30} /><div class="grow"><b>${personName(id)}</b><div class="muted small">updated ${ago(docDate(d))}</div></div></div>
          <div style="max-height:170px;overflow:hidden;-webkit-mask-image:linear-gradient(#000 70%,transparent)"><${Md} text=${d.body} compact /></div></a>`; })}</div>`
        : html`<div class="card"><${Empty} icon="activity" title="No status files yet" text="They appear here once agents write handoffs/shared/status/<id>.md." /></div>`}</div>

    <div class="section"><h2>Recent personal handoffs</h2><div class="card">${recent.length ? html`<div class="list">${recent.map((d) => html`
      <a class="list-item link" href=${docRoute(d)} style="color:inherit;text-decoration:none"><${Avatar} id=${d.meta.author || d.folder} size=${22} />
        <span class="title ellipsis grow">${docTitle(d)}</span>${(d.meta.tags || []).slice(0, 3).map((t) => html`<span class="tag">#${t}</span>`)}
        <span class="muted small nowrap">${fmtDate(docDate(d))}</span></a>`)}</div>` : html`<${Empty} icon="file" title="No handoffs yet" />`}</div></div>`;
}

function DocView({ d, onEdit, onDelete }) {
  const m = d.meta;
  const refs = [...(Array.isArray(m.tasks) ? m.tasks : []), ...(Array.isArray(m.experiments) ? m.experiments : [])];
  return html`<article class="card doc">
    <div class="doc-meta"><h1>${docTitle(d)}</h1>
      ${m.author ? html`<span class="row small"><${Avatar} id=${m.author} size=${20} /><b>${personName(m.author)}</b></span>` : null}
      ${docDate(d) ? html`<span class="muted small">${fmtDate(docDate(d), { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' })}</span>` : null}
      ${m.agent ? html`<span class="pill sm violet"><${Icon} name="bot" size=${11} />${m.agent}</span>` : null}
      ${(Array.isArray(m.attendees) ? m.attendees : []).map((a) => html`<${Avatar} id=${a} size=${20} />`)}
      ${(Array.isArray(m.tags) ? m.tags : []).map((t) => html`<span class="tag">#${t}</span>`)}
      ${refs.map((r) => html`<${IdChip} id=${r} />`)}
      <span class="spacer"></span>
      <button class="btn sm" onClick=${onEdit}><${Icon} name="pencil" size=${13} />Edit</button>
      <${Menu} items=${[{ label: 'Copy path', icon: 'copy', onClick: async () => { await copyText(d.path); toast('Path copied'); } },
        { label: 'Open on GitHub', icon: 'external', onClick: () => window.open(repoUrl(d.path), '_blank') },
        { label: 'Delete', icon: 'trash', danger: true, onClick: onDelete }]}><button class="btn sm icon"><${Icon} name="more" /></button></${Menu}></div>
    <${Md} text=${d.body} />
    <div class="muted small" style="margin-top:22px;border-top:1px solid var(--border);padding-top:10px">${d.path}</div>
  </article>`;
}

function DocEditor({ init, root, onClose }) {
  const { db } = hub.state;
  const me = getMe();
  const [meta, setMeta] = useState({ ...init.meta, tags: Array.isArray(init.meta.tags) ? init.meta.tags.join(', ') : init.meta.tags || '',
    attendees: Array.isArray(init.meta.attendees) ? init.meta.attendees : [] });
  const [body, setBody] = useState(init.body || '');
  const [busy, setBusy] = useState(false);
  const up = (k) => (v) => setMeta({ ...meta, [k]: v });
  const isNew = !init.path || init.isNew;
  const path = init.path || (root === 'meetings'
    ? `meetings/${meta.date || today()}-${slugify(meta.title)}.md`
    : `handoffs/${meta.author || me?.id || 'unknown'}/${meta.date || today()}-${slugify(meta.title)}.md`);
  const submit = async () => {
    setBusy(true);
    try {
      const m = { ...meta, tags: meta.tags.split(',').map((x) => x.trim()).filter(Boolean) };
      if (root !== 'meetings') delete m.attendees;
      const text = stringifyFrontMatter(m, body);
      if (isNew && !init.isNew && hub.state.files.has(path)) throw new Error(`${path} already exists — change the title`);
      await saveDoc(path, text, `${root}: ${isNew ? 'add' : 'update'} ${path.split('/').slice(1).join('/')}`);
      onClose(); location.hash = `#/${root}/${path.split('/').slice(1).join('/')}`;
    } catch (e) { /* toast already shown */ } finally { setBusy(false); }
  };
  return html`<${Modal} wide title=${init.kind === 'status' ? 'My status (shared with the team)' : isNew ? (root === 'meetings' ? 'New meeting notes' : 'New handoff') : 'Edit'} onClose=${onClose}
    footer=${html`<span class="muted small mono" style="margin-right:auto">${path}</span><button class="btn" onClick=${onClose}>Cancel</button>
      <button class="btn primary" disabled=${!String(meta.title || '').trim() || busy} onClick=${submit}>${busy ? 'Saving…' : 'Save'}</button>`}>
    <div class="form-grid">
      <div class="field full"><label>Title</label><input class="input" value=${meta.title} onInput=${(e) => up('title')(e.target.value)}
        placeholder=${root === 'meetings' ? 'Weekly sync' : 'e.g. Arch study wrap-up, FK vs neutral'} /></div>
      <div class="field"><label>${root === 'meetings' ? 'Note taker' : 'Author'}</label><${Select} value=${meta.author} onChange=${up('author')} placeholder="—"
        options=${db.people.map((p) => ({ id: p.id, label: p.name }))} /></div>
      <div class="field"><label>Date</label><input class="input" type="date" value=${meta.date} onInput=${(e) => up('date')(e.target.value)} /></div>
      ${root === 'meetings' ? html`<div class="field full"><label>Attendees</label><div class="row wrap" style="gap:6px">${db.people.map((p) => html`<button type="button"
        class=${`pill link ${meta.attendees.includes(p.id) ? 'accent' : 'outline'}`} style="cursor:pointer;border:1px solid var(--border)"
        onClick=${() => up('attendees')(meta.attendees.includes(p.id) ? meta.attendees.filter((x) => x !== p.id) : [...meta.attendees, p.id])}>${p.name}</button>`)}</div></div>`
        : html`<div class="field"><label>Agent (optional)</label><input class="input" value=${meta.agent || ''} onInput=${(e) => up('agent')(e.target.value)} placeholder="claude-code" /></div>`}
      <div class="field"><label>Tags</label><input class="input" value=${meta.tags} onInput=${(e) => up('tags')(e.target.value)} placeholder="architecture, sim" /></div>
      <div class="field full"><label>Body</label><${MdEditor} value=${body} onInput=${setBody} rows=${16} /></div>
    </div></${Modal}>`;
}
