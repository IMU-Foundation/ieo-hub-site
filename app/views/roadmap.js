import { html, useState } from '../vendor/preact-htm.js?v=fc9f836-1798772445';
import { hub, updateItem, createItem, deleteItem, editUrl } from '../store.js?v=fc9f836-1798772445';
import { Icon, StatusPill, MS_STATUS, TASK_STATUS, fmtDate, daysUntil, Md, MdEditor, Modal, Confirm, Select, Empty, Avatars, Avatar, Menu, AREAS, AreaChip, areaOf } from '../ui.js?v=fc9f836-1798772445';

export function Roadmap({ s, Topbar }) {
  const { db } = s;
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [newItem, setNewItem] = useState({});
  return html`
  <${Topbar} crumbs=${[{ label: 'Roadmap' }]} />
  <div class="page">
    <div class="page-head"><div><h1>Roadmap</h1><p>Who works on what, and when, toward the arXiv release. Bars are tasks (start → due), colored by area; click one to open it.</p></div>
      <span class="spacer"></span><button class="btn primary" onClick=${() => setEditing({})}><${Icon} name="plus" />New milestone</button></div>
    <${Timeline} db=${db} />
    <h2 style="font-size:15px;margin:22px 0 10px">Milestones</h2>
    ${db.milestones.length ? html`<div class="col" style="gap:14px">${db.milestones.map((m) => {
      const tasks = db.tasks.filter((t) => t.milestone === m.id);
      const done = tasks.filter((t) => t.status === 'done').length;
      const cl = m.checklist || [];
      const left = m.date ? daysUntil(m.date) : null;
      return html`<div class="card" style=${m.status === 'active' ? 'border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)' : ''}>
        <div class="card-head" style="align-items:flex-start">
          <div class="grow"><div class="row wrap"><h3 style="font-size:16px">${m.title}</h3><${StatusPill} list=${MS_STATUS} value=${m.status} sm /></div>
            <div class="muted small" style="margin-top:2px">${fmtDate(m.date, { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' })}
              ${left != null && m.status !== 'done' ? html` · <b style=${{ color: left < 0 ? 'var(--red)' : left < 14 ? 'var(--amber)' : 'var(--text-2)' }}>${left < 0 ? `${-left} days late` : `${left} days left`}</b>` : null}</div></div>
          <${Menu} items=${[{ label: 'Edit', icon: 'pencil', onClick: () => setEditing(m) },
            ...MS_STATUS.filter((x) => x.id !== m.status).map((x) => ({ label: `Mark ${x.label.toLowerCase()}`, onClick: () => updateItem(m, (o) => { o.status = x.id; }, `milestones: ${m.id} → ${x.id}`) })),
            { label: 'Delete', icon: 'trash', danger: true, onClick: () => setConfirm(m) }]}><button class="btn ghost icon sm"><${Icon} name="more" /></button></${Menu}></div>
        <div class="card-body">
          ${m.description ? html`<${Md} text=${m.description} compact />` : null}
          <div class="grid cols-2" style="margin-top:${m.description ? '12px' : 0}">
            <div><div class="row small" style="margin-bottom:6px"><b>Checklist</b><span class="spacer"></span><span class="muted">${cl.filter((c) => c.done).length}/${cl.length}</span></div>
              ${cl.length ? html`<div class="progress" style="margin-bottom:8px"><i style=${{ width: (100 * cl.filter((c) => c.done).length / cl.length) + '%' }}></i></div>` : null}
              ${cl.map((c, i) => html`<div class=${`checklist-item ${c.done ? 'done' : ''}`}><input type="checkbox" class="check" checked=${c.done}
                onChange=${(e) => updateItem(m, (o) => { o.checklist[i].done = e.target.checked; }, `milestones: ${m.id} checklist`)} /><span class="grow small">${c.text}</span>
                <button class="btn ghost icon sm x" onClick=${() => updateItem(m, (o) => { o.checklist.splice(i, 1); }, `milestones: ${m.id} checklist remove`)}><${Icon} name="x" size=${12} /></button></div>`)}
              <form onSubmit=${(e) => { e.preventDefault(); const v = (newItem[m.id] || '').trim(); if (!v) return; setNewItem({ ...newItem, [m.id]: '' });
                updateItem(m, (o) => { o.checklist = [...(o.checklist || []), { text: v, done: false }]; }, `milestones: ${m.id} checklist add`); }}>
                <input class="input sm" style="margin-top:6px" placeholder="Add a deliverable" value=${newItem[m.id] || ''} onInput=${(e) => setNewItem({ ...newItem, [m.id]: e.target.value })} /></form></div>
            <div><div class="row small" style="margin-bottom:6px"><b>Tasks</b><span class="spacer"></span><span class="muted">${done}/${tasks.length} done</span></div>
              ${tasks.length ? html`<div class="segbar" style="margin-bottom:8px">${TASK_STATUS.map((st) => { const n = tasks.filter((t) => t.status === st.id).length; return n ? html`<i style=${{ flex: n, background: st.color }} title=${`${n} ${st.label}`}></i>` : null; })}</div>` : null}
              <div class="col" style="gap:4px">${tasks.slice(0, 8).map((t) => html`<a href=${`#/tasks/${t.id}`} class="row small" style="color:inherit">
                <span class="dot" style=${{ background: TASK_STATUS.find((x) => x.id === t.status)?.color }}></span><span class="grow ellipsis">${t.title}</span><${Avatars} ids=${t.assignees || []} size=${18} /></a>`)}
                ${tasks.length > 8 ? html`<a class="small" href=${`#/tasks`}>+${tasks.length - 8} more</a>` : null}
                ${!tasks.length ? html`<span class="muted small">No tasks attached yet.</span>` : null}</div></div>
          </div></div></div>`; })}</div>` : html`<div class="card"><${Empty} icon="flag" title="No milestones yet" /></div>`}
  </div>
  ${editing ? html`<${MilestoneEditor} m=${editing} onClose=${() => setEditing(null)} />` : null}
  ${confirm ? html`<${Confirm} text=${`Delete milestone “${confirm.title}”?`} onClose=${() => setConfirm(null)} onYes=${() => deleteItem(confirm, `milestones: delete ${confirm.id}`)} />` : null}`;
}

function MilestoneEditor({ m, onClose }) {
  const isNew = !m.id;
  const [f, setF] = useState({ title: m.title || '', date: m.date || '', status: m.status || 'upcoming', description: m.description || '' });
  const up = (k) => (x) => setF({ ...f, [k]: x });
  const submit = async () => {
    if (isNew) await createItem('milestones', { ...f, checklist: [] }, 'milestones: add {id}');
    else await updateItem(m, (o) => Object.assign(o, f), `milestones: ${m.id} edit`);
    onClose();
  };
  return html`<${Modal} title=${isNew ? 'New milestone' : 'Edit milestone'} onClose=${onClose}
    footer=${html`<button class="btn" onClick=${onClose}>Cancel</button><button class="btn primary" disabled=${!f.title.trim()} onClick=${submit}>Save</button>`}>
    <div class="form-grid">
      <div class="field full"><label>Title</label><input class="input" value=${f.title} onInput=${(e) => up('title')(e.target.value)} /></div>
      <div class="field"><label>Date</label><input class="input" type="date" value=${f.date} onInput=${(e) => up('date')(e.target.value)} /></div>
      <div class="field"><label>Status</label><${Select} value=${f.status} onChange=${up('status')} options=${MS_STATUS} /></div>
      <div class="field full"><label>Description</label><${MdEditor} value=${f.description} onInput=${up('description')} rows=${4} /></div>
    </div></${Modal}>`;
}

const DAY = 86400000;
const t0 = (x) => new Date(x + 'T00:00:00').getTime();

function Timeline({ db }) {
  const [hideDone, setHideDone] = useState(true);
  const tasks = db.tasks.filter((t) => (t.start || t.due) && !(hideDone && t.status === 'done'));
  if (!tasks.length) return html`<div class="card"><${Empty} icon="flag" title="No dated tasks" text="Give tasks a start and due date to see them here." /></div>`;
  const span = (t) => { const e = t0(t.due || t.start) + DAY; const b = t.start ? t0(t.start) : e - 3 * DAY; return [b, Math.max(e, b + DAY)]; };
  const mss = db.milestones.filter((m) => m.date);
  let lo = Math.min(...tasks.map((t) => span(t)[0]), Date.now() - 3 * DAY);
  let hi = Math.max(...tasks.map((t) => span(t)[1]), ...mss.filter((m) => m.status !== 'done').map((m) => t0(m.date) + DAY)) + 7 * DAY;
  const ld = new Date(lo); ld.setHours(0, 0, 0, 0); ld.setDate(ld.getDate() - ((ld.getDay() + 6) % 7)); lo = ld.getTime();
  const x = (v) => `${(100 * (v - lo) / (hi - lo)).toFixed(3)}%`;
  const weeks = []; for (let w = lo; w <= hi; w += 7 * DAY) weeks.push(w);
  const order = ['xiangfei', 'jiting', 'weisonhuang', 'tina'];
  const people = [...db.people].sort((a, b) => ((order.indexOf(a.id) + 1) || 99) - ((order.indexOf(b.id) + 1) || 99));
  const rows = [...people.map((p) => ({ p, items: tasks.filter((t) => (t.assignees || []).includes(p.id)) })),
    { p: null, items: tasks.filter((t) => !(t.assignees || []).length) }].filter((r) => r.p || r.items.length);
  const pack = (items) => {
    const lanes = [];
    for (const t of [...items].sort((a, b) => span(a)[0] - span(b)[0])) {
      const [b, e] = span(t);
      let i = lanes.findIndex((end) => end <= b);
      if (i < 0) { i = lanes.length; lanes.push(0); }
      lanes[i] = e; t._lane = i;
    }
    return Math.max(lanes.length, 1);
  };
  return html`<div class="card"><div class="card-head"><div class="tl-legend">${AREAS.map((a) => html`<${AreaChip} id=${a.id} />`)}</div>
      <span class="spacer"></span><label class="row small" style="color:var(--text-2)"><input type="checkbox" class="check" checked=${hideDone} onChange=${(e) => setHideDone(e.target.checked)} />Hide done</label></div>
    <div class="tl" style="--tl-left:190px"><div class="tl-inner">
      <div class="tl-axis">${weeks.map((w) => html`<span style=${{ left: x(w) }}>${fmtDate(new Date(w).toISOString().slice(0, 10), { month: 'short', day: 'numeric' })}</span>`)}</div>
      <div class="tl-grid">${weeks.map((w) => html`<i style=${{ left: x(w) }}></i>`)}
        ${mss.filter((m) => t0(m.date) >= lo && t0(m.date) <= hi).map((m) => html`<b class="ms" style=${{ left: x(t0(m.date) + DAY) }} title=${`${m.title} · ${fmtDate(m.date)}`}><em>${m.title}</em></b>`)}
        ${Date.now() >= lo && Date.now() <= hi ? html`<b class="today" style=${{ left: x(Date.now()) }} title="Today"></b>` : null}</div>
      <div style="height:24px"></div>
      ${rows.map(({ p, items }) => { const n = pack(items); return html`<div class="tl-row">
        <div class="tl-who">${p ? html`<${Avatar} person=${p} size=${26} />` : null}<div style="min-width:0"><b>${p ? (p.name || p.id) : 'Unassigned'}</b>
          ${p?.focus ? html`<div class="sub">${p.focus}</div>` : null}</div></div>
        <div class="tl-lane" style=${{ height: `${n * 30 + 14}px` }}>${items.map((t) => { const [b, e] = span(t); const a = areaOf(t.area);
          return html`<a class=${`tl-bar ${t.status === 'done' ? 'done' : ''} ${t.status === 'backlog' ? 'backlog' : ''}`} href=${`#/tasks/${t.id}`}
            style=${{ left: x(b), width: `calc(${x(e)} - ${x(b)} - 3px)`, top: `${8 + t._lane * 30}px`, '--c': a ? a.color : 'var(--gray)' }}
            title=${`${t.id} · ${t.title}\n${t.start ? fmtDate(t.start) + ' → ' : 'due '}${fmtDate(t.due)} · ${TASK_STATUS.find((s) => s.id === t.status)?.label || t.status}`}>${t.title.replace(/^#\d+ /, '')}</a>`; })}</div>
      </div>`; })}
    </div></div></div>`;
}
