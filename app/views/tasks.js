import { html, useState, useEffect, useMemo } from '../vendor/preact-htm.js?v=fc9f836-1798772445';
import { hub, updateItem, createItem, deleteItem, getMe, today, nowIso, find, editUrl } from '../store.js?v=fc9f836-1798772445';
import { Icon, Avatar, Avatars, StatusPill, TASK_STATUS, PRIORITIES, fmtDate, ago, daysUntil, Md, MdEditor, Drawer, Modal, Confirm,
  PeoplePicker, Select, Empty, IdChip, DirChip, personName, Menu, AREAS, AreaChip, areaOf, vocab } from '../ui.js?v=fc9f836-1798772445';

const sortTasks = (a, b) => (a.priority || 'P9').localeCompare(b.priority || 'P9')
  || String(a.due || '9999').localeCompare(String(b.due || '9999')) || String(a.id).localeCompare(String(b.id));

const SORTS = [{ id: 'due', label: 'Sort: due date' }, { id: 'start', label: 'Sort: start date' }, { id: 'priority', label: 'Sort: priority' }];
const dkey = (t, k) => String(t[k] || t.due || t.start || '9999');
const sorter = (by) => by === 'priority' ? sortTasks
  : (a, b) => dkey(a, by).localeCompare(dkey(b, by)) || dkey(a, by === 'due' ? 'start' : 'due').localeCompare(dkey(b, by === 'due' ? 'start' : 'due')) || sortTasks(a, b);

export function Tasks({ s, route, Topbar }) {
  const { db } = s;
  const q0 = route.query;
  const [view, setView] = useState(localStorage.getItem('ieohub.taskview') || 'areas');
  const [text, setText] = useState('');
  const [who, setWho] = useState(q0.get('who') || '');
  const [dir, setDir] = useState(q0.get('direction') || '');
  const [ms, setMs] = useState('');
  const [area, setArea] = useState(q0.get('area') || '');
  const [showDone, setShowDone] = useState(true);
  const [creating, setCreating] = useState(q0.get('new') ? { status: 'todo' } : null);
  const [dragId, setDragId] = useState(null);
  const [over, setOver] = useState(null);
  const openId = route.parts[1];
  const me = getMe();
  const [sortBy, setSortBy] = useState(localStorage.getItem('ieohub.tasksort') || 'due');
  useEffect(() => localStorage.setItem('ieohub.taskview', view), [view]);
  useEffect(() => localStorage.setItem('ieohub.tasksort', sortBy), [sortBy]);
  const cmp = sorter(sortBy);

  const filtered = useMemo(() => db.tasks.filter((t) => {
    if (who === '__me' ? !(t.assignees || []).includes(me?.id) : who === '__none' ? (t.assignees || []).length : who && !(t.assignees || []).includes(who)) return false;
    if (dir && t.direction !== dir) return false;
    if (ms && t.milestone !== ms) return false;
    if (area && (t.area || '') !== area) return false;
    if (q0.get('status') && t.status !== q0.get('status')) return false;
    if (text) {
      const hay = `${t.id} ${t.title} ${t.description || ''}`.toLowerCase();
      if (!text.toLowerCase().split(/\s+/).every((w) => hay.includes(w))) return false;
    }
    return true;
  }), [db.tasks, who, dir, ms, area, text, q0.get('status'), me?.id]);

  const setStatus = (t, status) => t.status !== status && updateItem(t, (o) => { o.status = status; o.updated = today(); },
    `tasks: ${t.id} → ${status}`, `${t.id} moved to ${TASK_STATUS.find((x) => x.id === status).label}`);
  const open = (id) => { location.hash = `#/tasks/${id}`; };
  const close = () => { location.hash = '#/tasks'; };
  const task = openId && find('tasks', openId);

  const lanes = TASK_STATUS.filter((st) => showDone || st.id !== 'done');
  return html`
  <${Topbar} crumbs=${[{ label: 'Tasks', href: '#/tasks' }, ...(task ? [{ label: task.id }] : [])]} />
  <div class="page">
    <div class="page-head"><div><h1>Tasks</h1><p>${view === 'areas' ? 'Tasks grouped into the four research areas plus paper work. Drag a card to move it to another area.'
      : view === 'people' ? 'Each person\'s tasks in time order. The red line marks today.'
      : 'Who is doing what. Drag cards between columns to change status; click a card to edit.'}</p></div>
      <span class="spacer"></span>
      <div class="seg"><button class=${view === 'areas' ? 'on' : ''} onClick=${() => setView('areas')}><${Icon} name="compass" size=${14} />Areas</button>
        <button class=${view === 'board' ? 'on' : ''} onClick=${() => setView('board')}><${Icon} name="tasks" size=${14} />Status</button>
        <button class=${view === 'people' ? 'on' : ''} onClick=${() => setView('people')}><${Icon} name="users" size=${14} />People</button>
        <button class=${view === 'list' ? 'on' : ''} onClick=${() => setView('list')}><${Icon} name="list" size=${14} />List</button></div>
      <button class="btn primary" onClick=${() => setCreating({ status: 'todo' })}><${Icon} name="plus" />New task</button></div>

    <div class="toolbar">
      <div class="search"><${Icon} name="search" size=${14} /><input class="input sm" placeholder="Filter tasks" value=${text} onInput=${(e) => setText(e.target.value)} /></div>
      <${Select} className="sm" value=${who} onChange=${setWho} placeholder="Everyone"
        options=${[...(me ? [{ id: '__me', label: 'Assigned to me' }] : []), { id: '__none', label: 'Unassigned' }, ...db.people.map((p) => ({ id: p.id, label: p.name || p.id }))]} />
      <${Select} className="sm" value=${area} onChange=${setArea} placeholder="All areas" options=${AREAS.map((a) => ({ id: a.id, label: a.label }))} />
      <${Select} className="sm" value=${dir} onChange=${setDir} placeholder="All directions" options=${db.directions.map((d) => ({ id: d.id, label: d.title }))} />
      <${Select} className="sm" value=${ms} onChange=${setMs} placeholder="All milestones" options=${db.milestones.map((m) => ({ id: m.id, label: m.title }))} />
      <${Select} className="sm" value=${sortBy} onChange=${(v) => setSortBy(v || 'due')} options=${SORTS} />
      <label class="row small" style="color:var(--text-2);margin-left:4px"><input type="checkbox" class="check" checked=${showDone} onChange=${(e) => setShowDone(e.target.checked)} />Show done</label>
      ${q0.get('status') ? html`<a class="pill accent link" href="#/tasks">status: ${q0.get('status')} <${Icon} name="x" size=${12} /></a>` : null}
      <span class="spacer"></span><span class="muted small">${filtered.length} tasks</span>
    </div>

    ${view === 'areas' ? html`<div class="board">${[...AREAS, { id: '', label: 'No area', color: 'var(--gray)', text: 'Pick an area in the task panel.' }].map((ar) => {
      const items = filtered.filter((t) => (showDone || t.status !== 'done') && (t.area || '') === ar.id).sort(cmp);
      if (!ar.id && !items.length) return null;
      return html`<section class=${`lane area-lane ${over === 'a:' + ar.id ? 'over' : ''}`}
        onDragOver=${(e) => { e.preventDefault(); setOver('a:' + ar.id); }} onDragLeave=${(e) => !e.currentTarget.contains(e.relatedTarget) && setOver(null)}
        onDrop=${(e) => { e.preventDefault(); setOver(null); const t = find('tasks', e.dataTransfer.getData('text/plain'));
          if (t && (t.area || '') !== ar.id) updateItem(t, (o) => { o.area = ar.id || undefined; o.updated = today(); }, `tasks: ${t.id} area → ${ar.id || 'none'}`, `${t.id} moved to ${ar.label}`); }}>
        <div class="lane-head"><span class="dot" style=${{ background: ar.color }}></span>${ar.label}<span class="n">${items.length}</span></div>
        <div class="lane-sub">${ar.text}</div>
        <div class="lane-cards">${items.map((t) => html`<${TaskCard} key=${t.id} t=${t} showStatus dragging=${dragId === t.id}
          onOpen=${() => open(t.id)} onDrag=${setDragId} />`)}</div>
      </section>`; })}</div>`
    : view === 'people' ? html`<${PeopleView} db=${db} sortBy=${sortBy} cmp=${cmp} tasks=${filtered.filter((t) => showDone || t.status !== 'done')} who=${who} me=${me} onOpen=${open} />`
    : view === 'board' ? html`<div class="board">${lanes.map((st) => {
      const items = filtered.filter((t) => (t.status || 'backlog') === st.id).sort(cmp);
      return html`<section class=${`lane ${over === st.id ? 'over' : ''}`}
        onDragOver=${(e) => { e.preventDefault(); setOver(st.id); }} onDragLeave=${(e) => !e.currentTarget.contains(e.relatedTarget) && setOver(null)}
        onDrop=${(e) => { e.preventDefault(); setOver(null); const t = find('tasks', e.dataTransfer.getData('text/plain')); if (t) setStatus(t, st.id); }}>
        <div class="lane-head"><span class="dot" style=${{ background: st.color }}></span>${st.label}<span class="n">${items.length}</span></div>
        <div class="lane-cards">${items.map((t) => html`<${TaskCard} key=${t.id} t=${t} dragging=${dragId === t.id}
          onOpen=${() => open(t.id)} onDrag=${setDragId} />`)}</div>
        <button class="btn ghost sm lane-add" onClick=${() => setCreating({ status: st.id })}><${Icon} name="plus" size=${14} />Add</button>
      </section>`; })}</div>`
    : html`<div class="card"><div class="table-wrap"><table class="t">
      <thead><tr><th style="width:80px">ID</th><th>Title</th><th>Status</th><th>Priority</th><th>Area</th><th>Assignees</th><th>Direction</th><th>Start</th><th>Due</th><th>Updated</th></tr></thead>
      <tbody>${filtered.filter((t) => showDone || t.status !== 'done').sort(cmp).map((t) => html`
        <tr class="link" onClick=${() => open(t.id)}><td class="idchip">${t.id}</td><td style="font-weight:550">${t.title}</td>
          <td><${StatusPill} list=${TASK_STATUS} value=${t.status} sm /></td><td><span class=${`prio ${t.priority || 'P3'}`}>${t.priority || 'P3'}</span></td>
          <td><${AreaChip} id=${t.area} short /></td><td><${Avatars} ids=${t.assignees || []} size=${20} /></td><td>${t.direction ? html`<${DirChip} id=${t.direction} />` : null}</td>
          <td class="nowrap muted">${fmtDate(t.start)}</td>
          <td class="nowrap" style=${t.due && t.status !== 'done' && daysUntil(t.due) < 0 ? 'color:var(--red);font-weight:600' : ''}>${fmtDate(t.due)}</td>
          <td class="muted nowrap">${ago(t.updated)}</td></tr>`)}</tbody></table></div>
      ${!filtered.length ? html`<${Empty} icon="tasks" title="No tasks match" />` : null}</div>`}
  </div>
  ${task ? html`<${TaskDrawer} key=${task.id} t=${task} onClose=${close} />` : null}
  ${openId && !task && s.phase === 'ready' ? html`<${Drawer} onClose=${close} head=${html`<b>${openId}</b>`}><${Empty} icon="alert" title="Task not found" /></${Drawer}>` : null}
  ${creating ? html`<${NewTask} init=${creating} onClose=${() => { setCreating(null); if (q0.get('new')) location.hash = '#/tasks'; }} />` : null}`;
}

const PEOPLE_ORDER = ['xiangfei', 'jiting', 'weisonhuang', 'tina'];
const dnum = (d) => (d ? Math.round(new Date(d + 'T00:00:00').getTime() / 86400000) : null);

// One column per person; tasks in temporal order (start, then due), with a "today" divider.
function PeopleView({ db, tasks, who, me, onOpen, sortBy, cmp }) {
  const people = [...db.people].sort((a, b) => ((PEOPLE_ORDER.indexOf(a.id) + 1) || 99) - ((PEOPLE_ORDER.indexOf(b.id) + 1) || 99));
  let cols = [...people.map((p) => ({ p, items: tasks.filter((t) => (t.assignees || []).includes(p.id)) })),
    { p: null, items: tasks.filter((t) => !(t.assignees || []).length) }];
  const pick = who === '__me' ? me?.id : who;
  cols = who === '__none' ? cols.filter((c) => !c.p) : pick ? cols.filter((c) => c.p?.id === pick) : cols.filter((c) => c.p || c.items.length);
  const td = dnum(today());
  // Today line: by start date it splits started vs upcoming; by due date it splits overdue/finished vs still due.
  const key = sortBy === 'due' ? (t) => dnum(t.due) ?? dnum(t.start) ?? 1e9 : (t) => dnum(t.start) ?? (t.due ? dnum(t.due) - 3 : 1e9);
  return html`<div class=${`board people-board ${cols.length === 1 ? 'single' : ''}`}>${cols.map(({ p, items }) => {
    const sorted = [...items].sort(cmp);
    const dated = sorted.filter((t) => t.start || t.due), undated = sorted.filter((t) => !t.start && !t.due);
    const cut = sortBy === 'priority' ? -2 : dated.findIndex((t) => sortBy === 'due' ? key(t) >= td : key(t) > td);
    const now = dated.filter((t) => t.status !== 'done' && key(t) <= td && (dnum(t.due) ?? td) >= td).length;
    const rows = [];
    dated.forEach((t, i) => { if (i === cut) rows.push(html`<div class="ag-today"><span>Today</span></div>`); rows.push(html`<${AgendaItem} key=${t.id} t=${t} td=${td} onOpen=${onOpen} />`); });
    if (cut === -1 && dated.length) rows.push(html`<div class="ag-today"><span>Today</span></div>`);
    return html`<section class="lane">
      <div class="lane-head">${p ? html`<${Avatar} person=${p} size=${22} />` : html`<span class="dot" style="background:var(--gray)"></span>`}
        ${p ? (p.name || p.id) : 'Unassigned'}<span class="n">${items.length}</span><span class="spacer"></span>
        ${now ? html`<span class="pill sm accent">${now} now</span>` : null}</div>
      ${p?.focus ? html`<div class="lane-sub">${p.focus}</div>` : null}
      <div class="agenda">${rows}
        ${undated.length ? html`<div class="ag-group">No dates</div>${undated.map((t) => html`<${AgendaItem} key=${t.id} t=${t} td=${td} onOpen=${onOpen} />`)}` : null}
        ${!items.length ? html`<div class="muted small" style="padding:8px 6px">No tasks.</div>` : null}</div>
    </section>`; })}</div>`;
}

function AgendaItem({ t, td, onOpen }) {
  const a = areaOf(t.area), st = vocab(TASK_STATUS, t.status);
  const b = dnum(t.start), e = dnum(t.due);
  const late = e != null && t.status !== 'done' && e < td;
  const active = t.status !== 'done' && b != null && e != null && b <= td && td <= e;
  const frac = active ? Math.min(1, Math.max(0, (td - b + 1) / (e - b + 1))) : 0;
  const range = t.start && t.due ? `${fmtDate(t.start, { month: 'short', day: 'numeric' })} → ${fmtDate(t.due, { month: 'short', day: 'numeric' })}`
    : t.due ? `due ${fmtDate(t.due, { month: 'short', day: 'numeric' })}` : t.start ? `from ${fmtDate(t.start, { month: 'short', day: 'numeric' })}` : '';
  return html`<article class=${`ag-item ${t.status === 'done' ? 'done' : ''} ${active ? 'active' : ''}`} style=${{ '--c': a ? a.color : 'var(--gray)' }} onClick=${() => onOpen(t.id)}>
    <div class="row small"><span class=${`ag-date ${late ? 'late' : ''}`}>${range}${b != null && e != null ? html`<span class="muted"> · ${e - b + 1}d</span>` : null}</span>
      <span class="spacer"></span><span class=${`prio ${t.priority || 'P3'}`}>${t.priority || 'P3'}</span></div>
    <div class="t">${t.title}</div>
    <div class="row small ag-meta"><span class="nowrap"><span class="dot" style=${{ background: st.color }}></span> ${st.label}${late ? html`<b style="color:var(--red)"> · late</b>` : null}</span>
      <span class="muted nowrap">· ${t.id}</span><span class="spacer"></span>${a ? html`<${AreaChip} id=${t.area} short />` : null}
      ${(t.assignees || []).length > 1 ? html`<${Avatars} ids=${t.assignees} size=${18} />` : null}</div>
    ${active ? html`<div class="ag-prog" title=${`${Math.round(frac * 100)}% of the planned time used`}><i style=${{ width: `${frac * 100}%` }}></i></div>` : null}
  </article>`;
}

function TaskCard({ t, onOpen, onDrag, dragging, showStatus }) {
  const cl = t.checklist || [];
  const late = t.due && t.status !== 'done' && daysUntil(t.due) < 0;
  return html`<article class=${`tcard ${dragging ? 'dragging' : ''}`} draggable="true" onClick=${onOpen}
    onDragStart=${(e) => { e.dataTransfer.setData('text/plain', t.id); e.dataTransfer.effectAllowed = 'move'; onDrag(t.id); }}
    onDragEnd=${() => onDrag(null)}>
    <div class="row"><span class="idchip">${t.id}</span><span class="spacer"></span><span class=${`prio ${t.priority || 'P3'}`}>${t.priority || 'P3'}</span></div>
    <div class="t">${t.title}</div>
    ${showStatus ? html`<div class="status-line"><span class="dot" style=${{ background: vocab(TASK_STATUS, t.status).color }}></span>${vocab(TASK_STATUS, t.status).label}
      ${t.start ? html`<span class="muted">· from ${fmtDate(t.start)}</span>` : null}</div>` : null}
    <div class="meta">
      ${!showStatus && t.area ? html`<${AreaChip} id=${t.area} short />` : null}
      ${t.direction ? html`<span class="tag">${find('directions', t.direction)?.title || t.direction}</span>` : null}
      ${t.due ? html`<span class=${`due ${late ? 'late' : ''}`}><${Icon} name="clock" size=${12} style=${{ verticalAlign: '-2px' }} /> ${fmtDate(t.due)}</span>` : null}
      ${cl.length ? html`<span><${Icon} name="listcheck" size=${12} style=${{ verticalAlign: '-2px' }} /> ${cl.filter((c) => c.done).length}/${cl.length}</span>` : null}
      ${(t.comments || []).length ? html`<span><${Icon} name="message" size=${12} style=${{ verticalAlign: '-2px' }} /> ${t.comments.length}</span>` : null}
      <span class="spacer"></span><${Avatars} ids=${t.assignees || []} size=${20} />
    </div></article>`;
}

function NewTask({ init, onClose }) {
  const { db } = hub.state;
  const me = getMe();
  const [f, setF] = useState({ title: '', status: init.status || 'todo', priority: 'P2', assignees: me ? [me.id] : [], area: init.area || '', direction: '', milestone: '', start: '', due: '', description: '' });
  const up = (k) => (v) => setF({ ...f, [k]: v });
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!f.title.trim()) return;
    setBusy(true);
    try {
      const t = await createItem('tasks', { title: f.title.trim(), status: f.status, priority: f.priority, assignees: f.assignees,
        area: f.area || undefined, direction: f.direction || undefined, milestone: f.milestone || undefined, start: f.start || undefined, due: f.due || undefined, created: today(), updated: today(),
        description: f.description, checklist: [], experiments: [], links: [], comments: [] }, 'tasks: add {id}');
      onClose(); location.hash = `#/tasks/${t.id}`;
    } finally { setBusy(false); }
  };
  return html`<${Modal} title="New task" onClose=${onClose} footer=${html`<button class="btn" onClick=${onClose}>Cancel</button>
      <button class="btn primary" disabled=${!f.title.trim() || busy} onClick=${submit}>${busy ? 'Creating…' : 'Create task'}</button>`}>
    <div class="form-grid">
      <div class="field full"><label>Title</label><input class="input" autofocus placeholder="What needs to happen?" value=${f.title}
        onInput=${(e) => up('title')(e.target.value)} onKeyDown=${(e) => e.key === 'Enter' && submit()} /></div>
      <div class="field"><label>Status</label><${Select} value=${f.status} onChange=${up('status')} options=${TASK_STATUS} /></div>
      <div class="field"><label>Priority</label><${Select} value=${f.priority} onChange=${up('priority')} options=${PRIORITIES} /></div>
      <div class="field full"><label>Assignees</label><${PeoplePicker} value=${f.assignees} onChange=${up('assignees')} /></div>
      <div class="field"><label>Area</label><${Select} value=${f.area} onChange=${up('area')} placeholder="—" options=${AREAS.map((x) => ({ id: x.id, label: x.label }))} /></div>
      <div class="field"><label>Direction</label><${Select} value=${f.direction} onChange=${up('direction')} placeholder="—" options=${db.directions.map((d) => ({ id: d.id, label: d.title }))} /></div>
      <div class="field"><label>Milestone</label><${Select} value=${f.milestone} onChange=${up('milestone')} placeholder="—" options=${db.milestones.map((m) => ({ id: m.id, label: m.title }))} /></div>
      <div class="field"><label>Start</label><input class="input" type="date" value=${f.start} onInput=${(e) => up('start')(e.target.value)} /></div>
      <div class="field"><label>Due date</label><input class="input" type="date" value=${f.due} onInput=${(e) => up('due')(e.target.value)} /></div>
      <div class="field full"><label>Description</label><${MdEditor} value=${f.description} onInput=${up('description')} rows=${5} /></div>
    </div></${Modal}>`;
}

function TaskDrawer({ t, onClose }) {
  const { db } = hub.state;
  const me = getMe();
  const [title, setTitle] = useState(t.title);
  const [editDesc, setEditDesc] = useState(false);
  const [desc, setDesc] = useState(t.description || '');
  const [comment, setComment] = useState('');
  const [newItem, setNewItem] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [linkExp, setLinkExp] = useState('');
  useEffect(() => setTitle(t.title), [t.title]);
  const save = (mut, msg, ok) => updateItem(t, (o) => { mut(o); o.updated = today(); }, `tasks: ${t.id} ${msg}`, ok);
  const field = (k, label) => (v) => save((o) => { o[k] = v || undefined; }, `${label}`);
  const cl = t.checklist || [];
  return html`<${Drawer} onClose=${onClose} head=${html`<span class="idchip">${t.id}</span><${StatusPill} list=${TASK_STATUS} value=${t.status} sm />
      <span class="muted small">updated ${ago(t.updated)}</span>`}>
    <div class="row" style="align-items:flex-start;gap:4px">
      <textarea class="title-edit" rows="2" value=${title} onInput=${(e) => setTitle(e.target.value)}
        onBlur=${() => title.trim() && title !== t.title && save((o) => { o.title = title.trim(); }, 'rename')}
        onKeyDown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } }}></textarea>
      <${Menu} items=${[
        { label: 'Edit JSON on GitHub', icon: 'external', onClick: () => window.open(editUrl(t._path), '_blank') },
        { label: 'Delete task', icon: 'trash', danger: true, onClick: () => setConfirm(true) },
      ]}><button class="btn ghost icon sm"><${Icon} name="more" /></button></${Menu}>
    </div>

    <div class="props">
      <label>Status</label><div class="row wrap" style="gap:4px">${TASK_STATUS.map((st) => html`<button class=${`pill ${t.status === st.id ? st.tone : 'outline'} link`}
        style="cursor:pointer;border:1px solid var(--border)" onClick=${() => t.status !== st.id && save((o) => { o.status = st.id; }, `→ ${st.id}`, `Moved to ${st.label}`)}>${st.label}</button>`)}</div>
      <label>Assignees</label><${PeoplePicker} value=${t.assignees || []} onChange=${(v) => save((o) => { o.assignees = v; }, 'assignees')} />
      <label>Priority</label><${Select} className="sm" value=${t.priority || 'P3'} onChange=${field('priority', 'priority')} options=${PRIORITIES} />
      <label>Area</label><${Select} className="sm" value=${t.area || ''} onChange=${field('area', 'area')} placeholder="—" options=${AREAS.map((x) => ({ id: x.id, label: x.label }))} />
      <label>Direction</label><${Select} className="sm" value=${t.direction || ''} onChange=${field('direction', 'direction')} placeholder="—" options=${db.directions.map((d) => ({ id: d.id, label: d.title }))} />
      <label>Milestone</label><${Select} className="sm" value=${t.milestone || ''} onChange=${field('milestone', 'milestone')} placeholder="—" options=${db.milestones.map((m) => ({ id: m.id, label: `${m.title} (${fmtDate(m.date)})` }))} />
      <label>Start</label><input class="input sm" type="date" value=${t.start || ''} onChange=${(e) => field('start', 'start date')(e.target.value)} />
      <label>Due</label><input class="input sm" type="date" value=${t.due || ''} onChange=${(e) => field('due', 'due date')(e.target.value)} />
    </div>

    <div class="section"><h2>Description <span class="spacer"></span>
      ${editDesc ? null : html`<button class="btn ghost sm" onClick=${() => { setDesc(t.description || ''); setEditDesc(true); }}><${Icon} name="pencil" size=${13} />Edit</button>`}</h2>
      ${editDesc ? html`<div class="col"><${MdEditor} value=${desc} onInput=${setDesc} rows=${8} />
          <div class="row"><button class="btn primary sm" onClick=${async () => { await save((o) => { o.description = desc; }, 'description'); setEditDesc(false); }}>Save</button>
          <button class="btn sm" onClick=${() => setEditDesc(false)}>Cancel</button></div></div>`
        : t.description ? html`<${Md} text=${t.description} compact />` : html`<div class="muted small">No description. <a href="javascript:void 0" onClick=${() => setEditDesc(true)}>Add one</a></div>`}
    </div>

    <div class="section"><h2>Checklist ${cl.length ? html`<span class="muted" style="text-transform:none;letter-spacing:0">${cl.filter((c) => c.done).length}/${cl.length}</span>` : null}</h2>
      ${cl.length ? html`<div class="progress" style="margin-bottom:8px"><i style=${{ width: (100 * cl.filter((c) => c.done).length / cl.length) + '%' }}></i></div>` : null}
      ${cl.map((c, i) => html`<div class=${`checklist-item ${c.done ? 'done' : ''}`}>
        <input type="checkbox" class="check" checked=${c.done} onChange=${(e) => save((o) => { o.checklist[i].done = e.target.checked; }, `checklist ${e.target.checked ? '✓' : '○'} ${c.text.slice(0, 40)}`)} />
        <span class="grow">${c.text}</span>
        <button class="btn ghost icon sm x" onClick=${() => save((o) => { o.checklist.splice(i, 1); }, 'checklist remove')}><${Icon} name="x" size=${13} /></button></div>`)}
      <form class="row" style="margin-top:6px" onSubmit=${(e) => { e.preventDefault(); if (!newItem.trim()) return; const v = newItem.trim(); setNewItem('');
          save((o) => { o.checklist = [...(o.checklist || []), { text: v, done: false }]; }, 'checklist add'); }}>
        <input class="input sm" placeholder="Add an item and press Enter" value=${newItem} onInput=${(e) => setNewItem(e.target.value)} /></form>
    </div>

    <div class="section"><h2>Linked experiments</h2>
      <div class="row wrap" style="gap:6px">${(t.experiments || []).map((id) => html`<span class="row" style="gap:2px"><${IdChip} id=${id} withTitle />
        <button class="btn ghost icon sm" title="Unlink" onClick=${() => save((o) => { o.experiments = o.experiments.filter((x) => x !== id); }, `unlink ${id}`)}><${Icon} name="x" size=${12} /></button></span>`)}</div>
      <div class="row" style="margin-top:6px"><${Select} className="sm" value=${linkExp} onChange=${setLinkExp} placeholder="Link an experiment…"
        options=${db.experiments.filter((e) => !(t.experiments || []).includes(e.id)).map((e) => ({ id: e.id, label: `${e.id} · ${e.title}` }))} />
        <button class="btn sm" disabled=${!linkExp} onClick=${() => { const id = linkExp; setLinkExp(''); save((o) => { o.experiments = [...(o.experiments || []), id]; }, `link ${id}`); }}>Link</button></div>
    </div>

    ${(t.links || []).length ? html`<div class="section"><h2>Links</h2><ul class="plain">${t.links.map((l) => html`<li><a href=${l.url} target="_blank">${l.label || l.url}</a></li>`)}</ul></div>` : null}

    <div class="section"><h2>Discussion</h2>
      ${(t.comments || []).map((c) => html`<div class="comment"><${Avatar} id=${c.by} size=${28} />
        <div><div class="row small"><b>${personName(c.by)}</b><span class="muted">${ago(c.at)}</span></div><${Md} text=${c.text} compact /></div></div>`)}
      <div class="col" style="margin-top:8px"><textarea class="textarea" rows="3" placeholder=${me ? 'Write a comment… (Markdown)' : 'Pick who you are (banner at the top) to comment'}
        value=${comment} onInput=${(e) => setComment(e.target.value)}></textarea>
        <div class="row"><span class="spacer"></span><button class="btn primary sm" disabled=${!comment.trim() || !me}
          onClick=${async () => { const v = comment.trim(); await save((o) => { o.comments = [...(o.comments || []), { by: me.id, at: nowIso(), text: v }]; }, 'comment', 'Comment posted'); setComment(''); }}>Comment</button></div></div>
    </div>
    <div class="muted small">Created ${fmtDate(t.created)} · <a href=${editUrl(t._path)} target="_blank">${t._path}</a></div>
    ${confirm ? html`<${Confirm} text=${`Delete ${t.id} “${t.title}”? This creates a commit that removes the file.`} onClose=${() => setConfirm(false)}
      onYes=${async () => { await deleteItem(t, `tasks: delete ${t.id}`); onClose(); }} />` : null}
  </${Drawer}>`;
}
