import { html, useState, useEffect } from '../vendor/preact-htm.js?v=fc9f836-1798772445';
import { hub, updateItem, createItem, deleteItem, getMe, today, find, editUrl } from '../store.js?v=fc9f836-1798772445';
import { Icon, Avatar, StatusPill, DEC_STATUS, fmtDate, Md, MdEditor, Modal, Confirm, Select, Empty, IdChip, DirChip, personName, Menu } from '../ui.js?v=fc9f836-1798772445';

export function Decisions({ s, route, Topbar }) {
  const { db } = s;
  const focus = route.query.get('focus');
  const [status, setStatus] = useState('');
  const [dir, setDir] = useState('');
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [open, setOpen] = useState(() => new Set(focus ? [focus] : []));
  useEffect(() => { if (focus) setTimeout(() => document.getElementById(focus)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); }, [focus]);
  const list = db.decisions.filter((d) => (!status || d.status === status) && (!dir || d.direction === dir))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));
  const months = [];
  for (const d of list) {
    const m = d.date ? new Date(d.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : 'Undated';
    if (!months.length || months[months.length - 1].m !== m) months.push({ m, items: [] });
    months[months.length - 1].items.push(d);
  }
  const toggle = (id) => { const n = new Set(open); n.has(id) ? n.delete(id) : n.add(id); setOpen(n); };
  return html`
  <${Topbar} crumbs=${[{ label: 'Decisions' }]} />
  <div class="page narrow">
    <div class="page-head"><div><h1>Decision log</h1><p>What we decided, why, and on what evidence. “Provisional” means we expect to revisit it before the paper.</p></div>
      <span class="spacer"></span><button class="btn primary" onClick=${() => setEditing({})}><${Icon} name="plus" />Record decision</button></div>
    <div class="toolbar"><div class="seg">${[{ id: '', label: 'All' }, ...DEC_STATUS].map((x) => html`<button class=${status === x.id ? 'on' : ''} onClick=${() => setStatus(x.id)}>${x.label}</button>`)}</div>
      <${Select} className="sm" value=${dir} onChange=${setDir} placeholder="All directions" options=${db.directions.map((d) => ({ id: d.id, label: d.title }))} /></div>
    ${months.length ? months.map((g) => html`<div class="dec-month">${g.m}</div><div class="card">${g.items.map((d) => html`
      <div class="dec" id=${d.id} style=${focus === d.id ? 'background:var(--accent-soft)' : ''}>
        <div class="date">${fmtDate(d.date, { month: 'short', day: 'numeric' })}<div class="idchip">${d.id}</div></div>
        <div style="min-width:0">
          <div class="row" style="align-items:flex-start"><h3 class="grow" style="cursor:pointer" onClick=${() => toggle(d.id)}>${d.title}</h3>
            <${StatusPill} list=${DEC_STATUS} value=${d.status} sm />
            <${Menu} items=${[{ label: 'Edit', icon: 'pencil', onClick: () => setEditing(d) },
              ...DEC_STATUS.filter((x) => x.id !== d.status).map((x) => ({ label: `Mark ${x.label.toLowerCase()}`, onClick: () => updateItem(d, (o) => { o.status = x.id; }, `decisions: ${d.id} → ${x.id}`) })),
              { label: 'Edit JSON on GitHub', icon: 'external', onClick: () => window.open(editUrl(d._path), '_blank') },
              { label: 'Delete', icon: 'trash', danger: true, onClick: () => setConfirm(d) }]}><button class="btn ghost icon sm"><${Icon} name="more" /></button></${Menu}></div>
          ${d.decision ? html`<${Md} text=${d.decision} compact />` : null}
          ${open.has(d.id) && d.rationale ? html`<div class="vr" style="margin-top:8px;padding:9px 12px;border-radius:var(--radius-sm);background:var(--surface-2);border:1px solid var(--border)">
            <div class="muted small" style="font-weight:650;text-transform:uppercase;letter-spacing:.05em;margin-bottom:4px">Why</div><${Md} text=${d.rationale} compact /></div>` : null}
          <div class="row wrap small" style="gap:8px;margin-top:8px">
            ${d.direction ? html`<${DirChip} id=${d.direction} />` : null}
            ${(d.evidence || []).map((e) => html`<${IdChip} id=${e} withTitle />`)}
            ${d.by ? html`<span class="row muted" style="gap:4px"><${Avatar} id=${d.by} size=${16} />${personName(d.by)}</span>` : null}
            ${d.rationale ? html`<button class="btn ghost sm" onClick=${() => toggle(d.id)}>${open.has(d.id) ? 'Hide rationale' : 'Why?'}</button>` : null}
          </div></div></div>`)}</div>`)
      : html`<div class="card"><${Empty} icon="branch" title="No decisions" /></div>`}
  </div>
  ${editing ? html`<${DecisionEditor} d=${editing} onClose=${() => setEditing(null)} />` : null}
  ${confirm ? html`<${Confirm} text=${`Delete ${confirm.id}? Prefer “superseded” so the history stays.`} onClose=${() => setConfirm(null)}
    onYes=${() => deleteItem(confirm, `decisions: delete ${confirm.id}`)} />` : null}`;
}

function DecisionEditor({ d, onClose }) {
  const { db } = hub.state;
  const isNew = !d.id;
  const [f, setF] = useState({ title: d.title || '', date: d.date || today(), status: d.status || 'revisit', direction: d.direction || '',
    decision: d.decision || '', rationale: d.rationale || '', evidence: d.evidence || [], by: d.by || getMe()?.id || '' });
  const up = (k) => (x) => setF({ ...f, [k]: x });
  const [pick, setPick] = useState('');
  const submit = async () => {
    const o = { ...f, direction: f.direction || undefined };
    if (isNew) await createItem('decisions', o, 'decisions: add {id}');
    else await updateItem(d, (x) => Object.assign(x, o), `decisions: ${d.id} edit`);
    onClose();
  };
  return html`<${Modal} title=${isNew ? 'Record a decision' : `Edit ${d.id}`} onClose=${onClose}
    footer=${html`<button class="btn" onClick=${onClose}>Cancel</button><button class="btn primary" disabled=${!f.title.trim()} onClick=${submit}>Save</button>`}>
    <div class="form-grid">
      <div class="field full"><label>Decision (short)</label><input class="input" value=${f.title} onInput=${(e) => up('title')(e.target.value)} placeholder="e.g. Keep the neutral joint descriptor" /></div>
      <div class="field"><label>Date</label><input class="input" type="date" value=${f.date} onInput=${(e) => up('date')(e.target.value)} /></div>
      <div class="field"><label>Status</label><${Select} value=${f.status} onChange=${up('status')} options=${DEC_STATUS} /></div>
      <div class="field"><label>Direction</label><${Select} value=${f.direction} onChange=${up('direction')} placeholder="—" options=${db.directions.map((x) => ({ id: x.id, label: x.title }))} /></div>
      <div class="field"><label>Decided by</label><${Select} value=${f.by} onChange=${up('by')} placeholder="—" options=${db.people.map((p) => ({ id: p.id, label: p.name }))} /></div>
      <div class="field full"><label>Details</label><${MdEditor} value=${f.decision} onInput=${up('decision')} rows=${3} /></div>
      <div class="field full"><label>Rationale</label><${MdEditor} value=${f.rationale} onInput=${up('rationale')} rows=${4} /></div>
      <div class="field full"><label>Evidence</label>
        <div class="row wrap" style="gap:6px">${f.evidence.map((e) => html`<span class="tag">${e}<button class="btn ghost icon sm" style="height:16px;width:16px"
          onClick=${() => up('evidence')(f.evidence.filter((x) => x !== e))}><${Icon} name="x" size=${11} /></button></span>`)}</div>
        <div class="row"><${Select} className="sm" value=${pick} onChange=${setPick} placeholder="Add an experiment…"
          options=${db.experiments.filter((e) => !f.evidence.includes(e.id)).map((e) => ({ id: e.id, label: `${e.id} · ${e.title}` }))} />
          <button class="btn sm" disabled=${!pick} onClick=${() => { up('evidence')([...f.evidence, pick]); setPick(''); }}>Add</button></div></div>
    </div></${Modal}>`;
}
