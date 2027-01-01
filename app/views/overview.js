import { html, useMemo } from '../vendor/preact-htm.js?v=fc9f836-1798772445';
import { getMe } from '../store.js?v=fc9f836-1798772445';
import { Icon, Avatar, Avatars, StatusPill, TASK_STATUS, EXP_STATUS, DEC_STATUS, VARIANT_STATUS, fmtDate, ago, daysUntil, Md, Empty, personName } from '../ui.js?v=fc9f836-1798772445';

const greet = () => { const h = new Date().getHours(); return h < 5 ? 'Working late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };

export function Overview({ s, Topbar }) {
  const { db } = s;
  const me = getMe();
  const open = db.tasks.filter((t) => t.status !== 'done');
  const mine = me ? open.filter((t) => (t.assignees || []).includes(me.id)) : [];
  const focusTasks = (mine.length ? mine : open)
    .sort((a, b) => (a.priority || 'P9').localeCompare(b.priority || 'P9') || String(a.due || '9999').localeCompare(String(b.due || '9999')))
    .slice(0, 7);
  const running = db.experiments.filter((e) => e.status === 'running');
  const recentExp = [...db.experiments].filter((e) => e.status === 'done' || e.status === 'failed')
    .sort((a, b) => String(b.finished || b.started || '').localeCompare(String(a.finished || a.started || ''))).slice(0, 5);
  const nextMs = db.milestones.filter((m) => m.status !== 'done' && m.date).sort((a, b) => a.date.localeCompare(b.date));
  const deadline = db.milestones.find((m) => /arxiv/i.test(m.title) && m.status !== 'done') || nextMs[nextMs.length - 1];
  const statusDocs = db.docs.filter((d) => d.root === 'handoffs' && d.folder === 'shared/status');
  const decisions = [...db.decisions].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 4);
  const done7 = db.tasks.filter((t) => t.status === 'done' && t.updated && (Date.now() - new Date(t.updated)) / 864e5 <= 7).length;

  return html`
  <${Topbar} crumbs=${[{ label: 'Overview' }]} />
  <div class="page">
    <div class="page-head hello"><div><h1>${greet()}${me ? `, ${me.name.split(' ')[0]}` : ''}</h1>
      <p>${open.length} open tasks · ${running.length} experiments running · ${db.experiments.filter((e) => e.status === 'done').length} results logged</p></div>
      <span class="spacer"></span>
      <a class="btn" href="#/handoffs"><${Icon} name="bot" />Agent context</a>
      <a class="btn primary" href="#/tasks?new=1"><${Icon} name="plus" />New task</a></div>

    <div class="stats">
      ${deadline ? html`<div class="card stat countdown"><div class="label"><${Icon} name="flag" size=${13} />${deadline.title}</div>
        <div class="value">${Math.max(0, daysUntil(deadline.date))} days</div><div class="sub">${fmtDate(deadline.date, { month: 'long', day: 'numeric', year: 'numeric' })}</div></div>` : null}
      <a class="card stat link" href="#/tasks" style="text-decoration:none;color:inherit"><div class="label"><${Icon} name="tasks" size=${13} />Open tasks</div>
        <div class="value">${open.length}</div><div class="sub">${done7} done in the last 7 days</div></a>
      <a class="card stat link" href="#/tasks?status=doing" style="text-decoration:none;color:inherit"><div class="label"><span class="dot" style="background:var(--blue)"></span>In progress</div>
        <div class="value">${open.filter((t) => t.status === 'doing').length}</div><div class="sub">${open.filter((t) => t.status === 'blocked').length} blocked</div></a>
      <a class="card stat link" href="#/experiments?status=running" style="text-decoration:none;color:inherit"><div class="label"><${Icon} name="flask" size=${13} />Running experiments</div>
        <div class="value">${running.length}</div><div class="sub">${db.experiments.filter((e) => e.status === 'planned').length} planned</div></a>
      <a class="card stat link" href="#/directions" style="text-decoration:none;color:inherit"><div class="label"><${Icon} name="compass" size=${13} />Directions</div>
        <div class="value">${db.directions.length}</div><div class="sub">${db.directions.reduce((a, d) => a + (d.variants || []).length, 0)} variants tried</div></a>
    </div>

    ${nextMs.length || db.milestones.length ? html`<div class="card" style="margin-bottom:16px">
      <div class="card-head"><${Icon} name="flag" /><h3>Roadmap</h3><span class="spacer"></span><a class="small" href="#/roadmap">Open roadmap →</a></div>
      <div class="timeline-strip">${db.milestones.map((m) => html`<div class=${`tl-node ${m.status}`} title=${m.title}>
        <div class="knob"></div><div class="t ellipsis">${m.title}</div><div class="d">${fmtDate(m.date)}</div></div>`)}</div></div>` : null}

    <div class="ov-grid">
      <div class="col" style="gap:16px">
        <div class="card"><div class="card-head"><${Icon} name="listcheck" /><h3>${mine.length ? 'My open tasks' : 'Top open tasks'}</h3>
          <span class="spacer"></span><a class="small" href="#/tasks">All tasks →</a></div>
          <div class="list">${focusTasks.length ? focusTasks.map((t) => html`<a class="list-item link" href=${`#/tasks/${t.id}`} style="color:inherit;text-decoration:none">
            <span class=${`prio ${t.priority || 'P3'}`}>${t.priority || 'P3'}</span>
            <span class="title ellipsis grow">${t.title}</span>
            ${t.due ? html`<span class=${`small ${daysUntil(t.due) < 0 ? '' : 'muted'}`} style=${daysUntil(t.due) < 0 ? 'color:var(--red);font-weight:600' : ''}>${fmtDate(t.due)}</span>` : null}
            <${StatusPill} list=${TASK_STATUS} value=${t.status} sm />
            <${Avatars} ids=${t.assignees || []} size=${20} /></a>`) : html`<${Empty} icon="check" title="Nothing open" text="Enjoy it while it lasts." />`}</div></div>

        <div class="card"><div class="card-head"><${Icon} name="flask" /><h3>Latest results</h3><span class="spacer"></span><a class="small" href="#/experiments">Experiment log →</a></div>
          <div class="list">${recentExp.length ? recentExp.map((e) => html`<a class="list-item link" href=${`#/experiments/${e.id}`} style="color:inherit;text-decoration:none;align-items:flex-start">
            <span class="idchip" style="padding-top:2px">${e.id}</span>
            <div class="grow"><div class="title">${e.title}</div>
              <div class="muted small" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${(e.conclusion || '').replace(/[*_`#]/g, '')}</div></div>
            <span class="muted small nowrap">${fmtDate(e.finished || e.started)}</span></a>`) : html`<${Empty} icon="flask" title="No results yet" />`}</div></div>

        ${running.length ? html`<div class="card"><div class="card-head"><span class="dot busy"></span><h3>Running now</h3></div>
          <div class="list">${running.map((e) => html`<a class="list-item link" href=${`#/experiments/${e.id}`} style="color:inherit;text-decoration:none">
            <span class="idchip">${e.id}</span><span class="title ellipsis grow">${e.title}</span>
            ${e.owner ? html`<${Avatar} id=${e.owner} size=${20} />` : null}</a>`)}</div></div>` : null}
      </div>

      <div class="col" style="gap:16px">
        <div class="card"><div class="card-head"><${Icon} name="bot" /><h3>Team status</h3><span class="spacer"></span><a class="small" href="#/handoffs/shared/status">Handoffs →</a></div>
          <div class="list">${statusDocs.length ? statusDocs.map((d) => {
            const id = d.name.replace(/\.md$/, '');
            const first = d.body.split('\n').map((l) => l.replace(/^[#>*\-\s]+/, '').trim()).find((l) => l && !/^current focus$/i.test(l)) || '';
            return html`<a class="list-item link" href=${`#/handoffs/${d.path.split('/').slice(1).join('/')}`} style="color:inherit;text-decoration:none;align-items:flex-start">
              <${Avatar} id=${d.meta.author || id} size=${28} />
              <div class="grow"><div class="row"><b>${personName(d.meta.author || id)}</b><span class="spacer"></span><span class="muted small">${ago(d.meta.date)}</span></div>
                <div class="small" style="color:var(--text-2);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${d.meta.title || first}</div></div></a>`;
          }) : html`<${Empty} icon="bot" title="No status files yet" text="Each teammate's agent writes handoffs/shared/status/<id>.md" />`}</div></div>

        <div class="card"><div class="card-head"><${Icon} name="branch" /><h3>Recent decisions</h3><span class="spacer"></span><a class="small" href="#/decisions">All →</a></div>
          <div class="list">${decisions.map((d) => html`<a class="list-item link" href=${`#/decisions?focus=${d.id}`} style="color:inherit;text-decoration:none;align-items:flex-start">
            <div class="grow"><div class="title">${d.title}</div><div class="muted small">${fmtDate(d.date)}</div></div>
            <${StatusPill} list=${DEC_STATUS} value=${d.status} sm /></a>`)}
            ${!decisions.length ? html`<${Empty} icon="branch" title="No decisions recorded" />` : null}</div></div>

        ${s.commits.length ? html`<div class="card"><div class="card-head"><${Icon} name="activity" /><h3>Activity</h3></div>
          <div class="list">${s.commits.slice(0, 8).map((c) => html`<a class="list-item link" href=${c.html_url} target="_blank" style="color:inherit;text-decoration:none;align-items:flex-start">
            ${c.author?.avatar_url ? html`<span class="avatar" style="width:22px;height:22px"><img src=${c.author.avatar_url} alt="" /></span>` : html`<span class="avatar" style="width:22px;height:22px;background:var(--gray)">·</span>`}
            <div class="grow"><div class="small ellipsis" style="font-weight:550">${c.commit.message.split('\n')[0].replace(/ \(via hub.*\)$/, '')}</div>
              <div class="muted small">${c.author?.login || c.commit.author?.name} · ${ago(c.commit.author?.date)}</div></div></a>`)}</div></div>` : null}
      </div>
    </div>
  </div>`;
}
