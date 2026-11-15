// Reference pages: a readable `man` built from Shell.doc data. Exposes window.Reference.render(cmd, query).
(function () {
  'use strict';

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const plain = (html) => String(html || '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const GROUPS = ['Text', 'Files', 'Processes', 'Version control', 'Data & cloud'];

  // Commands each task's solution uses (first word of every pipeline segment; xargs CMD counts CMD too).
  function commandsOf(line) {
    try {
      return [...new Set(Shell.splitPipes(Shell.tokenize(line)).flatMap((seg) => {
        const w = seg.map((t) => t.text);
        return w[0] === 'xargs' && w[1] ? ['xargs', w[1]] : [w[0]];
      }))];
    } catch (e) { return []; }
  }
  // command -> [level ids where a task uses it], in catalog order.
  let usage = null;
  function usedIn(cmd) {
    if (!usage) {
      usage = {};
      Trainer.levels.forEach((lv) => lv.tasks.forEach((t) => commandsOf(t.solution).forEach((c) => {
        usage[c] = usage[c] || [];
        if (!usage[c].includes(lv.id)) usage[c].push(lv.id);
      })));
    }
    return usage[cmd] || [];
  }

  const exBtn = (cmd) => `<button class="recap-cmd" data-cmd="${esc(cmd)}" title="Put in terminal"><code>${esc(cmd)}</code></button>`;
  const rareBadge = '<span class="badge rare" title="Rarely needed: safe to skip">rare</span>';
  const realBadge = '<span class="badge real" title="Exists in real life; not simulated in this trainer">real only</span>';

  function flagTable(flags) {
    if (!flags || !flags.length) return '';
    return `<table class="ref-table"><thead><tr><th>Option</th><th>Meaning</th><th>Example</th></tr></thead><tbody>${flags.map((f) => `
      <tr${f.real ? ' class="is-real"' : ''}>
        <td><code>${esc(f.f)}${f.arg ? ' ' + esc(f.arg) : ''}</code>${f.long ? `<br><code class="dim">${esc(f.long)}</code>` : ''}</td>
        <td>${f.name ? `<b>${esc(f.name)}</b> — ` : ''}${f.d} ${f.rare ? rareBadge : ''} ${f.real ? realBadge : ''}</td>
        <td>${f.ex ? exBtn(f.ex) : ''}</td>
      </tr>`).join('')}</tbody></table>`;
  }

  const search = (query) => `<input id="ref-search" class="ref-search" type="search" placeholder="Search commands and options: -v, ignore case, last field…" value="${esc(query)}" autocomplete="off" spellcheck="false">`;

  function indexPage() {
    const docs = Object.values(Shell.docs());
    const groups = [...GROUPS, ...new Set(docs.map((d) => d.group).filter((g) => !GROUPS.includes(g)))];
    return groups.map((g) => {
      const ds = docs.filter((d) => d.group === g);
      if (!ds.length) return '';
      return `<h3 class="group-name">${esc(g)}</h3><ul class="ref-index">${ds.map((d) => `
        <li><button class="crumb-link" data-ref="${esc(d.name)}"><code>${esc(d.name)}</code></button><span>${d.summary}</span></li>`).join('')}</ul>`;
    }).join('');
  }

  function commandPage(d) {
    const levels = usedIn(d.name).map((id) => Trainer.getLevel(id));
    const modules = Trainer.modules.filter((m) => m.commands.includes(d.name));
    const docs = Shell.docs();
    return `
      <p class="syntax"><code>${esc(d.synopsis)}</code></p>
      <p>${d.summary}</p>
      ${(d.notes || []).map((n) => `<p class="ref-note">💡 ${n}</p>`).join('')}
      ${d.flags && d.flags.length ? `<h3>Options</h3>${flagTable(d.flags)}` : ''}
      ${d.subcommands ? `<h3>Subcommands</h3><div class="ref-subs">${d.subcommands.map((s) => `<button class="chip" data-sub="${esc(s.name)}" onclick="document.getElementById('sub-${esc(s.name)}').scrollIntoView({block:'start'})">${esc(s.name)}</button>`).join(' ')}</div>
        ${d.subcommands.map((s) => `
        <section class="ref-sub" id="sub-${esc(s.name)}">
          <h4><code>${esc(d.name)} ${esc(s.name)}</code> ${s.real ? realBadge : ''}</h4>
          <p>${s.d}</p>
          ${flagTable(s.flags)}
          ${s.ex && s.ex.length ? `<ul class="recap-list">${s.ex.map(([c, t]) => `<li>${exBtn(c)}<span>${t}</span></li>`).join('')}</ul>` : ''}
        </section>`).join('')}` : ''}
      ${d.recipes && d.recipes.length ? `<h3>Recipes</h3><ul class="recap-list">${d.recipes.map(([c, t, real]) => `<li>${exBtn(c)}<span>${t} ${real ? realBadge : ''}</span></li>`).join('')}</ul>` : ''}
      ${modules.length || levels.length ? `<h3>Learn and practise it</h3><div class="ref-links">
        ${modules.map((m) => `<button class="chip" data-module="${m.id}">Module: ${esc(m.name)}</button>`).join(' ')}
        ${levels.map((lv) => `<button class="chip" data-page="${lv.intro ? 'lesson-' + lv.id : lv.tasks[0].id}">${esc(Trainer.moduleOfLevel(lv.id).name)} › ${esc(lv.name)}</button>`).join(' ')}
      </div>` : ''}
      ${d.seeAlso && d.seeAlso.length ? `<p class="dim">See also: ${d.seeAlso.map((n) => (docs[n] ? `<button class="crumb-link" data-ref="${esc(n)}"><code>${esc(n)}</code></button>` : `<code>${esc(n)}</code>`)).join(', ')}</p>` : ''}`;
  }

  // Every command, option and subcommand whose text contains all query words.
  function results(query) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const hit = (...texts) => { const t = texts.map(plain).join(' ').toLowerCase(); return words.every((w) => t.includes(w)); };
    const rows = [];
    Object.values(Shell.docs()).forEach((d) => {
      if (hit(d.name, d.summary)) rows.push({ cmd: d.name, what: `<code>${esc(d.name)}</code>`, d: d.summary });
      (d.notes || []).forEach((n) => { if (hit(d.name, n)) rows.push({ cmd: d.name, what: `<code>${esc(d.name)}</code> note`, d: n }); });
      (d.recipes || []).forEach(([c, t, real]) => { if (hit(d.name, c, t)) rows.push({ cmd: d.name, what: `<code>${esc(d.name)}</code> recipe`, d: t, ex: c, real }); });
      (d.flags || []).forEach((f) => { if (hit(d.name, f.f, f.long, f.name, f.d)) rows.push({ cmd: d.name, what: `<code>${esc(d.name)} ${esc(f.f)}${f.arg ? ' ' + esc(f.arg) : ''}</code>`, d: f.d, real: f.real, ex: f.ex }); });
      (d.subcommands || []).forEach((s) => {
        if (hit(d.name, s.name, s.d)) rows.push({ cmd: d.name, what: `<code>${esc(d.name)} ${esc(s.name)}</code>`, d: s.d, real: s.real });
        (s.flags || []).forEach((f) => { if (hit(d.name, s.name, f.f, f.d)) rows.push({ cmd: d.name, what: `<code>${esc(d.name)} ${esc(s.name)} ${esc(f.f)}${f.arg ? ' ' + esc(f.arg) : ''}</code>`, d: f.d, real: f.real, ex: f.ex }); });
      });
    });
    if (!rows.length) return '<p class="dim">Nothing found.</p>';
    return `<table class="ref-table"><tbody>${rows.slice(0, 80).map((r) => `
      <tr${r.real ? ' class="is-real"' : ''}><td><button class="crumb-link" data-ref="${esc(r.cmd)}">${r.what}</button></td><td>${r.d} ${r.real ? realBadge : ''}</td><td>${r.ex ? exBtn(r.ex) : ''}</td></tr>`).join('')}</tbody></table>`;
  }

  function render(cmd, query) {
    const d = cmd && Shell.docs()[cmd];
    const crumbs = `<div class="crumbs"><button class="crumb-link" data-nav="reference">Reference</button>${d ? ` › <code>${esc(d.group)}</code>` : ''}</div>`;
    const body = query && query.trim() ? results(query) : d ? commandPage(d) : indexPage();
    return `${crumbs}<h1>${d && !(query && query.trim()) ? `<code>${esc(d.name)}</code>` : 'Command reference'}</h1>${search(query || '')}
      <div class="ref-body">${body}</div>
      <p class="dim small">Examples run in the terminal below when clicked. <span class="badge real">real only</span> = works in a real terminal, not simulated here.</p>`;
  }

  window.Reference = { render, commandsOf, usedIn };
})();
