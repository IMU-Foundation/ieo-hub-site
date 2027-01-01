// Shared UI components.
import { html, useState, useEffect, useRef, useMemo } from './vendor/preact-htm.js?v=fc9f836-1798772445';
import { marked } from './vendor/marked.js?v=fc9f836-1798772445';
import DOMPurify from './vendor/purify.js?v=fc9f836-1798772445';
import { hub, find, imageUrl } from './store.js?v=fc9f836-1798772445';

marked.setOptions({ gfm: true, breaks: false });

// ---------------------------------------------------------------- icons (Lucide-style, ISC)
const P = {
  overview: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  tasks: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 7v7"/><path d="M12 7v4"/><path d="M16 7v9"/>',
  flask: '<path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/>',
  compass: '<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/>',
  branch: '<line x1="6" x2="6" y1="3" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
  bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>',
  calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  left: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  pencil: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8M16 13H8M16 17H8"/>',
  listcheck: '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8M13 12h8M13 18h8"/>',
  list: '<path d="M3 12h18M3 6h18M3 18h18"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
  sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  lightbulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6M10 22h4"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  table: '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18M3 15h18"/>',
  github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>',
  logo: '<path d="M3 17c3-1 4-9 9-9s6 8 9 9"/><circle cx="12" cy="8" r="2.2" fill="currentColor" stroke="none"/><path d="M4 21h16"/>',
};
export const Icon = ({ name, size = 16, stroke = 2, style }) =>
  html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${stroke}
    stroke-linecap="round" stroke-linejoin="round" style=${{ flex: 'none', ...style }} aria-hidden="true"
    dangerouslySetInnerHTML=${{ __html: P[name] || '' }}></svg>`;

// ---------------------------------------------------------------- formatting
export function fmtDate(d, opts) {
  if (!d) return '';
  const x = new Date(String(d).length === 10 ? d + 'T12:00:00' : d);
  if (isNaN(x)) return String(d);
  return x.toLocaleDateString('en-US', opts || { month: 'short', day: 'numeric', year: x.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
}
export function ago(d) {
  if (!d) return '';
  const s = (Date.now() - new Date(String(d).length === 10 ? d + 'T12:00:00' : d).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`;
  return fmtDate(d);
}
export const daysUntil = (d) => Math.ceil((new Date(d + 'T23:59:59') - Date.now()) / 86400000);

// ---------------------------------------------------------------- vocabularies
export const TASK_STATUS = [
  { id: 'backlog', label: 'Backlog', tone: 'gray', color: 'var(--gray)' },
  { id: 'todo', label: 'To do', tone: 'slate', color: 'var(--slate)' },
  { id: 'doing', label: 'In progress', tone: 'blue', color: 'var(--blue)' },
  { id: 'blocked', label: 'Blocked', tone: 'red', color: 'var(--red)' },
  { id: 'review', label: 'Review', tone: 'violet', color: 'var(--violet)' },
  { id: 'done', label: 'Done', tone: 'green', color: 'var(--green)' },
];
export const EXP_STATUS = [
  { id: 'planned', label: 'Planned', tone: 'slate', color: 'var(--slate)' },
  { id: 'running', label: 'Running', tone: 'blue', color: 'var(--blue)' },
  { id: 'done', label: 'Done', tone: 'green', color: 'var(--green)' },
  { id: 'failed', label: 'Failed', tone: 'red', color: 'var(--red)' },
  { id: 'abandoned', label: 'Abandoned', tone: 'gray', color: 'var(--gray)' },
];
export const VARIANT_STATUS = [
  { id: 'adopted', label: 'Adopted', tone: 'green', color: 'var(--green)' },
  { id: 'promising', label: 'Promising', tone: 'teal', color: 'var(--teal)' },
  { id: 'running', label: 'Running', tone: 'blue', color: 'var(--blue)' },
  { id: 'inconclusive', label: 'Inconclusive', tone: 'amber', color: 'var(--amber)' },
  { id: 'planned', label: 'Planned', tone: 'slate', color: 'var(--slate)' },
  { id: 'rejected', label: 'Rejected', tone: 'red', color: 'var(--red)' },
];
export const DIR_STATUS = [
  { id: 'active', label: 'Active', tone: 'blue' },
  { id: 'settled', label: 'Settled', tone: 'green' },
  { id: 'parked', label: 'Parked', tone: 'gray' },
];
export const DEC_STATUS = [
  { id: 'active', label: 'Active', tone: 'green' },
  { id: 'revisit', label: 'Provisional', tone: 'amber' },
  { id: 'superseded', label: 'Superseded', tone: 'gray' },
];
export const MS_STATUS = [
  { id: 'done', label: 'Done', tone: 'green' },
  { id: 'active', label: 'Active', tone: 'accent' },
  { id: 'upcoming', label: 'Upcoming', tone: 'slate' },
];
export const PRIORITIES = [
  { id: 'P0', label: 'P0 · urgent' }, { id: 'P1', label: 'P1 · this week' },
  { id: 'P2', label: 'P2 · soon' }, { id: 'P3', label: 'P3 · someday' },
];
// Four research areas (from the talk deck's next-steps slide) plus the paper/project work.
export const AREAS = [
  { id: 'inputs', label: 'Inputs & tokens', short: 'Inputs', color: '#0891b2', text: 'What the network sees: gravity, time encoding, joint pose, tokens, input ablations.' },
  { id: 'model', label: 'Model & training', short: 'Model', color: '#7c3aed', text: 'Output head and anchor, loss, window length, network size and details.' },
  { id: 'sim', label: 'Simulation data', short: 'Sim data', color: '#d97706', text: 'How much and which sim data: diversity, simulators, robot types, multi-robot training.' },
  { id: 'eval', label: 'Evaluation & adaptation', short: 'Eval', color: '#059669', text: 'Baselines on the same data, fine-tuning and online adaptation, slippage, calibration.' },
  { id: 'paper', label: 'Paper & project', short: 'Paper', color: '#64748b', text: 'Writing, release, data access, onboarding.' },
];
export const areaOf = (id) => AREAS.find((a) => a.id === id);
export function AreaChip({ id, short }) {
  const a = areaOf(id);
  if (!a) return null;
  return html`<span class="tag area" style=${{ '--c': a.color }}><i></i>${short ? a.short : a.label}</span>`;
}
export const HEADS = ['(a) End-to-end, raw input', '(b) End-to-end, kinematics input', '(c) Mixture',
  '(d) Product of experts', '(e) Residual', 'several (compared)', 'n/a'];
export const RES_CATEGORIES = ['Slides', 'Code', 'Data', 'Cluster', 'Papers', 'Docs', 'Other'];
export const vocab = (list, id) => list.find((x) => x.id === id) || { id, label: id || '—', tone: 'gray', color: 'var(--gray)' };

export const StatusPill = ({ list, value, sm }) => {
  const s = vocab(list, value);
  return html`<span class=${`pill ${s.tone} ${sm ? 'sm' : ''}`}><span class="pdot"></span>${s.label}</span>`;
};

// ---------------------------------------------------------------- people
const PALETTE = ['#6366f1', '#0ea5a4', '#f59e0b', '#ef4444', '#8b5cf6', '#10b981', '#ec4899', '#3b82f6', '#f97316', '#14b8a6'];
export function personColor(p) {
  if (p?.color) return p.color;
  const s = String(p?.id || p || '');
  let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
const initials = (n) => (n || '?').split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
export function Avatar({ id, person, size = 24, title }) {
  const p = person || find('people', id) || { id, name: id };
  return html`<span class="avatar" title=${title || p.name || p.id}
    style=${{ width: size + 'px', height: size + 'px', fontSize: Math.round(size * 0.4) + 'px', background: personColor(p) }}>
    ${p.github ? html`<img src=${`https://github.com/${p.github}.png?size=${size * 2}`} alt="" onError=${(e) => e.target.remove()} />` : null}
    ${initials(p.name || p.id)}</span>`;
}
export const Avatars = ({ ids = [], size = 22, max = 4 }) =>
  html`<span class="avatars">${ids.slice(0, max).map((id) => html`<${Avatar} key=${id} id=${id} size=${size} />`)}
  ${ids.length > max ? html`<span class="avatar" style=${{ width: size + 'px', height: size + 'px', fontSize: '10px', background: 'var(--gray)' }}>+${ids.length - max}</span>` : null}</span>`;
export const personName = (id) => find('people', id)?.name || id || '';

// ---------------------------------------------------------------- id chips (cross links)
const KIND_BY_PREFIX = { T: ['tasks', 'tasks'], E: ['experiments', 'experiments'], D: ['decisions', 'decisions'], M: ['milestones', 'roadmap'] };
export function idHref(id) {
  const k = KIND_BY_PREFIX[String(id)[0]];
  if (!k) return null;
  return k[0] === 'decisions' ? `#/decisions?focus=${id}` : k[0] === 'milestones' ? '#/roadmap' : `#/${k[1]}/${id}`;
}
export function IdChip({ id, withTitle }) {
  const k = KIND_BY_PREFIX[String(id)[0]];
  const item = k && find(k[0], id);
  const href = idHref(id);
  return html`<a class=${withTitle ? 'pill outline link' : 'idchip'} href=${href} title=${item?.title || ''}>
    ${withTitle ? html`<span class="mono" style="font-size:11px;color:var(--muted)">${id}</span> <span class="ellipsis" style="max-width:260px">${item?.title || 'missing'}</span>` : id}</a>`;
}
export function DirChip({ id }) {
  const d = find('directions', id);
  if (!id) return null;
  return html`<a class="tag" href=${`#/directions/${id}`} style="text-decoration:none">${d?.title || id}</a>`;
}

// ---------------------------------------------------------------- markdown
function linkifyIds(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement.closest('a,code,pre') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const nodes = [];
  while (walker.nextNode()) if (/\b[TED]-\d{4}\b/.test(walker.currentNode.nodeValue)) nodes.push(walker.currentNode);
  for (const n of nodes) {
    const frag = document.createDocumentFragment();
    let last = 0; const s = n.nodeValue;
    for (const m of s.matchAll(/\b([TED]-\d{4})\b/g)) {
      frag.append(s.slice(last, m.index));
      const a = document.createElement('a'); a.href = idHref(m[1]); a.textContent = m[1]; a.className = 'idref';
      frag.append(a); last = m.index + m[0].length;
    }
    frag.append(s.slice(last)); n.replaceWith(frag);
  }
}
export function Md({ text, compact, className = '' }) {
  const ref = useRef();
  const out = useMemo(() => DOMPurify.sanitize(marked.parse(String(text || ''))), [text]);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    linkifyIds(el);
    el.querySelectorAll('a[href^="http"]').forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });
    el.querySelectorAll('img').forEach(async (img) => {
      const src = img.getAttribute('src') || '';
      if (/^(https?:|data:|blob:)/.test(src)) return;
      try { img.src = await imageUrl(src); } catch {}
    });
  }, [out]);
  return html`<div ref=${ref} class=${`md ${compact ? 'compact' : ''} ${className}`} dangerouslySetInnerHTML=${{ __html: out }}></div>`;
}
export function RepoImage({ path, alt, onClick }) {
  const [src, setSrc] = useState(null);
  useEffect(() => { let on = true; imageUrl(path).then((u) => on && setSrc(u)).catch(() => {}); return () => { on = false; }; }, [path]);
  return src ? html`<img src=${src} alt=${alt || path} onClick=${() => onClick?.(src)} />` : html`<div class="card" style="height:140px;display:grid;place-items:center;color:var(--muted)"><${Icon} name="image" size=${20} /></div>`;
}

// ---------------------------------------------------------------- overlays
export function Modal({ title, onClose, children, footer, wide }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [onClose]);
  return html`<div class="overlay" onMouseDown=${(e) => e.target === e.currentTarget && onClose()}>
    <div class=${`modal ${wide ? 'wide' : ''}`} role="dialog" aria-label=${title}>
      <div class="modal-head"><h2>${title}</h2><span class="spacer"></span>
        <button class="btn ghost icon sm" onClick=${onClose} aria-label="Close"><${Icon} name="x" /></button></div>
      <div class="modal-body">${children}</div>
      ${footer ? html`<div class="modal-foot">${footer}</div>` : null}
    </div></div>`;
}
export function Drawer({ onClose, head, children }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && !e.target.closest('input,textarea,select') && onClose();
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [onClose]);
  return html`<div class="drawer-wrap" onMouseDown=${(e) => e.target === e.currentTarget && onClose()}>
    <aside class="drawer"><div class="drawer-head">${head}<span class="spacer"></span>
      <button class="btn ghost icon sm" onClick=${onClose} aria-label="Close"><${Icon} name="x" /></button></div>
      <div class="drawer-body">${children}</div></aside></div>`;
}
export function Lightbox({ src, onClose }) {
  return src ? html`<div class="lightbox" onClick=${onClose}><img src=${src} /></div>` : null;
}
export function Confirm({ text, onYes, onClose, yes = 'Delete' }) {
  return html`<${Modal} title="Are you sure?" onClose=${onClose}
    footer=${html`<button class="btn" onClick=${onClose}>Cancel</button>
      <button class="btn danger" onClick=${async () => { await onYes(); onClose(); }}>${yes}</button>`}>
    <p style="margin:0">${text}</p></${Modal}>`;
}

export function Empty({ icon = 'sparkles', title, text, action }) {
  return html`<div class="empty"><div class="ic"><${Icon} name=${icon} size=${20} /></div>
    <h3>${title}</h3>${text ? html`<div>${text}</div>` : null}${action ? html`<div style="margin-top:14px">${action}</div>` : null}</div>`;
}

export function Toasts() {
  return html`<div class="toasts">${hub.state.toasts.map((t) => html`<div key=${t.id} class=${`toast ${t.kind}`}>
    <${Icon} name=${t.kind === 'error' ? 'alert' : 'check'} />${t.text}</div>`)}</div>`;
}

// ---------------------------------------------------------------- form controls
export function MdEditor({ value, onInput, rows = 8, placeholder }) {
  const [tab, setTab] = useState('write');
  return html`<div class="col" style="gap:6px">
    <div class="seg" style="align-self:flex-start">
      <button class=${tab === 'write' ? 'on' : ''} onClick=${() => setTab('write')} type="button">Write</button>
      <button class=${tab === 'preview' ? 'on' : ''} onClick=${() => setTab('preview')} type="button">Preview</button></div>
    ${tab === 'write'
      ? html`<textarea class="textarea" rows=${rows} value=${value || ''} placeholder=${placeholder || 'Markdown supported'}
          onInput=${(e) => onInput(e.target.value)}></textarea>`
      : html`<div class="card pad" style="min-height:90px"><${Md} text=${value || '*Nothing yet*'} compact /></div>`}
  </div>`;
}
export function PeoplePicker({ value = [], onChange, single }) {
  const people = hub.state.db.people;
  const toggle = (id) => onChange(single ? [id] : value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return html`<div class="row wrap" style="gap:6px">
    ${people.map((p) => html`<button type="button" key=${p.id} onClick=${() => toggle(p.id)}
      class=${`pill ${value.includes(p.id) ? 'accent' : 'outline'} link`} style="height:26px;border:1px solid var(--border);cursor:pointer">
      <${Avatar} person=${p} size=${18} /> ${p.name || p.id}</button>`)}
    ${!people.length ? html`<span class="muted small">Add people on the Team page first.</span>` : null}
  </div>`;
}
export function Select({ value, onChange, options, className = '', placeholder }) {
  return html`<select class=${`select ${className}`} value=${value ?? ''} onChange=${(e) => onChange(e.target.value)}>
    ${placeholder != null ? html`<option value="">${placeholder}</option>` : null}
    ${options.map((o) => (typeof o === 'string' ? html`<option value=${o}>${o}</option>` : html`<option value=${o.id}>${o.label}</option>`))}
  </select>`;
}
export function Menu({ items, children, align = 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef();
  useEffect(() => {
    if (!open) return;
    const f = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', f); return () => document.removeEventListener('mousedown', f);
  }, [open]);
  return html`<span class="rel" ref=${ref}>
    <span onClick=${() => setOpen(!open)}>${children}</span>
    ${open ? html`<div class="menu" style=${{ [align]: 0, top: '110%' }}>
      ${items.filter(Boolean).map((it) => html`<button class=${it.danger ? 'danger' : ''} style=${it.danger ? 'color:var(--red)' : ''}
        onClick=${() => { setOpen(false); it.onClick(); }}>${it.icon ? html`<${Icon} name=${it.icon} />` : null}${it.label}</button>`)}
    </div>` : null}</span>`;
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    const ta = document.createElement('textarea'); ta.value = text; document.body.append(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  }
}

/** Parse a pasted table (TSV from a spreadsheet, CSV, or a Markdown table). */
export function parseTable(text) {
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trimEnd()).filter((l) => l.trim() && !/^\s*\|?\s*:?-{2,}/.test(l));
  if (!lines.length) return null;
  const sep = lines[0].includes('\t') ? '\t' : lines[0].includes('|') ? '|' : ',';
  const split = (l) => {
    let cells = l.split(sep).map((c) => c.trim());
    if (sep === '|') { if (cells[0] === '') cells = cells.slice(1); if (cells[cells.length - 1] === '') cells = cells.slice(0, -1); }
    return cells;
  };
  const head = split(lines[0]);
  const rows = lines.slice(1).map(split);
  const num = (c) => {
    if (c === '' || c == null) return null;
    const s = c.replace(/[*_]/g, '').replace(/^\./, '0.').replace(/^-\./, '-0.');
    return /^-?\d+(\.\d+)?(e-?\d+)?$/i.test(s) ? Number(s) : c.replace(/[*_]/g, '');
  };
  return {
    columns: head.slice(1).map((label) => ({ label })),
    rows: rows.map((r) => ({ label: (r[0] || '').replace(/[*_]/g, ''), values: head.slice(1).map((_, i) => num(r[i + 1] ?? '')) })),
  };
}
export function tableToTsv(t) {
  const fmt = (v) => (v == null ? '' : String(v));
  return [['', ...t.columns.map((c) => c.label)].join('\t'), ...t.rows.map((r) => [r.label, ...r.values.map(fmt)].join('\t'))].join('\n');
}

/** Result table with automatic best / second-best highlighting. */
export function ResultTable({ table }) {
  const cols = table.columns || [];
  const rows = table.rows || [];
  const rank = cols.map((c, j) => {
    if (!c.better) return {};
    const vals = rows.filter((r) => !r.baseline).map((r) => r.values?.[j]).filter((v) => typeof v === 'number');
    const uniq = [...new Set(vals)].sort((a, b) => (c.better === 'higher' ? b - a : a - b));
    return { best: uniq[0], second: uniq[1] };
  });
  const fmt = (v) => (v == null || v === '' ? '–' : typeof v === 'number' ? (Math.abs(v) < 1 && v !== 0 ? String(v).replace(/^(-?)0\./, '$1.') : String(v)) : v);
  return html`<div class="table-wrap"><table class="res">
    <thead><tr><th></th>${cols.map((c) => html`<th>${c.label}${c.better ? html`<span class="dir">${c.better === 'higher' ? '↑' : '↓'}</span>` : null}</th>`)}</tr></thead>
    <tbody>${rows.map((r) => html`<tr class=${r.baseline ? 'baseline' : ''}>
      <td>${r.label}${r.note ? html` <span class="muted small">· ${r.note}</span>` : null}</td>
      ${cols.map((c, j) => {
        const v = r.values?.[j];
        const cls = typeof v !== 'number' && v ? 'txt' : !r.baseline && typeof v === 'number' ? (v === rank[j].best ? 'best' : v === rank[j].second ? 'second' : '') : '';
        return html`<td class=${cls}>${fmt(v)}</td>`;
      })}</tr>`)}</tbody></table></div>`;
}
