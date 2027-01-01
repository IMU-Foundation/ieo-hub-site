import { html, useState } from '../vendor/preact-htm.js?v=3a00a0c-1798772229';
import { updateItem, createItem, deleteItem, slugify } from '../store.js?v=3a00a0c-1798772229';
import { Icon, Modal, Confirm, Select, Empty, RES_CATEGORIES, Menu } from '../ui.js?v=3a00a0c-1798772229';

const CAT_ICON = { Slides: 'image', Code: 'branch', Data: 'table', Cluster: 'activity', Papers: 'file', Docs: 'file', Other: 'link' };

export function Resources({ s, Topbar }) {
  const { db } = s;
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const cats = [...new Set([...RES_CATEGORIES, ...db.resources.map((r) => r.category || 'Other')])].filter((c) => db.resources.some((r) => (r.category || 'Other') === c));
  return html`
  <${Topbar} crumbs=${[{ label: 'Resources' }]} />
  <div class="page">
    <div class="page-head"><div><h1>Resources</h1><p>Slides, code, datasets, cluster paths and papers everyone needs.</p></div>
      <span class="spacer"></span><button class="btn primary" onClick=${() => setEditing({})}><${Icon} name="plus" />Add link</button></div>
    ${cats.length ? cats.map((c) => html`<div class="section"><h2><${Icon} name=${CAT_ICON[c] || 'link'} size=${14} />${c}</h2>
      <div class="grid auto">${db.resources.filter((r) => (r.category || 'Other') === c).map((r) => html`<div class="card pad row" style="align-items:flex-start;gap:12px">
        <div class="icbox"><${Icon} name=${CAT_ICON[c] || 'link'} /></div>
        <div class="grow" style="min-width:0">${r.url ? html`<a href=${r.url} target="_blank" style="font-weight:600">${r.title} <${Icon} name="external" size=${12} /></a>` : html`<b>${r.title}</b>`}
          ${r.note ? html`<div class="small" style="color:var(--text-2);margin-top:2px">${r.note}</div>` : null}
          ${r.url && !/^https?:/.test(r.url) ? null : r.url ? html`<div class="muted small ellipsis">${r.url.replace(/^https?:\/\//, '')}</div>` : null}
          ${r.path ? html`<div class="mono small" style="word-break:break-all;margin-top:4px">${r.path}</div>` : null}</div>
        <${Menu} items=${[{ label: 'Edit', icon: 'pencil', onClick: () => setEditing(r) }, { label: 'Delete', icon: 'trash', danger: true, onClick: () => setConfirm(r) }]}>
          <button class="btn ghost icon sm"><${Icon} name="more" /></button></${Menu}></div>`)}</div></div>`)
      : html`<div class="card"><${Empty} icon="link" title="No resources yet" /></div>`}
  </div>
  ${editing ? html`<${ResourceEditor} r=${editing} onClose=${() => setEditing(null)} />` : null}
  ${confirm ? html`<${Confirm} text=${`Delete “${confirm.title}”?`} onClose=${() => setConfirm(null)} onYes=${() => deleteItem(confirm, `resources: delete ${confirm.id}`)} />` : null}`;
}

function ResourceEditor({ r, onClose }) {
  const isNew = !r.id;
  const [f, setF] = useState({ title: r.title || '', url: r.url || '', path: r.path || '', category: r.category || 'Other', note: r.note || '' });
  const up = (k) => (x) => setF({ ...f, [k]: x });
  const submit = async () => {
    const o = { ...f, url: f.url || undefined, path: f.path || undefined };
    if (isNew) await createItem('resources', { id: slugify(f.title), ...o }, `resources: add ${slugify(f.title)}`);
    else await updateItem(r, (x) => Object.assign(x, o), `resources: ${r.id} edit`);
    onClose();
  };
  return html`<${Modal} title=${isNew ? 'Add a resource' : 'Edit resource'} onClose=${onClose}
    footer=${html`<button class="btn" onClick=${onClose}>Cancel</button><button class="btn primary" disabled=${!f.title.trim()} onClick=${submit}>Save</button>`}>
    <div class="form-grid">
      <div class="field full"><label>Title</label><input class="input" value=${f.title} onInput=${(e) => up('title')(e.target.value)} /></div>
      <div class="field full"><label>URL</label><input class="input" value=${f.url} onInput=${(e) => up('url')(e.target.value)} placeholder="https://…" /></div>
      <div class="field full"><label>Path (cluster / repo)</label><input class="input" value=${f.path} onInput=${(e) => up('path')(e.target.value)} placeholder="/groups/…" /></div>
      <div class="field"><label>Category</label><${Select} value=${f.category} onChange=${up('category')} options=${RES_CATEGORIES} /></div>
      <div class="field full"><label>Note</label><input class="input" value=${f.note} onInput=${(e) => up('note')(e.target.value)} /></div>
    </div></${Modal}>`;
}
