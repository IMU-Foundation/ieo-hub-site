import { html, useState, useMemo } from '../vendor/preact-htm.js?v=fc9f836-1798772445';
import { hub, updateItem, createItem, deleteItem, getMe, today, find, editUrl, uploadFigure } from '../store.js?v=fc9f836-1798772445';
import { Icon, Avatar, StatusPill, EXP_STATUS, HEADS, fmtDate, Md, MdEditor, Modal, Confirm, Select, Empty, IdChip, DirChip,
  personName, ResultTable, RepoImage, Lightbox, parseTable, tableToTsv, Menu, TASK_STATUS } from '../ui.js?v=fc9f836-1798772445';

const statusColor = (s) => EXP_STATUS.find((x) => x.id === s)?.color || 'var(--gray)';

export function Experiments({ s, route, Topbar }) {
  const id = route.parts[1];
  if (id) return html`<${ExperimentDetail} id=${id} s=${s} Topbar=${Topbar} />`;
  return html`<${ExperimentList} s=${s} route=${route} Topbar=${Topbar} />`;
}

function ExperimentList({ s, route, Topbar }) {
  const { db } = s;
  const [text, setText] = useState('');
  const [status, setStatus] = useState(route.query.get('status') || '');
  const [dir, setDir] = useState(route.query.get('direction') || '');
  const [head, setHead] = useState('');
  const [owner, setOwner] = useState('');
  const [editing, setEditing] = useState(null);
  const list = useMemo(() => db.experiments.filter((e) => {
    if (status && e.status !== status) return false;
    if (dir && !(e.directions || []).includes(dir)) return false;
    if (head && !(e.head || '').startsWith(head)) return false;
    if (owner && e.owner !== owner) return false;
    if (text) {
      const hay = `${e.id} ${e.title} ${e.question || ''} ${e.conclusion || ''} ${(e.tags || []).join(' ')} ${e.head || ''}`.toLowerCase();
      if (!text.toLowerCase().split(/\s+/).every((w) => hay.includes(w))) return false;
    }
    return true;
  }).sort((a, b) => String(b.finished || b.started || '').localeCompare(String(a.finished || a.started || '')) || String(b.id).localeCompare(String(a.id))),
  [db.experiments, status, dir, head, owner, text]);
  const counts = Object.fromEntries(EXP_STATUS.map((x) => [x.id, db.experiments.filter((e) => e.status === x.id).length]));
  const heads = [...new Set(db.experiments.map((e) => (e.head || '').split(' ')[0]).filter((h) => /^\(/.test(h)))].sort();

  return html`
  <${Topbar} crumbs=${[{ label: 'Experiments' }]} />
  <div class="page">
    <div class="page-head"><div><h1>Experiment log</h1><p>Every experiment with its setup, result tables and conclusion. Best values are bold, second best underlined.</p></div>
      <span class="spacer"></span><button class="btn primary" onClick=${() => setEditing({})}><${Icon} name="plus" />Log experiment</button></div>
    <div class="toolbar">
      <div class="seg">${[{ id: '', label: 'All' }, ...EXP_STATUS].map((x) => html`<button class=${status === x.id ? 'on' : ''} onClick=${() => setStatus(x.id)}>
        ${x.id ? html`<span class="dot" style=${{ background: x.color }}></span>` : null}${x.label}${x.id ? html` <span class="muted">${counts[x.id]}</span>` : ''}</button>`)}</div>
      <div class="search"><${Icon} name="search" size=${14} /><input class="input sm" placeholder="Search results and conclusions" value=${text} onInput=${(e) => setText(e.target.value)} /></div>
      <${Select} className="sm" value=${dir} onChange=${setDir} placeholder="All directions" options=${db.directions.map((d) => ({ id: d.id, label: d.title }))} />
      <${Select} className="sm" value=${head} onChange=${setHead} placeholder="Any head" options=${heads.map((h) => ({ id: h, label: `Head ${h}` }))} />
      <${Select} className="sm" value=${owner} onChange=${setOwner} placeholder="Anyone" options=${db.people.map((p) => ({ id: p.id, label: p.name }))} />
      <span class="spacer"></span><span class="muted small">${list.length} shown</span>
    </div>
    <div class="card">${list.length ? list.map((e) => html`<div class="exp-row" onClick=${() => { location.hash = `#/experiments/${e.id}`; }}>
      <span class="sdot" style=${{ background: statusColor(e.status) }} title=${e.status}></span>
      <span class="idchip" style="padding-top:2px">${e.id}</span>
      <div style="min-width:0"><div class="t">${e.title}</div>
        ${e.conclusion ? html`<div class="c">${e.conclusion.replace(/[*_`#>]/g, '')}</div>` : null}
        <div class="chips">${e.head ? html`<span class="pill sm accent">${/^several/.test(e.head) ? 'heads compared' : `head ${e.head}`}</span>` : null}
          ${e.rotation_training ? html`<span class="pill sm teal">rotation-trained</span>` : null}
          ${(e.directions || []).map((d) => html`<span class="tag">${find('directions', d)?.title || d}</span>`)}
          ${(e.tags || []).slice(0, 4).map((t) => html`<span class="tag">#${t}</span>`)}</div></div>
      <div class="col" style="align-items:flex-end;gap:6px"><span class="muted small nowrap">${fmtDate(e.finished || e.started)}</span>
        ${e.owner ? html`<${Avatar} id=${e.owner} size=${22} />` : null}</div></div>`)
      : html`<${Empty} icon="flask" title="No experiments match" text="Change the filters or log a new experiment." />`}</div>
  </div>
  ${editing ? html`<${ExperimentEditor} e=${editing} onClose=${() => setEditing(null)} />` : null}`;
}

function ExperimentDetail({ id, s, Topbar }) {
  const e = find('experiments', id);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [lb, setLb] = useState(null);
  if (!e) return html`<${Topbar} crumbs=${[{ label: 'Experiments', href: '#/experiments' }, { label: id }]} />
    <div class="page"><${Empty} icon="alert" title=${`${id} not found`} action=${html`<a class="btn" href="#/experiments">Back to the log</a>`} /></div>`;
  const tasks = s.db.tasks.filter((t) => (t.experiments || []).includes(e.id));
  const dirs = s.db.directions.filter((d) => (d.variants || []).some((v) => (v.experiments || []).includes(e.id)));
  const decisions = s.db.decisions.filter((d) => (d.evidence || []).includes(e.id));
  const setup = e.setup && typeof e.setup === 'object' ? Object.entries(e.setup) : [];
  return html`
  <${Topbar} crumbs=${[{ label: 'Experiments', href: '#/experiments' }, { label: e.id }]}
    actions=${html`<button class="btn sm" onClick=${() => setEditing(true)}><${Icon} name="pencil" size=${14} />Edit</button>
      <${Menu} items=${[{ label: 'Edit JSON on GitHub', icon: 'external', onClick: () => window.open(editUrl(e._path), '_blank') },
        { label: 'Delete', icon: 'trash', danger: true, onClick: () => setConfirm(true) }]}><button class="btn sm icon"><${Icon} name="more" /></button></${Menu}>`} />
  <div class="page">
    <div class="detail-head">
      <div class="row wrap"><span class="idchip">${e.id}</span><${StatusPill} list=${EXP_STATUS} value=${e.status} />
        ${e.head ? html`<span class="pill accent">IEO head: ${e.head}</span>` : html`<span class="pill amber">head not stated</span>`}
        ${e.rotation_training === true ? html`<span class="pill teal">rotation-trained</span>` : e.rotation_training === false ? html`<span class="pill outline">no rotation training</span>` : null}
        ${(e.tags || []).map((t) => html`<span class="tag">#${t}</span>`)}</div>
      <h1>${e.title}</h1>
    </div>
    <div class="detail-grid">
      <div>
        ${e.question ? html`<div class="section"><h2><${Icon} name="help" size=${14} />Question</h2><${Md} text=${e.question} /></div>` : null}
        ${e.conclusion ? html`<div class="section"><div class="callout green"><div class="lbl">Conclusion</div><${Md} text=${e.conclusion} compact /></div></div>` : null}
        ${(e.results || []).map((t, i) => html`<div class="section card pad"><div class="row" style="margin-bottom:10px">
            <b style="font-size:14.5px">${t.title || `Result ${i + 1}`}</b></div>
          <${ResultTable} table=${t} />
          ${t.caption ? html`<div class="muted small" style="margin-top:10px">${t.caption}</div>` : null}</div>`)}
        ${setup.length ? html`<div class="section"><h2><${Icon} name="table" size=${14} />Setup</h2><div class="card pad"><dl class="kv">
          ${setup.map(([k, v]) => html`<dt>${k}</dt><dd>${typeof v === 'object' ? JSON.stringify(v) : String(v)}</dd>`)}</dl></div></div>`
          : typeof e.setup === 'string' && e.setup ? html`<div class="section"><h2>Setup</h2><${Md} text=${e.setup} /></div>` : null}
        ${(e.figures || []).length ? html`<div class="section"><h2><${Icon} name="image" size=${14} />Figures</h2><div class="figure-grid">
          ${e.figures.map((f) => html`<figure><${RepoImage} path=${f} onClick=${setLb} /><figcaption>${f.split('/').pop()}</figcaption></figure>`)}</div></div>` : null}
        ${e.notes ? html`<div class="section"><h2>Notes</h2><${Md} text=${e.notes} /></div>` : null}
      </div>
      <aside>
        <div class="card side-card"><h4>Details</h4>
          <div class="side-row"><span>Owner</span><span class="row">${e.owner ? html`<${Avatar} id=${e.owner} size=${20} />${personName(e.owner)}` : '—'}</span></div>
          <div class="side-row"><span>Started</span><span>${fmtDate(e.started) || '—'}</span></div>
          <div class="side-row"><span>Finished</span><span>${fmtDate(e.finished) || '—'}</span></div>
          <div class="side-row"><span>Directions</span><span class="row wrap" style="justify-content:flex-end">${(e.directions || []).map((d) => html`<${DirChip} id=${d} />`)}</span></div>
        </div>
        ${dirs.length || tasks.length || decisions.length ? html`<div class="card side-card"><h4>Referenced by</h4><div class="col" style="gap:6px">
          ${dirs.map((d) => html`<a href=${`#/directions/${d.id}`} class="row small"><${Icon} name="compass" size=${14} />${d.title}</a>`)}
          ${decisions.map((d) => html`<a href=${`#/decisions?focus=${d.id}`} class="row small"><${Icon} name="branch" size=${14} />${d.title}</a>`)}
          ${tasks.map((t) => html`<a href=${`#/tasks/${t.id}`} class="row small"><${Icon} name="tasks" size=${14} />${t.title}
            <${StatusPill} list=${TASK_STATUS} value=${t.status} sm /></a>`)}</div></div>` : null}
        ${(e.runs || []).length || e.source || (e.links || []).length ? html`<div class="card side-card"><h4>Traceability</h4>
          ${e.source ? html`<div class="small" style="margin-bottom:8px"><span class="muted">Source</span><div class="mono" style="word-break:break-all">${e.source}</div></div>` : null}
          ${(e.runs || []).length ? html`<div class="small" style="margin-bottom:8px"><span class="muted">Runs</span>${e.runs.map((r) => html`<div class="mono" style="word-break:break-all">${r}</div>`)}</div>` : null}
          ${(e.links || []).map((l) => html`<div class="small"><a href=${l.url} target="_blank"><${Icon} name="external" size=${12} /> ${l.label || l.url}</a></div>`)}
        </div>` : null}
        <div class="muted small" style="margin-top:12px"><a href=${editUrl(e._path)} target="_blank">${e._path}</a></div>
      </aside>
    </div>
  </div>
  ${editing ? html`<${ExperimentEditor} e=${e} onClose=${() => setEditing(false)} />` : null}
  ${confirm ? html`<${Confirm} text=${`Delete ${e.id}? Consider marking it “abandoned” instead, so the record stays.`} onClose=${() => setConfirm(false)}
    onYes=${async () => { await deleteItem(e, `exp: delete ${e.id}`); location.hash = '#/experiments'; }} />` : null}
  <${Lightbox} src=${lb} onClose=${() => setLb(null)} />`;
}

const setupToText = (setup) => (setup && typeof setup === 'object' ? Object.entries(setup).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join('\n') : setup || '');
const textToSetup = (t) => {
  const o = {};
  for (const line of t.split('\n')) { const i = line.indexOf(':'); if (i > 0) o[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
  return o;
};

function ExperimentEditor({ e, onClose }) {
  const { db } = hub.state;
  const me = getMe();
  const isNew = !e.id;
  const [f, setF] = useState({
    title: e.title || '', status: e.status || 'planned', owner: e.owner || me?.id || '', head: e.head || '',
    rotation_training: e.rotation_training ?? null, directions: e.directions || [], tags: (e.tags || []).join(', '),
    started: e.started || (isNew ? today() : ''), finished: e.finished || '', question: e.question || '', conclusion: e.conclusion || '',
    setup: setupToText(e.setup), runs: (e.runs || []).join('\n'), source: e.source || '', figures: e.figures || [],
    results: (e.results || []).map((t) => ({ orig: t, title: t.title || '', caption: t.caption || '', tsv: tableToTsv(t), better: (t.columns || []).map((c) => c.better || ''), baseline: (t.rows || []).filter((r) => r.baseline).map((r) => r.label) })),
  });
  const up = (k) => (v) => setF({ ...f, [k]: v });
  const [busy, setBusy] = useState(false);
  const upRes = (i, patch) => setF({ ...f, results: f.results.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  const build = () => ({
    title: f.title.trim(), status: f.status, owner: f.owner || undefined, directions: f.directions,
    tags: f.tags.split(',').map((x) => x.trim()).filter(Boolean), head: f.head || undefined, rotation_training: f.rotation_training,
    started: f.started || undefined, finished: f.finished || undefined, question: f.question, setup: textToSetup(f.setup),
    results: f.results.map((r) => {
      const t = r.orig && r.tsv === tableToTsv(r.orig) ? structuredClone({ columns: r.orig.columns || [], rows: r.orig.rows || [] })
        : parseTable(r.tsv) || { columns: [], rows: [] };
      t.columns.forEach((c, j) => { if (r.better[j]) c.better = r.better[j]; else delete c.better; });
      t.rows.forEach((row) => { if (r.baseline.includes(row.label)) row.baseline = true; else delete row.baseline; });
      return { title: r.title, caption: r.caption || undefined, columns: t.columns, rows: t.rows };
    }).filter((t) => t.rows.length),
    conclusion: f.conclusion, runs: f.runs.split('\n').map((x) => x.trim()).filter(Boolean), source: f.source || undefined, figures: f.figures,
  });
  const submit = async () => {
    if (!f.title.trim()) return;
    setBusy(true);
    try {
      if (isNew) { const x = await createItem('experiments', build(), 'exp: add {id}'); onClose(); location.hash = `#/experiments/${x.id}`; }
      else { await updateItem(e, (o) => Object.assign(o, build()), `exp: update ${e.id}`); onClose(); }
    } finally { setBusy(false); }
  };
  return html`<${Modal} wide title=${isNew ? 'Log an experiment' : `Edit ${e.id}`} onClose=${onClose}
    footer=${html`<span class="muted small" style="margin-right:auto">Tip: agents can write the JSON directly (see AGENTS.md).</span>
      <button class="btn" onClick=${onClose}>Cancel</button><button class="btn primary" disabled=${!f.title.trim() || busy} onClick=${submit}>${busy ? 'Saving…' : 'Save'}</button>`}>
    <div class="form-grid">
      <div class="field full"><label>Title</label><input class="input" value=${f.title} onInput=${(ev) => up('title')(ev.target.value)} placeholder="e.g. Residual head + integrated NLL at sim scale" /></div>
      <div class="field"><label>Status</label><${Select} value=${f.status} onChange=${up('status')} options=${EXP_STATUS} /></div>
      <div class="field"><label>Owner</label><${Select} value=${f.owner} onChange=${up('owner')} placeholder="—" options=${db.people.map((p) => ({ id: p.id, label: p.name }))} /></div>
      <div class="field"><label>IEO output head <span style="color:var(--red)">*</span></label><input class="input" list="heads" value=${f.head} onInput=${(ev) => up('head')(ev.target.value)} placeholder="(e) Residual" />
        <datalist id="heads">${HEADS.map((h) => html`<option value=${h} />`)}</datalist></div>
      <div class="field"><label>Rotation training</label><${Select} value=${f.rotation_training === null ? '' : String(f.rotation_training)}
        onChange=${(v) => up('rotation_training')(v === '' ? null : v === 'true')} options=${[{ id: '', label: 'n/a' }, { id: 'true', label: 'Yes' }, { id: 'false', label: 'No' }]} /></div>
      <div class="field"><label>Started</label><input class="input" type="date" value=${f.started} onInput=${(ev) => up('started')(ev.target.value)} /></div>
      <div class="field"><label>Finished</label><input class="input" type="date" value=${f.finished} onInput=${(ev) => up('finished')(ev.target.value)} /></div>
      <div class="field full"><label>Directions</label><div class="row wrap" style="gap:6px">${db.directions.map((d) => html`<button type="button"
        class=${`pill link ${f.directions.includes(d.id) ? 'accent' : 'outline'}`} style="cursor:pointer;border:1px solid var(--border)"
        onClick=${() => up('directions')(f.directions.includes(d.id) ? f.directions.filter((x) => x !== d.id) : [...f.directions, d.id])}>${d.title}</button>`)}</div></div>
      <div class="field full"><label>Tags</label><input class="input" value=${f.tags} onInput=${(ev) => up('tags')(ev.target.value)} placeholder="sim-scale, held-out-robot" /></div>
      <div class="field full"><label>Question</label><${MdEditor} value=${f.question} onInput=${up('question')} rows=${3} placeholder="What question does this answer?" /></div>
      <div class="field full"><label>Setup</label><textarea class="textarea code" rows="5" value=${f.setup} onInput=${(ev) => up('setup')(ev.target.value)}
        placeholder=${'One "Key: value" per line\nTrain data: 3,951 h sim\nSteps: 80k\nSeeds: 1'}></textarea></div>

      <div class="field full"><label>Results</label>
        ${f.results.map((r, i) => {
          const t = parseTable(r.tsv);
          return html`<div class="card pad col" style="gap:10px;margin-bottom:10px">
            <div class="row"><input class="input sm" value=${r.title} onInput=${(ev) => upRes(i, { title: ev.target.value })} placeholder="Table title, e.g. Velocity RMSE at 0.1 s (m/s)" />
              <button class="btn ghost icon sm" title="Remove table" onClick=${() => setF({ ...f, results: f.results.filter((_, j) => j !== i) })}><${Icon} name="trash" size=${14} /></button></div>
            <textarea class="textarea code" rows="5" value=${r.tsv} onInput=${(ev) => upRes(i, { tsv: ev.target.value })}
              placeholder=${'Paste from Google Sheets / Excel, CSV, or a Markdown table.\nFirst row = column names, first column = row labels.'}></textarea>
            ${t && t.columns.length ? html`<div class="row wrap small" style="gap:10px"><span class="muted">Better is:</span>
              ${t.columns.map((c, j) => html`<span class="row" style="gap:4px">${c.label}
                <select class="select sm" style="width:auto" value=${r.better[j] || ''} onChange=${(ev) => { const b = [...r.better]; b[j] = ev.target.value; upRes(i, { better: b }); }}>
                  <option value="">—</option><option value="lower">lower ↓</option><option value="higher">higher ↑</option></select></span>`)}</div>
              <div class="row wrap small" style="gap:8px"><span class="muted">Reference rows (not ranked):</span>
                ${t.rows.map((row) => html`<label class="row" style="gap:4px"><input type="checkbox" class="check" checked=${r.baseline.includes(row.label)}
                  onChange=${(ev) => upRes(i, { baseline: ev.target.checked ? [...r.baseline, row.label] : r.baseline.filter((x) => x !== row.label) })} />${row.label}</label>`)}</div>
              <div class="card pad" style="background:var(--surface-2)"><${ResultTable} table=${{ ...t, columns: t.columns.map((c, j) => ({ ...c, better: r.better[j] || undefined })),
                rows: t.rows.map((row) => ({ ...row, baseline: r.baseline.includes(row.label) })) }} /></div>` : null}
            <input class="input sm" value=${r.caption} onInput=${(ev) => upRes(i, { caption: ev.target.value })} placeholder="Caption: metric, seeds, what the rows mean" />
          </div>`;
        })}
        <button type="button" class="btn sm" style="align-self:flex-start" onClick=${() => setF({ ...f, results: [...f.results, { title: '', caption: '', tsv: '', better: [], baseline: [] }] })}>
          <${Icon} name="plus" size=${14} />Add result table</button></div>

      <div class="field full"><label>Conclusion</label><${MdEditor} value=${f.conclusion} onInput=${up('conclusion')} rows=${3} placeholder="What did we learn, how sure are we (seeds, noise), what next?" /></div>
      <div class="field full"><label>Figures</label>
        <div class="row wrap" style="gap:6px">${f.figures.map((p) => html`<span class="tag">${p.split('/').pop()}
          <button class="btn ghost icon sm" style="height:16px;width:16px" onClick=${() => up('figures')(f.figures.filter((x) => x !== p))}><${Icon} name="x" size=${11} /></button></span>`)}
          <label class="btn sm"><${Icon} name="upload" size=${14} />Upload image<input type="file" accept="image/*" hidden
            onChange=${async (ev) => { const file = ev.target.files[0]; if (!file) return; const p = await uploadFigure(file); setF((x) => ({ ...x, figures: [...x.figures, p] })); }} /></label>
          ${db.figures.length ? html`<select class="select sm" style="width:auto" value="" onChange=${(ev) => ev.target.value && up('figures')([...f.figures, ev.target.value])}>
            <option value="">Pick an existing figure…</option>${db.figures.filter((p) => !f.figures.includes(p)).map((p) => html`<option value=${p}>${p.split('/').pop()}</option>`)}</select>` : null}</div></div>
      <div class="field"><label>Runs / job ids</label><textarea class="textarea code" rows="3" value=${f.runs} onInput=${(ev) => up('runs')(ev.target.value)} placeholder="one per line" /></div>
      <div class="field"><label>Source of the numbers</label><input class="input" value=${f.source} onInput=${(ev) => up('source')(ev.target.value)} placeholder="reports/arch_study/README.md §12" /></div>
    </div></${Modal}>`;
}
