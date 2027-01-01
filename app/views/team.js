import { html, useState } from '../vendor/preact-htm.js?v=fc9f836-1798772445';
import { hub, updateItem, createItem, getMe, setMe, slugify, editUrl } from '../store.js?v=fc9f836-1798772445';
import { Icon, Avatar, Modal, Select, Empty, ago, TASK_STATUS, StatusPill, Menu } from '../ui.js?v=fc9f836-1798772445';

export function Team({ s, Topbar }) {
  const { db } = s;
  const me = getMe();
  const [editing, setEditing] = useState(null);
  return html`
  <${Topbar} crumbs=${[{ label: 'People' }]} />
  <div class="page">
    <div class="page-head"><div><h1>People</h1><p>Who is on the project, what they focus on, and what they are working on now.
      Each person's <span class="mono">id</span> is also the name of their handoff folder.</p></div>
      <span class="spacer"></span><button class="btn primary" onClick=${() => setEditing({})}><${Icon} name="plus" />Add person</button></div>
    ${db.people.length ? html`<div class="grid auto">${db.people.map((p) => {
      const open = db.tasks.filter((t) => (t.assignees || []).includes(p.id) && t.status !== 'done');
      const status = db.docs.find((d) => d.root === 'handoffs' && d.folder === 'shared/status' && d.name === `${p.id}.md`);
      const handoffs = db.docs.filter((d) => d.root === 'handoffs' && d.folder === p.id).length;
      return html`<div class="card pad col" style="gap:12px">
        <div class="row" style="gap:12px"><${Avatar} person=${p} size=${46} />
          <div class="grow"><div class="row"><b style="font-size:15.5px">${p.name || p.id}</b>${me?.id === p.id ? html`<span class="pill sm accent">you</span>` : null}</div>
            <div class="muted small">${p.role || ''}${p.github ? html` · <a href=${`https://github.com/${p.github}`} target="_blank">@${p.github}</a>` : ''}</div></div>
          <${Menu} items=${[{ label: 'Edit', icon: 'pencil', onClick: () => setEditing(p) }, me?.id !== p.id && { label: 'This is me', icon: 'users', onClick: () => setMe(p.id) }]}>
            <button class="btn ghost icon sm"><${Icon} name="more" /></button></${Menu}></div>
        ${p.focus ? html`<div class="small" style="color:var(--text-2)">${p.focus}</div>` : null}
        <div class="row small wrap" style="gap:8px">
          <a class="pill outline link" href=${`#/tasks?who=${p.id}`}><${Icon} name="tasks" size=${12} />${open.length} open tasks</a>
          <a class="pill outline link" href=${`#/handoffs/${p.id}`}><${Icon} name="bot" size=${12} />${handoffs} handoffs</a>
          ${status ? html`<a class="pill outline link" href=${`#/handoffs/shared/status/${p.id}.md`}><${Icon} name="activity" size=${12} />status ${ago(status.meta.date)}</a>` : null}</div>
        ${open.length ? html`<div class="col" style="gap:4px;border-top:1px solid var(--border);padding-top:10px">${open.slice(0, 4).map((t) => html`
          <a href=${`#/tasks/${t.id}`} class="row small" style="color:inherit"><span class=${`prio ${t.priority || 'P3'}`}>${t.priority || 'P3'}</span>
            <span class="grow ellipsis">${t.title}</span><${StatusPill} list=${TASK_STATUS} value=${t.status} sm /></a>`)}</div>` : null}
      </div>`; })}</div>` : html`<div class="card"><${Empty} icon="users" title="No people yet" /></div>`}
  </div>
  ${editing ? html`<${PersonEditor} p=${editing} onClose=${() => setEditing(null)} />` : null}`;
}

export function PersonEditor({ p, onClose }) {
  const isNew = !p.id;
  const [f, setF] = useState({ id: p.id || '', name: p.name || (isNew ? hub.state.user?.name || '' : ''), github: p.github || hub.state.user?.login || '', role: p.role || '', focus: p.focus || '', color: p.color || '#6366f1' });
  const up = (k) => (x) => setF({ ...f, [k]: x });
  const submit = async () => {
    if (isNew) { const id = slugify(f.id || f.name).replace(/-/g, ''); await createItem('people', { ...f, id }, `people: add ${id}`); }
    else await updateItem(p, (o) => Object.assign(o, { ...f, id: p.id }), `people: ${p.id} edit`);
    onClose();
  };
  return html`<${Modal} title=${isNew ? 'Add a teammate' : `Edit ${p.name}`} onClose=${onClose}
    footer=${html`<button class="btn" onClick=${onClose}>Cancel</button><button class="btn primary" disabled=${!f.name.trim()} onClick=${submit}>Save</button>`}>
    <div class="form-grid">
      <div class="field"><label>Name</label><input class="input" value=${f.name} onInput=${(e) => up('name')(e.target.value)} /></div>
      <div class="field"><label>Short id</label><input class="input" value=${f.id} disabled=${!isNew} onInput=${(e) => up('id')(e.target.value)} placeholder="lowercase, e.g. jay" />
        <span class="hint">Used for the handoff folder; cannot change later.</span></div>
      <div class="field"><label>GitHub username</label><input class="input" value=${f.github} onInput=${(e) => up('github')(e.target.value)} />
        <span class="hint">Lets the hub recognise you after sign-in.</span></div>
      <div class="field"><label>Role</label><input class="input" value=${f.role} onInput=${(e) => up('role')(e.target.value)} placeholder="e.g. Sim data, baselines" /></div>
      <div class="field full"><label>Focus</label><input class="input" value=${f.focus} onInput=${(e) => up('focus')(e.target.value)} /></div>
      <div class="field"><label>Color</label><input class="input" type="color" value=${f.color} onInput=${(e) => up('color')(e.target.value)} style="padding:2px;height:34px" /></div>
    </div></${Modal}>`;
}
