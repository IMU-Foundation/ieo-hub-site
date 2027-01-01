import { html, useState } from '../vendor/preact-htm.js?v=fc9f836-1798772445';
import { hub, updateItem, createItem, deleteItem, getMe, today, find, editUrl, slugify } from '../store.js?v=fc9f836-1798772445';
import { Icon, Avatar, StatusPill, VARIANT_STATUS, DIR_STATUS, DEC_STATUS, TASK_STATUS, EXP_STATUS, fmtDate, Md, MdEditor, Modal, Confirm, Select, Empty,
  IdChip, personName, Menu, vocab } from '../ui.js?v=fc9f836-1798772445';

export function Directions({ s, route, Topbar }) {
  const id = route.parts[1];
  if (id) return html`<${DirectionDetail} id=${id} s=${s} Topbar=${Topbar} />`;
  const { db } = s;
  const [creating, setCreating] = useState(false);
  return html`
  <${Topbar} crumbs=${[{ label: 'Directions' }]} />
  <div class="page">
    <div class="page-head"><div><h1>Research directions</h1>
      <p>What we have tried along each axis of the design (architecture, output, data, loss…), how each variant did, and what the current default is. Nothing is final before the paper.</p></div>
      <span class="spacer"></span><button class="btn primary" onClick=${() => setCreating(true)}><${Icon} name="plus" />New direction</button></div>
    <div class="legend" style="margin-bottom:14px">${VARIANT_STATUS.map((v) => html`<span><i style=${{ background: v.color }}></i>${v.label}</span>`)}</div>
    ${db.directions.length ? html`<div class="grid auto">${db.directions.map((d) => {
      const vs = d.variants || [];
      const exps = new Set(vs.flatMap((v) => v.experiments || []));
      return html`<a class="card link dir-card" href=${`#/directions/${d.id}`} style="color:inherit;text-decoration:none">
        <div class="row"><h3 class="grow">${d.title}</h3><${StatusPill} list=${DIR_STATUS} value=${d.status || 'active'} sm /></div>
        ${d.question ? html`<div class="q">${d.question}</div>` : null}
        ${d.current ? html`<div class="cur"><b>Current default</b>${d.current}</div>` : null}
        <div class="segbar">${VARIANT_STATUS.map((st) => { const n = vs.filter((v) => v.status === st.id).length; return n ? html`<i style=${{ flex: n, background: st.color }} title=${`${n} ${st.label}`}></i>` : null; })}</div>
        <div class="row small muted"><span>${vs.length} variants</span><span>·</span><span>${exps.size} experiments</span>
          ${(d.open_questions || []).length ? html`<span>·</span><span>${d.open_questions.length} open questions</span>` : null}
          <span class="spacer"></span>${d.owner ? html`<${Avatar} id=${d.owner} size=${20} />` : null}</div>
      </a>`; })}</div>` : html`<div class="card"><${Empty} icon="compass" title="No directions yet" /></div>`}
  </div>
  ${creating ? html`<${DirectionEditor} d=${{}} onClose=${() => setCreating(false)} />` : null}`;
}

function DirectionDetail({ id, s, Topbar }) {
  const d = find('directions', id);
  const [filter, setFilter] = useState('');
  const [variantEdit, setVariantEdit] = useState(null);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [newQ, setNewQ] = useState('');
  const [newIdea, setNewIdea] = useState('');
  if (!d) return html`<${Topbar} crumbs=${[{ label: 'Directions', href: '#/directions' }, { label: id }]} />
    <div class="page"><${Empty} icon="alert" title="Direction not found" /></div>`;
  const vs = (d.variants || []).map((v, i) => ({ ...v, _i: i }));
  const order = VARIANT_STATUS.map((x) => x.id);
  const shown = vs.filter((v) => !filter || v.status === filter).sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || String(b.date || '').localeCompare(String(a.date || '')));
  const decisions = s.db.decisions.filter((x) => x.direction === d.id).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const tasks = s.db.tasks.filter((t) => t.direction === d.id && t.status !== 'done');
  const exps = s.db.experiments.filter((e) => (e.directions || []).includes(d.id)).sort((a, b) => String(b.finished || b.started || '').localeCompare(String(a.finished || a.started || '')));
  const save = (mut, msg, ok) => updateItem(d, mut, `directions: ${d.id} ${msg}`, ok);
  const listEditor = (key, label, val, setVal) => html`<div class="card side-card"><h4>${label}</h4>
    ${(d[key] || []).length ? html`<ul class="plain">${d[key].map((q, i) => html`<li class="row" style="align-items:flex-start;gap:4px"><span class="grow"><${Md} text=${q} compact /></span>
      <button class="btn ghost icon sm" title="Remove" onClick=${() => save((o) => { o[key].splice(i, 1); }, `${key} remove`)}><${Icon} name="x" size=${12} /></button></li>`)}</ul>`
      : html`<div class="muted small">None yet.</div>`}
    <form style="margin-top:8px" onSubmit=${(e) => { e.preventDefault(); const v = val.trim(); if (!v) return; setVal(''); save((o) => { o[key] = [...(o[key] || []), v]; }, `${key} add`); }}>
      <input class="input sm" placeholder="Add and press Enter" value=${val} onInput=${(e) => setVal(e.target.value)} /></form></div>`;

  return html`
  <${Topbar} crumbs=${[{ label: 'Directions', href: '#/directions' }, { label: d.title }]}
    actions=${html`<button class="btn sm" onClick=${() => setEditing(true)}><${Icon} name="pencil" size=${14} />Edit</button>
      <button class="btn sm primary" onClick=${() => setVariantEdit({ i: -1, v: { status: 'planned', date: today() } })}><${Icon} name="plus" size=${14} />Add variant</button>`} />
  <div class="page">
    <div class="detail-head"><div class="row"><${StatusPill} list=${DIR_STATUS} value=${d.status || 'active'} />
      ${d.owner ? html`<span class="row small muted"><${Avatar} id=${d.owner} size=${18} />${personName(d.owner)}</span>` : null}</div>
      <h1>${d.title}</h1>${d.question ? html`<div style="font-size:16px;color:var(--text-2)">${d.question}</div>` : null}</div>
    <div class="detail-grid">
      <div>
        ${d.current ? html`<div class="section callout"><div class="lbl">Current default</div><${Md} text=${d.current} compact /></div>` : null}
        ${d.summary ? html`<div class="section"><h2>Summary</h2><${Md} text=${d.summary} /></div>` : null}
        <div class="section"><h2>What we tried <span class="muted" style="text-transform:none;letter-spacing:0">${vs.length}</span></h2>
          <div class="toolbar" style="margin-bottom:10px"><div class="seg">${[{ id: '', label: 'All' }, ...VARIANT_STATUS.filter((x) => vs.some((v) => v.status === x.id))].map((x) => html`
            <button class=${filter === x.id ? 'on' : ''} onClick=${() => setFilter(x.id)}>${x.color ? html`<span class="dot" style=${{ background: x.color }}></span>` : null}${x.label}
              ${x.id ? html`<span class="muted">${vs.filter((v) => v.status === x.id).length}</span>` : null}</button>`)}</div></div>
          <div class="card">${shown.length ? shown.map((v) => html`<div class="variant">
            <div class="col" style="gap:6px"><${StatusPill} list=${VARIANT_STATUS} value=${v.status} />${v.date ? html`<span class="muted small">${fmtDate(v.date)}</span>` : null}</div>
            <div style="min-width:0"><div class="row" style="align-items:flex-start"><div class="vn grow">${v.name}</div>
              <${Menu} items=${[
                { label: 'Edit', icon: 'pencil', onClick: () => setVariantEdit({ i: v._i, v }) },
                ...VARIANT_STATUS.filter((x) => x.id !== v.status).map((x) => ({ label: `Mark ${x.label.toLowerCase()}`, onClick: () => save((o) => { o.variants[v._i].status = x.id; }, `${v.name} → ${x.id}`) })),
                { label: 'Delete', icon: 'trash', danger: true, onClick: () => setConfirm(v) },
              ]}><button class="btn ghost icon sm"><${Icon} name="more" /></button></${Menu}></div>
              ${v.summary ? html`<${Md} text=${v.summary} compact className="small" />` : null}
              ${v.result ? html`<div class="vr"><b>Result</b><${Md} text=${v.result} compact /></div>` : null}
              ${(v.experiments || []).length ? html`<div class="row wrap" style="gap:6px;margin-top:8px">${v.experiments.map((e) => html`<${IdChip} id=${e} withTitle />`)}</div>` : null}
            </div></div>`) : html`<${Empty} icon="compass" title="No variants" text="Record what was tried, even if it failed." />`}</div></div>
        ${exps.length ? html`<div class="section"><h2>All experiments in this direction</h2><div class="card"><div class="list">${exps.map((e) => html`
          <a class="list-item link" href=${`#/experiments/${e.id}`} style="color:inherit;text-decoration:none"><span class="idchip">${e.id}</span>
            <span class="title ellipsis grow">${e.title}</span>${e.head ? html`<span class="pill sm accent">${e.head}</span>` : null}
            <${StatusPill} list=${EXP_STATUS} value=${e.status} sm /></a>`)}</div></div></div>` : null}
      </div>
      <aside>
        ${listEditor('open_questions', 'Open questions', newQ, setNewQ)}
        ${listEditor('ideas', 'Ideas to try', newIdea, setNewIdea)}
        ${decisions.length ? html`<div class="card side-card"><h4>Decisions</h4><div class="col" style="gap:8px">${decisions.map((x) => html`
          <a href=${`#/decisions?focus=${x.id}`} class="small" style="color:inherit"><div class="row"><b class="grow">${x.title}</b><${StatusPill} list=${DEC_STATUS} value=${x.status} sm /></div>
            <span class="muted">${fmtDate(x.date)}</span></a>`)}</div></div>` : null}
        ${tasks.length ? html`<div class="card side-card"><h4>Open tasks</h4><div class="col" style="gap:6px">${tasks.map((t) => html`
          <a href=${`#/tasks/${t.id}`} class="row small" style="color:inherit"><span class=${`prio ${t.priority || 'P3'}`}>${t.priority || 'P3'}</span><span class="grow">${t.title}</span></a>`)}</div></div>` : null}
        <div class="muted small" style="margin-top:12px"><a href=${editUrl(d._path)} target="_blank">${d._path}</a></div>
      </aside>
    </div>
  </div>
  ${variantEdit ? html`<${VariantEditor} d=${d} i=${variantEdit.i} v=${variantEdit.v} onClose=${() => setVariantEdit(null)} />` : null}
  ${editing ? html`<${DirectionEditor} d=${d} onClose=${() => setEditing(false)} />` : null}
  ${confirm ? html`<${Confirm} text=${`Remove variant “${confirm.name}”? Prefer marking it rejected, so the record of what was tried stays.`}
    onClose=${() => setConfirm(null)} onYes=${() => save((o) => { o.variants.splice(confirm._i, 1); }, `remove ${confirm.name}`)} />` : null}`;
}

function VariantEditor({ d, i, v, onClose }) {
  const { db } = hub.state;
  const [f, setF] = useState({ name: v.name || '', status: v.status || 'planned', summary: v.summary || '', result: v.result || '', experiments: v.experiments || [], date: v.date || today() });
  const up = (k) => (x) => setF({ ...f, [k]: x });
  const [pick, setPick] = useState('');
  const submit = async () => {
    const clean = { ...f, experiments: f.experiments };
    await updateItem(d, (o) => { o.variants = o.variants || []; if (i < 0) o.variants.push(clean); else o.variants[i] = { ...o.variants[i], ...clean }; },
      `directions: ${d.id} ${i < 0 ? 'add' : 'edit'} variant ${f.name}`);
    onClose();
  };
  return html`<${Modal} title=${i < 0 ? `Add a variant to ${d.title}` : `Edit variant`} onClose=${onClose}
    footer=${html`<button class="btn" onClick=${onClose}>Cancel</button><button class="btn primary" disabled=${!f.name.trim()} onClick=${submit}>Save</button>`}>
    <div class="form-grid">
      <div class="field full"><label>Variant</label><input class="input" value=${f.name} onInput=${(e) => up('name')(e.target.value)} placeholder="e.g. (e) Residual + integrated NLL" /></div>
      <div class="field"><label>Status</label><${Select} value=${f.status} onChange=${up('status')} options=${VARIANT_STATUS} /></div>
      <div class="field"><label>Date</label><input class="input" type="date" value=${f.date} onInput=${(e) => up('date')(e.target.value)} /></div>
      <div class="field full"><label>What it is</label><${MdEditor} value=${f.summary} onInput=${up('summary')} rows=${3} /></div>
      <div class="field full"><label>Result</label><${MdEditor} value=${f.result} onInput=${up('result')} rows=${3} placeholder="Key numbers, seeds, caveats" /></div>
      <div class="field full"><label>Evidence (experiments)</label>
        <div class="row wrap" style="gap:6px">${f.experiments.map((e) => html`<span class="tag">${e}<button class="btn ghost icon sm" style="height:16px;width:16px"
          onClick=${() => up('experiments')(f.experiments.filter((x) => x !== e))}><${Icon} name="x" size=${11} /></button></span>`)}</div>
        <div class="row"><${Select} className="sm" value=${pick} onChange=${setPick} placeholder="Add an experiment…"
          options=${db.experiments.filter((e) => !f.experiments.includes(e.id)).map((e) => ({ id: e.id, label: `${e.id} · ${e.title}` }))} />
          <button class="btn sm" disabled=${!pick} onClick=${() => { up('experiments')([...f.experiments, pick]); setPick(''); }}>Add</button></div></div>
    </div></${Modal}>`;
}

function DirectionEditor({ d, onClose }) {
  const { db } = hub.state;
  const isNew = !d.id;
  const [f, setF] = useState({ title: d.title || '', question: d.question || '', summary: d.summary || '', current: d.current || '', status: d.status || 'active', owner: d.owner || getMe()?.id || '' });
  const up = (k) => (x) => setF({ ...f, [k]: x });
  const submit = async () => {
    if (isNew) {
      const id = slugify(f.title);
      await createItem('directions', { id, ...f, order: db.directions.length + 1, variants: [], open_questions: [], ideas: [] }, `directions: add ${id}`);
      onClose(); location.hash = `#/directions/${id}`;
    } else { await updateItem(d, (o) => Object.assign(o, f), `directions: ${d.id} edit`); onClose(); }
  };
  return html`<${Modal} title=${isNew ? 'New direction' : `Edit ${d.title}`} onClose=${onClose}
    footer=${html`<button class="btn" onClick=${onClose}>Cancel</button><button class="btn primary" disabled=${!f.title.trim()} onClick=${submit}>Save</button>`}>
    <div class="form-grid">
      <div class="field full"><label>Title</label><input class="input" value=${f.title} onInput=${(e) => up('title')(e.target.value)} placeholder="e.g. Window / context length" /></div>
      <div class="field full"><label>Question</label><input class="input" value=${f.question} onInput=${(e) => up('question')(e.target.value)} /></div>
      <div class="field"><label>Status</label><${Select} value=${f.status} onChange=${up('status')} options=${DIR_STATUS} /></div>
      <div class="field"><label>Owner</label><${Select} value=${f.owner} onChange=${up('owner')} placeholder="—" options=${db.people.map((p) => ({ id: p.id, label: p.name }))} /></div>
      <div class="field full"><label>Current default</label><input class="input" value=${f.current} onInput=${(e) => up('current')(e.target.value)} /></div>
      <div class="field full"><label>Summary</label><${MdEditor} value=${f.summary} onInput=${up('summary')} rows=${5} /></div>
    </div></${Modal}>`;
}
