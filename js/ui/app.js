// UI: top bar, home, module views (Learn / Practice / Reference), task card, terminal, file viewer, help modal.
(function () {
  'use strict';

  const STORE = 'terminal-trainer-v1';
  const OLD_STORES = ['grep-trainer-v1', 'grep-trainer-v2', 'grep-trainer-v3'];
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PS = '::ps'; // pseudo-file: the live process list
  const { CATEGORIES, modules: MODULES } = Trainer;
  const TASKS = Trainer.allTasks();

  // Output comparison ignores a leading "./" (grep -r . vs grep -r) and surrounding whitespace.
  const normalize = (lines) => lines.map((l) => l.replace(/^\.\//, '').trim()).join('\n').trim();

  // ---------- pages ----------
  // Per module, per level: Learn pages (intro, "What is X?" articles of its tasks, cheat sheet), then Practice pages (tasks).
  // page.kind: 'lesson' | 'cheat' | 'task'; page.num = index in PAGES.
  const PAGES = [];
  MODULES.forEach((m) => m.levels.forEach((lv) => {
    const base = { module: m.id, level: lv.id, info: true };
    if (lv.intro) PAGES.push({ ...lv.intro, ...base, id: 'lesson-' + lv.id, kind: 'lesson' });
    lv.tasks.forEach((t) => {
      if (t.about) {
        PAGES.push({ ...base, id: 'about-' + t.id, kind: 'lesson', article: true, task: t, setup: t.setup,
          title: t.aboutTitle || `What is ${t.title.split(':')[0].trim()}?`, body: t.about });
        const last = PAGES[PAGES.length - 1];
        last.short = last.title.replace(/^What (is|are) (an? )?/, '').replace(/\?$/, '');
      }
    });
    if (lv.cheatsheet) PAGES.push({ ...lv.cheatsheet, ...base, id: 'cheat-' + lv.id, kind: 'cheat', title: `Cheat sheet: ${lv.name}` });
    lv.tasks.forEach((t, i) => { Object.assign(t, { module: m.id, kind: 'task', levelTaskNo: i }); PAGES.push(t); });
  }));
  PAGES.forEach((p, i) => { p.num = i; });
  const section = (p) => (p.kind === 'task' ? 'practice' : 'learn');
  const pageById = (id) => PAGES.find((p) => p.id === id);
  const moduleOf = (p) => Trainer.getModule(p.module);
  const levelOf = (p) => Trainer.getLevel(p.level);
  const categoryOf = (m) => CATEGORIES.find((c) => c.id === m.category);
  const moduleTasks = (m) => m.levels.flatMap((l) => l.tasks);
  // Lesson that explains a task: its own article, else the level intro.
  const lessonFor = (t) => pageById('about-' + t.id) || pageById('lesson-' + t.level);

  // Neovim pages (category editor) show the editor instead of the terminal and files.
  const isVim = (p) => !!p && p.module != null && moduleOf(p).category === 'editor';
  const bufferFor = (p) => {
    const lv = levelOf(p);
    return p.vim || lv.sandbox || (lv.tasks.find((t) => t.vim) || {}).vim || { text: '' };
  };
  // Expected end state of a Neovim task: its solution typed into a fresh editor.
  // Checked by text when the solution edits, else by cursor position.
  function vimExpect(t) {
    const ed = Vim.create(t.vim);
    const ok = ed.feed(t.solution);
    const startText = Vim.create(t.vim).text();
    t.expectedVim = { text: ed.text(), l: ed.cur.l, c: ed.cur.c, changed: ed.text() !== startText };
    t.par = Vim.keyCount(t.solution);
    const [l0, c0] = t.vim.cursor || [0, 0];
    if (!ok || ed.mode !== 'normal' || ed.pend.length) console.warn('Vim task solution problem:', t.title, ed.mode, ed.msg);
    else if (!t.expectedVim.changed && ed.cur.l === l0 && ed.cur.c === c0) console.warn('Vim task solution does nothing:', t.title);
  }

  // Fresh processes, files and git repo, then the page's `setup` commands (git tasks start from a prepared state).
  const resetFor = (p) => { Shell.reset(); ((p && p.setup) || []).forEach((c) => Shell.run(c)); };

  // Example block: each command with its output, on fresh state (kill demos don't leak).
  const DEMO_MAX = 12;
  function demoHtml(cmds, page) {
    resetFor(page);
    return `<div class="demo"><div class="demo-title">Example</div>${cmds.map((c) => {
      const r = Shell.run(c);
      const lines = [...r.out.map(Shell.str), ...r.err];
      const more = lines.length - DEMO_MAX;
      const out = lines.length
        ? `<pre class="demo-out">${esc(lines.slice(0, DEMO_MAX).join('\n'))}${more > 0 ? `\n… ${more} more lines` : ''}</pre>`
        : '<div class="demo-out dim">(no output)</div>';
      return `<div class="demo-cmd">$ ${esc(c)}</div>${out}`;
    }).join('')}</div>`;
  }

  // Expected results: run each solution through the emulator on its starting state.
  const ids = new Set();
  TASKS.forEach((t) => {
    if (!t.id || ids.has(t.id)) console.error('Task needs a unique id:', t.title);
    ids.add(t.id);
    if (t.vim) { vimExpect(t); return; }
    resetFor(t);
    const before = Git.snapshot();
    const r = Shell.run(t.solution);
    t.expected = normalize(r.out.map(Shell.str));
    t.expectedCount = r.out.length;
    if (t.check === 'procs') t.expectedProcs = Shell.procSnapshot();
    if (t.check === 'aws') t.expectedAws = Aws.snapshot();
    if (t.check === 'git') {
      t.expectedGit = Git.snapshot();
      if (t.expectedGit === before) console.warn('Git task already solved by its setup:', t.title);
    }
    if (t.demo) t.demoHtml = demoHtml(t.demo, t);
    if (r.status > 1 || (r.err.length && !t.check) || (!r.out.length && !t.check)) console.warn('Task solution problem:', t.title, r.err);
  });
  PAGES.forEach((p) => { if (p.kind === 'lesson' && !p.article && p.demo) p.demoHtml = demoHtml(p.demo); });
  // "Try it" on lesson pages: small goals done in the terminal.
  // Articles: the command's flags with an `ex` (command hidden until asked); intros: their examples.
  // Goal that changes the world (git, aws, kill …): done when the world equals what `cmd` leaves (expectState).
  // Otherwise: done when the output equals `cmd`'s. Failing or silent read-only commands are left out.
  PAGES.forEach((p) => {
    if (p.kind !== 'lesson') return;
    const d = p.article && Shell.docs()[p.task.title.split(':')[0].trim()];
    const src = d ? (d.flags || []).filter((f) => f.ex && !f.real).map((f) => [f.ex, `Use <code>${esc(f.f)}</code>: ${f.d}`]) : (p.examples || []);
    p.tries = src.map(([cmd, goal], i) => {
      const { res, changed } = Sandbox.trial(cmd, p.setup);
      return { id: `${p.id}#${i}`, cmd, goal, hidden: !!d, expected: normalize(res.out.map(Shell.str)), expectState: changed, ok: res.status < 2 };
    }).filter((x) => x.ok && (x.expected || x.expectState));
  });
  Shell.reset();

  // ---------- state ----------
  // view: {type: 'home', category?} | {type: 'page', id} | {type: 'reference', cmd?}
  const readJson = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } };
  const saved = readJson(STORE) || {};
  const state = {
    view: saved.view && saved.view.type ? saved.view : { type: 'home' },
    solved: new Set((saved.solved || []).filter((id) => ids.has(id))),
    read: new Set(saved.read || []),
    tried: new Set(saved.tried || []), // "Try it" goals done on lesson pages (not counted in progress)
    hint: new Set(),
    history: Array.isArray(saved.history) ? saved.history : [],
    hPos: 0,
    lastCmd: '',
    side: 'practice', // sidebar tab in module view: learn | practice | reference
    modulePos: saved.modulePos && typeof saved.modulePos === 'object' ? saved.modulePos : {}, // module id -> last page id
    openLevels: new Set(), // sidebar levels opened by hand
    openFor: null, // level the openLevels set belongs to
    flagsMode: null, // null | 'key' | 'all': flag list under the terminal
    autoFiles: saved.autoFiles === true, // add the task's files to a command that names none
  };
  if (state.view.type === 'page' && !pageById(state.view.id)) state.view = { type: 'home' };
  state.hPos = state.history.length;
  const persist = () => {
    const data = { view: state.view, solved: [...state.solved], read: [...state.read], tried: [...state.tried], history: state.history.slice(-100), modulePos: state.modulePos, autoFiles: state.autoFiles };
    try {
      localStorage.setItem(STORE, JSON.stringify(data));
      OLD_STORES.forEach((k) => localStorage.removeItem(k));
    } catch (e) { /* storage unavailable */ }
  };
  const currentPage = () => (state.view.type === 'page' ? pageById(state.view.id) : null);
  const progress = (tasks) => ({ done: tasks.filter((t) => state.solved.has(t.id)).length, total: tasks.length });

  // ---------- top bar ----------
  function renderTop() {
    const v = state.view;
    const p = currentPage();
    const active = v.type === 'reference' ? 'reference' : p ? moduleOf(p).category : v.category || 'home';
    const tabs = [{ id: 'home', name: 'Home' }, ...CATEGORIES, { id: 'reference', name: 'Reference' }];
    $('tabs').innerHTML = tabs.map((t) => `<button class="tab${t.id === active ? ' active' : ''}" role="tab" aria-selected="${t.id === active}" data-nav="${t.id}">${esc(t.name)}</button>`).join('');
    const scope = p ? moduleTasks(moduleOf(p)) : TASKS;
    const { done, total } = progress(scope);
    $('progress-text').textContent = `${p ? moduleOf(p).name : 'All'}: ${done} / ${total}`;
    $('progress-text').title = `All modules: ${progress(TASKS).done} / ${TASKS.length} solved`;
    $('progress-fill').style.width = `${total ? (100 * done) / total : 0}%`;
  }

  // ---------- sidebar ----------
  const countHtml = (tasks) => {
    const { done, total } = progress(tasks);
    return total ? `<span class="lv-count${done === total ? ' done' : ''}">${done}/${total}</span>` : '';
  };

  // Home / reference sidebar: the whole catalog.
  function catalogSidebar() {
    return CATEGORIES.map((c) => `
      <div class="side-cat"><button class="side-cat-name" data-nav="${c.id}">${esc(c.name)}</button>
        <ul>${MODULES.filter((m) => m.category === c.id).map((m) => `
          <li><button class="task-link" data-module="${m.id}"><span>${esc(m.name)}</span>${countHtml(moduleTasks(m))}</button></li>`).join('')}</ul>
      </div>`).join('') + '<button class="btn ghost small" id="reset">Reset progress</button>';
  }

  function moduleSidebar(p) {
    const m = moduleOf(p);
    const curLevel = p.level;
    if (state.openFor !== curLevel) { state.openFor = curLevel; state.openLevels = new Set(); }
    const tabs = ['learn', 'practice', 'reference'].map((s) => `<button class="side-tab${state.side === s ? ' active' : ''}" data-side="${s}">${s[0].toUpperCase() + s.slice(1)}</button>`).join('');
    let body;
    if (state.side === 'reference') {
      body = m.commands.length
        ? `<ul class="ref-list">${m.commands.map((c) => `<li><button class="task-link" data-ref="${esc(c)}"><span class="mark">≡</span><span><code>${esc(c)}</code></span></button></li>`).join('')}</ul>`
        : '<p class="dim small">This module uses many commands: open the full Reference from the top bar.</p>';
    } else {
      body = m.levels.map((lv) => {
        const items = PAGES.filter((x) => x.level === lv.id && section(x) === state.side).map((x) => {
          const cur = x.num === p.num ? ' active' : '';
          if (x.kind === 'task') {
            const ok = state.solved.has(x.id);
            return `<li><button class="task-link${cur}${ok ? ' solved' : ''}" data-page="${x.id}"><span class="mark">${ok ? '✓' : x.levelTaskNo + 1}</span><span>${esc(x.title)}</span></button></li>`;
          }
          const mark = x.kind === 'cheat' ? '📘' : state.read.has(x.id) ? '✓' : '📖';
          const name = x.kind === 'cheat' ? 'Cheat sheet' : x.article ? x.short : `Intro: ${x.title}`;
          return `<li><button class="task-link recap${cur}" data-page="${x.id}"><span class="mark">${mark}</span><span>${esc(name)}</span></button></li>`;
        }).join('');
        const open = lv.id === curLevel || state.openLevels.has(lv.id);
        return `<details class="level${lv.id === curLevel ? ' current' : ''}" data-level="${lv.id}"${open ? ' open' : ''}>
          <summary><span>${m.levels.indexOf(lv) + 1} · ${esc(lv.name)}</span>${state.side === 'practice' ? countHtml(lv.tasks) : ''}</summary>
          <ol>${items || '<li class="dim small">—</li>'}</ol></details>`;
      }).join('');
    }
    return `<div class="side-module"><button class="crumb-link" data-nav="${m.category}">${esc(categoryOf(m).name)}</button>
        <div class="side-title"><b>${esc(m.name)}</b>${countHtml(moduleTasks(m))}</div></div>
      <div class="side-tabs">${tabs}</div>${body}`;
  }

  function renderSidebar() {
    const p = currentPage();
    $('task-list').innerHTML = p ? moduleSidebar(p) : catalogSidebar();
  }

  // ---------- center: home ----------
  function moduleCard(m) {
    const { done, total } = progress(moduleTasks(m));
    const lessons = PAGES.filter((x) => x.module === m.id && x.kind === 'lesson');
    const read = lessons.filter((x) => state.read.has(x.id)).length;
    return `<button class="module-card" data-module="${m.id}">
      <span class="mc-name">${esc(m.name)}</span>
      <span class="mc-blurb">${esc(m.blurb || '')}</span>
      ${m.commands.length ? `<span class="mc-cmds">${m.commands.map((c) => `<code>${esc(c)}</code>`).join(' ')}</span>` : ''}
      <span class="mc-meta"><span>${m.levels.length} level${m.levels.length === 1 ? '' : 's'} · ${read}/${lessons.length} lessons read</span><span>${done}/${total} tasks</span></span>
      <span class="mc-bar"><span style="width:${total ? (100 * done) / total : 0}%"></span></span>
    </button>`;
  }

  function renderHome() {
    const cats = state.view.category ? CATEGORIES.filter((c) => c.id === state.view.category) : CATEGORIES;
    const groups = (c) => {
      const ms = MODULES.filter((m) => m.category === c.id);
      const names = [...new Set(ms.map((m) => m.group || ''))];
      return names.map((g) => `${g ? `<h3 class="group-name">${esc(g)}</h3>` : ''}<div class="module-grid">${ms.filter((m) => (m.group || '') === g).map(moduleCard).join('')}</div>`).join('');
    };
    const all = progress(TASKS);
    $('task').innerHTML = `
      ${state.view.category ? `<div class="crumbs"><button class="crumb-link" data-nav="home">Home</button> › ${esc(cats[0].name)}</div>` : ''}
      <h1>${state.view.category ? esc(cats[0].name) : 'Terminal trainer'}</h1>
      ${state.view.category ? `<p class="dim">${esc(cats[0].blurb)}</p>` : `<p class="dim">Learn each command on its own, then combine them in workflows. ${all.done} / ${all.total} tasks solved.</p>`}
      ${cats.map((c) => `<section class="cat">${state.view.category ? '' : `<h2><button class="crumb-link" data-nav="${c.id}">${esc(c.name)}</button> <span class="dim small">${esc(c.blurb)}</span></h2>`}${groups(c)}</section>`).join('')}`;
  }

  // ---------- center: pages ----------
  const crumbs = (p) => {
    const m = moduleOf(p);
    return `<div class="crumbs"><button class="crumb-link" data-nav="${m.category}">${esc(categoryOf(m).name)}</button> ›
      <button class="crumb-link" data-module="${m.id}">${esc(m.name)}</button> › ${esc(levelOf(p).name)}</div>`;
  };
  // Prev / next within the same section (Learn or Practice), across modules in catalog order.
  const neighbour = (p, d) => {
    for (let i = p.num + d; i >= 0 && i < PAGES.length; i += d) if (section(PAGES[i]) === section(p)) return PAGES[i];
    return null;
  };
  const navHtml = (p) => `
        <button class="btn" id="prev-btn" ${neighbour(p, -1) ? '' : 'disabled'} title="⌘←">← Prev</button>
        <button class="btn" id="next-btn" ${neighbour(p, 1) ? '' : 'disabled'} title="⌘→">Next →</button>`;
  const cmdList = (rows) => `
      <ul class="recap-list">
        ${rows.map(([cmd, desc]) => `
          <li><button class="recap-cmd" data-cmd="${esc(cmd)}" title="Put in terminal"><code>${esc(cmd)}</code></button><span>${desc}</span></li>`).join('')}
      </ul>`;
  // First unsolved task of a level (else its first task).
  const practiceTarget = (levelId) => {
    const ts = Trainer.getLevel(levelId).tasks;
    return ts.find((t) => !state.solved.has(t.id)) || ts[0];
  };
  const practiceBtn = (p) => {
    const t = practiceTarget(p.level);
    return t ? `<button class="btn primary" data-page="${t.id}">Practice: ${esc(levelOf(p).name)} →</button>` : '';
  };

  function renderCheat(p) {
    const { done, total } = progress(levelOf(p).tasks);
    $('task').innerHTML = `${crumbs(p)}
      <div class="task-head"><span class="tag recap-tag">📘 Cheat sheet</span><span class="dim">${done} / ${total} tasks of this level solved</span></div>
      <h1>${esc(levelOf(p).name)}</h1>
      ${cmdList(p.points)}
      ${p.tips && p.tips.length ? `<div class="hint">${p.tips.map((t) => `💡 ${t}`).join('<br>')}</div>` : ''}
      <div class="task-actions"><span class="dim">${tryText(p)}</span><span class="spacer"></span>${practiceBtn(p)}${navHtml(p)}</div>
      <div class="status" id="status"></div>`;
  }
  const tryText = (p) => (isVim(p) ? 'Click keys to play them in the editor below; Reset starts the buffer over.' : 'Click a command to try it in the terminal.');

  // Goal of a Neovim task: the buffer after the solution; changed lines marked, or the target cursor.
  function vimGoal(t) {
    const ex = t.expectedVim;
    const startLines = Vim.create(t.vim).lines;
    const lines = ex.text.split('\n');
    const startSet = new Set(startLines);
    let from = 0;
    let to = lines.length - 1;
    if (lines.length > 14) {
      const changed = lines.map((x, i) => (ex.changed ? !startSet.has(x) : i === ex.l)).map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
      if (changed.length) { from = Math.max(0, changed[0] - 3); to = Math.min(lines.length - 1, changed[changed.length - 1] + 3); }
    }
    const row = (x, i) => {
      let body = esc(x) || ' ';
      if (!ex.changed && i === ex.l) body = `${esc(x.slice(0, ex.c))}<span class="goal-cur">${esc(x[ex.c] || ' ')}</span>${esc(x.slice(ex.c + 1))}`;
      const mark = ex.changed && !startSet.has(x) ? ' class="goal-new"' : '';
      return `<div${mark}><span class="ln">${i + 1}</span>${body}</div>`;
    };
    const removed = Math.max(0, startLines.length - lines.length);
    return `<div class="vim-goal"><div class="dim small">Goal — ${ex.changed ? 'the buffer should look like this (changed lines marked)' : 'put the cursor here'}${removed > 0 ? ` · ${removed} line${removed === 1 ? '' : 's'} removed` : ''} · solution: ${t.par} keys</div>
      <pre>${from > 0 ? '<div class="dim">…</div>' : ''}${lines.slice(from, to + 1).map((x, k) => row(x, from + k)).join('')}${to < lines.length - 1 ? '<div class="dim">…</div>' : ''}</pre></div>`;
  }

  // Article about a command: its documented flags (or subcommands), one line each.
  function flagList(p) {
    if (!p.article) return '';
    const d = Shell.docs()[p.task.title.split(':')[0].trim()];
    if (!d) return '';
    const rows = (d.flags || []).length
      ? d.flags.map((f) => `<li><code>${esc(f.f)}${f.arg ? ' ' + esc(f.arg) : ''}</code>${f.long ? ` <code class="dim">${esc(f.long)}</code>` : ''} ${f.d}${f.real ? ' <span class="badge real">real only</span>' : ''}</li>`)
      : (d.subcommands || []).map((x) => `<li><code>${esc(d.name)} ${esc(x.name)}</code> ${x.d}</li>`);
    return rows.length ? `<h3>${(d.flags || []).length ? 'Flags' : 'Subcommands'}</h3><ul class="flag-list">${rows.join('')}</ul>` : '';
  }

  function tryHtml(p) {
    if (!p.tries || !p.tries.length) return '';
    const done = p.tries.filter((x) => state.tried.has(x.id)).length;
    const cmd = (x) => `<button class="recap-cmd" data-cmd="${esc(x.cmd)}" title="Put in terminal"><code>${esc(x.cmd)}</code></button>`;
    return `<h3>Try it <span class="dim small">${done} / ${p.tries.length} · run it in the terminal</span></h3><ul class="try-list">${p.tries.map((x) => {
      const ok = state.tried.has(x.id);
      return `<li class="${ok ? 'done' : ''}"><span class="mark">${ok ? '✓' : '○'}</span><div><div>${x.goal}</div>${x.hidden && !ok ? `<details><summary>Show command</summary>${cmd(x)}</details>` : cmd(x)}</div></li>`;
    }).join('')}</ul>`;
  }

  function renderLesson(p) {
    $('task').innerHTML = `${crumbs(p)}
      <div class="task-head"><span class="tag recap-tag">📖 ${p.article ? 'Lesson' : 'Intro'}</span></div>
      <h1>${esc(p.title)}</h1>
      <div class="lesson">${p.body}</div>
      ${flagList(p)}
      ${p.task ? p.task.demoHtml || '' : p.demoHtml || ''}
      ${p.examples && p.examples.length ? cmdList(p.examples.filter(([c]) => !(p.tries || []).some((x) => x.cmd === c))) : ''}
      ${tryHtml(p)}
      <div class="task-actions"><span class="dim">${tryText(p)}</span><span class="spacer"></span>${practiceBtn(p)}${navHtml(p)}</div>
      <div class="status" id="status"></div>`;
  }

  function renderTaskCard(t) {
    const hinted = state.hint.has(t.id);
    const lesson = lessonFor(t);
    $('task').innerHTML = `${crumbs(t)}
      <div class="task-head">
        <span class="dim">Task ${t.levelTaskNo + 1} of ${levelOf(t).tasks.length}</span>
        ${state.solved.has(t.id) ? '<span class="tag ok">✓ Solved</span>' : ''}
        ${lesson ? `<button class="btn ghost small" data-page="${lesson.id}">📖 ${esc(lesson.article ? lesson.title : 'Level intro')}</button>` : ''}
      </div>
      <h1>${esc(t.title)}</h1>
      <p class="task-prompt">${t.prompt}</p>
      ${t.vim ? vimGoal(t) : ''}
      ${t.files && t.files.length ? `<div class="task-files"><span class="dim">Files:</span>
        ${t.files.map((f) => `<button class="chip" data-open="${esc(f)}">${esc(f === '.' ? '. (whole project)' : f === PS ? 'processes (ps aux)' : f)}</button>`).join('')}
      </div>` : ''}
      <div class="task-actions">
        <button class="btn" id="hint-btn">${hinted ? 'Hide hint' : 'Hint'}</button>
        <button class="btn" id="sol-btn" ${hinted ? '' : 'disabled title="Look at the hint first"'}>Show solution</button>
        <span class="spacer"></span>${navHtml(t)}
      </div>
      <div class="hint" id="hint" ${hinted ? '' : 'hidden'}>💡 ${t.hint}</div>
      <div class="solution" id="solution" hidden>
        <code>${esc(t.solution)}</code>
        <button class="btn small" id="use-sol">${t.vim ? 'Play it in the editor' : 'Put in terminal'}</button>
      </div>
      <div class="status" id="status" aria-live="polite"></div>`;
  }

  // Flags of the commands the current module teaches. Key = flagged `top`, else the first 8 simulated flags with an example.
  function renderFlags() {
    const p = currentPage();
    const mode = state.flagsMode;
    const docs = p && p.module ? moduleOf(p).commands.map((n) => Shell.docs()[n]).filter(Boolean) : [];
    $('flags-key-btn').setAttribute('aria-pressed', mode === 'key');
    $('flags-all-btn').setAttribute('aria-pressed', mode === 'all');
    $('flags-panel').hidden = !mode || !docs.length;
    if (!mode || !docs.length) return;
    const pick = (flags) => {
      if (mode === 'all') return flags;
      const top = flags.filter((f) => f.top);
      return top.length ? top : flags.filter((f) => f.ex && !f.real && !f.rare).slice(0, 8);
    };
    const row = (name, f) => `<div class="fl-row${f.real || f.rare ? ' fl-real' : ''}">
        <span><code>${esc(name ? name + ' ' : '')}${esc(f.f)}${f.arg ? ' ' + esc(f.arg) : ''}</code>${f.long ? `<br><code class="dim">${esc(f.long)}</code>` : ''}</span>
        <span>${f.name ? `<b>${esc(f.name)}</b> — ` : ''}${f.d}${f.rare ? ' <span class="badge rare" title="Rarely needed: safe to skip">rare</span>' : ''}${f.real ? ' <span class="dim">(real only)</span>' : ''}</span>
        ${f.ex ? `<span class="fl-ex"><button class="recap-cmd" data-cmd="${esc(f.ex)}" title="Put in terminal"><code>${esc(f.ex)}</code></button></span>` : ''}</div>`;
    $('flags-panel').innerHTML = docs.map((d) => {
      const rows = pick(d.flags || []).map((f) => row('', f)).join('');
      const subs = (d.subcommands || []).map((s) => ({ s, fl: pick(s.flags || []) })).filter((x) => x.fl.length)
        .map((x) => `<div class="fl-sub">${esc(d.name)} ${esc(x.s.name)}</div>${x.fl.map((f) => row('', f)).join('')}`).join('');
      return `${docs.length > 1 ? `<div class="fl-sub"><b>${esc(d.name)}</b></div>` : ''}${rows}${subs}` || `<div class="dim">${esc(d.name)} has no flags.</div>`;
    }).join('');
  }

  function renderCenter() {
    const p = currentPage();
    if (state.view.type === 'reference') $('task').innerHTML = Reference.render(state.view.cmd, state.refQuery || '');
    else if (!p) renderHome();
    else if (p.kind === 'lesson') renderLesson(p);
    else if (p.kind === 'cheat') renderCheat(p);
    else renderTaskCard(p);
    renderFlags();
  }

  function render() {
    renderTop();
    renderSidebar();
    renderCenter();
  }

  // ---------- navigation ----------
  function show(view) {
    state.view = view;
    const p = currentPage();
    if (p) {
      state.modulePos[p.module] = p.id;
      if (p.kind === 'lesson') state.read.add(p.id);
      if (state.side !== 'reference') state.side = section(p);
    }
    persist();
    render();
    resetFor(p);
    refreshFiles();
    const files = (p && p.files) || [];
    if (files[0] && (files[0] === PS || Shell.isFile(files[0]))) openFile(files[0]);
    const vim = isVim(p);
    document.body.classList.toggle('vim', vim);
    vimDone = false;
    if (vim) EditorUI.load(bufferFor(p), onVimKey);
    // New page starts at the top; focusing the terminal must not scroll down to it.
    if (vim) EditorUI.focus(); else $('term-input').focus({ preventScroll: true });
    $('task').scrollTop = 0;
    window.scrollTo(0, 0);
  }
  const goPage = (id) => show({ type: 'page', id });

  // Module entry: last page visited there; else first unread lesson of the first level not finished; else first page.
  function openModule(id) {
    const m = Trainer.getModule(id);
    const remembered = pageById(state.modulePos[id]);
    if (remembered) { goPage(remembered.id); return; }
    const lv = m.levels.find((l) => l.tasks.some((t) => !state.solved.has(t.id))) || m.levels[0];
    const first = PAGES.find((x) => x.level === lv.id && x.kind === 'lesson' && !state.read.has(x.id)) || practiceTarget(lv.id);
    goPage(first.id);
  }

  function setStatus(kind, html) {
    const el = $('status');
    el.className = 'status ' + kind;
    el.innerHTML = html;
  }

  // Neovim tasks: checked after every key typed by hand, once the editor is back in Normal mode.
  let vimDone = false;
  function onVimKey(ed, info) {
    const t = currentPage();
    if (!t || t.kind !== 'task' || !t.vim || vimDone || ed.mode !== 'normal' || ed.pend.length) return;
    const ex = t.expectedVim;
    const okText = ed.text() === ex.text;
    const okCur = ed.cur.l === ex.l && ed.cur.c === ex.c;
    const need = t.check || (ex.changed ? 'text' : 'cursor');
    if (okText && (need === 'text' || okCur)) {
      vimDone = true;
      markSolved(t, ` <span class="dim">${info.keys} key${info.keys === 1 ? '' : 's'} · solution: ${t.par}</span>`);
    }
  }

  function markSolved(t, extra) {
    const first = !state.solved.has(t.id);
    state.solved.add(t.id);
    persist();
    renderTop();
    renderSidebar();
    const head = $('task').querySelector('.task-head');
    if (first && head) head.insertAdjacentHTML('beforeend', '<span class="tag ok">✓ Solved</span>');
    const next = neighbour(t, 1);
    const label = !next ? '' : next.module !== t.module ? `Next module: ${moduleOf(next).name} →` : next.level !== t.level ? `Next level: ${levelOf(next).name} →` : 'Next task →';
    const cheat = pageById('cheat-' + t.level);
    const levelDone = levelOf(t).tasks.every((x) => state.solved.has(x.id));
    const cheatBtn = levelDone && cheat ? ` <button class="btn small" data-page="${cheat.id}">📘 Cheat sheet</button>` : '';
    setStatus('good', `✓ Correct!${extra || ''}${next ? ` <button class="btn primary small" id="status-next">${label}</button>` : ' That was the last task 🎉'}${cheatBtn}`);
  }

  // Kill tasks: compare which PIDs are still running with the state the solution leaves.
  function checkProcs(t, line) {
    const now = Shell.procSnapshot();
    if (now === t.expectedProcs) { markSolved(t); return; }
    if (!/\b(kill|pkill|xargs)\b/.test(line)) return;
    const have = new Set(now.split(','));
    const want = new Set(t.expectedProcs.split(','));
    const alive = [...have].filter((p) => !want.has(p));
    const wrong = [...want].filter((p) => !have.has(p));
    const parts = [];
    if (alive.length) parts.push(`Still running: <b>${alive.join(', ')}</b>.`);
    if (wrong.length) parts.push(`Killed by mistake: <b>${wrong.join(', ')}</b> — type <code>reset</code> to restore all processes.`);
    setStatus('bad', `Not quite. ${parts.join(' ')} <span class="dim">Check with <code>ps aux</code>.</span>`);
  }

  // Git tasks checked by repository state: passes when branches, HEAD, index, files and stash equal the solution's.
  function checkGit(t, res, before) {
    const now = Git.snapshot();
    if (now === t.expectedGit) { markSolved(t); return; }
    if (res.status > 1 || (res.status === 1 && res.err.length)) {
      setStatus('bad', 'The command failed — read the red message in the terminal.');
    } else if (now !== before) {
      setStatus('bad', 'Not quite: the repository is not in the expected state. <span class="dim">Look with <code>git status</code> / <code>git log --oneline</code>; <code>reset</code> starts this task over.</span>');
    }
  }

  // AWS tasks checked by account state: passes when buckets, objects, instance states and local files equal the solution's.
  function checkAws(t, res, before) {
    const now = Aws.snapshot();
    if (now === t.expectedAws) { markSolved(t); return; }
    if (res.status > 1 || res.err.length) {
      setStatus('bad', 'The command failed — read the red message in the terminal.');
    } else if (now !== before) {
      setStatus('bad', 'Not quite: the account is not in the expected state. <span class="dim">Look with <code>aws s3 ls</code> / <code>aws ec2 describe-instances</code>; <code>reset</code> starts this task over.</span>');
    }
  }

  // Looking around (ls, cat, ps, git status, aws … ls / describe … without a pipe) is never marked wrong.
  // Unless the task's own solution starts with that command (glob tasks use ls/echo).
  const firstWord = (line) => {
    const w = line.trim().split(/\s+/);
    return w[0] === 'git' ? w.slice(0, 2).join(' ') : w[0] === 'aws' ? w.slice(0, 3).join(' ') : w[0] || '';
  };
  const isExploring = (line, t) => !line.includes('|')
    && /^\s*(ls|cat|ps|echo|head|tail|pgrep|git\s+(status|log|show|diff|branch|stash\s+list|blame|tag|remote)|aws\s+(s3\s+ls|sts|configure|\S+\s+(describe|list|get|head)-))\b/.test(line)
    && firstWord(line) !== firstWord(t.solution);

  // A goal that changed the world resets it afterwards, so the next goal starts fresh.
  function checkTry(p, res) {
    const got = normalize(res.out.map(Shell.str));
    const now = Sandbox.state();
    const open = p.tries.filter((x) => !state.tried.has(x.id));
    const hit = open.find((x) => (x.expectState ? x.expectState === now : got && x.expected === got));
    if (!hit) return;
    state.tried.add(hit.id);
    persist();
    if (hit.expectState) Sandbox.reset(p.setup);
    renderLesson(p);
    const left = open.length - 1;
    setStatus('good', `✓ Done: ${hit.goal}${hit.expectState ? ' <span class="dim">Everything was reset for the next try.</span>' : ''}${left ? ` <span class="dim">${left} more to try.</span>` : ' All tried 🎉'}`);
  }

  function check(line, res, before, awsBefore) {
    const t = currentPage();
    if (t && t.tries && t.tries.length) { checkTry(t, res); return; }
    if (!t || t.info) return;
    if (t.check === 'procs') { checkProcs(t, line); return; }
    if (t.check === 'git') { checkGit(t, res, before); return; }
    if (t.check === 'aws') { checkAws(t, res, awsBefore); return; }
    const exploring = isExploring(line, t);
    if (res.status === 2 || res.status === 127 || res.status === 128) {
      if (!exploring) setStatus('bad', 'The command failed — read the red message in the terminal, or press <b>Help</b> to see how it was understood.');
      return;
    }
    const got = normalize(res.out.map(Shell.str));
    if (got === t.expected) { markSolved(t); return; }
    if (exploring) return;
    const n = res.out.length;
    const e = t.expectedCount;
    let msg = `Not quite. You got <b>${n}</b> line${n === 1 ? '' : 's'}, expected <b>${e}</b>.`;
    if (n === e) msg = 'Same number of lines, but the content differs — check the format (file names, line numbers, -o …).';
    if (!n) msg = 'Nothing matched. Check spelling, upper/lower case and quoting.';
    setStatus('bad', msg + ' <span class="dim">Press Help to see how your command is read.</span>');
  }

  // ---------- terminal ----------
  const out = () => $('term-out');

  function highlight(text, hl) {
    if (!hl || !hl.length) return esc(text);
    let s = '';
    let pos = 0;
    hl.forEach(([a, b]) => { s += esc(text.slice(pos, a)) + '<mark>' + esc(text.slice(a, b)) + '</mark>'; pos = b; });
    return s + esc(text.slice(pos));
  }

  function lineHtml(l) {
    if (l.sep) return '<div class="o-sep">--</div>';
    if (l.parts) return `<div>${l.parts.map(([t, c]) => (c ? `<span class="o-${c}">${esc(t)}</span>` : esc(t))).join('')}</div>`;
    if (l.cls) return `<div class="o-${l.cls}">${esc(l.text) || ' '}</div>`;
    if (l.name) return `<div class="o-file">${esc(l.text)}</div>`;
    if (l.dir) return `<div class="o-dir">${esc(l.text)}</div>`;
    let pre = '';
    if (l.file != null) pre += `<span class="o-file">${esc(l.file)}</span><span class="o-sc">${l.sc}</span>`;
    if (l.num != null) pre += `<span class="o-num">${l.num}</span><span class="o-sc">${l.sc}</span>`;
    return `<div>${pre}${highlight(l.text, l.hl)}</div>`;
  }


  const cmdHtml = (line) =>
    `<div class="cmd"><span class="prompt">$</span> <span class="cmd-text">${esc(line)}</span><button class="explain" data-explain="${esc(line)}" title="Explain this command">?</button></div>`;

  function printBlock(html) {
    out().insertAdjacentHTML('beforeend', `<div class="block">${html}</div>`);
    out().scrollTop = out().scrollHeight;
  }

  // Task files missing from the command are appended to its first pipeline stage.
  const NO_FILE_CMDS = /^(git|aws|nvim|vim|ls|echo|cd|ps|kill|pgrep|pkill|lsof|pwd)\b/;
  function withTaskFiles(line) {
    const p = currentPage();
    let files = ((p && p.files) || []).filter((f) => f !== '.' && f !== PS && Shell.isFile(f));
    if (!files.length && p && p.tries && p.tries.length) { // lesson page: files of the first open "Try it" command
      const t = p.tries.find((x) => !state.tried.has(x.id)) || p.tries[0];
      files = t.cmd.split(/\s+/).map((w) => w.replace(/^["']|["']$/g, '')).filter((w) => Shell.isFile(w));
    }
    if (!state.autoFiles || !files.length || files.some((f) => line.includes(f)) || NO_FILE_CMDS.test(line.trim())) return line;
    let q = '';
    let end = line.length;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === q) q = ''; } else if (c === '"' || c === "'") q = c;
      else if ('|;&<>'.includes(c)) { end = i; break; }
    }
    const head = line.slice(0, end).trimEnd();
    const add = /^choose\b/.test(head) ? `-i ${files[0]}` : files.join(' '); // choose reads a file only via -i
    return `${head} ${add}${end < line.length ? ' ' + line.slice(end) : ''}`;
  }

  const LIMIT = 400;
  function runLine(line) {
    const trimmed = line.trim();
    if (!trimmed) return;
    state.history.push(line);
    state.hPos = state.history.length;
    persist();
    if (trimmed === 'clear') { out().innerHTML = ''; return; }
    if (trimmed === 'reset') {
      resetFor(currentPage());
      printBlock(cmdHtml(line) + '<div class="dim">Processes, files, the git repository and the AWS account restored to the start of this page.</div>');
      refreshFiles();
      return;
    }
    if (/^(help|man\s+grep|grep\s+--help)$/.test(trimmed)) { openHelp(state.lastCmd); return; }
    line = withTaskFiles(line);
    state.lastCmd = line;
    const before = Git.snapshot();
    const awsBefore = Aws.snapshot();
    const fsBefore = Shell.fsVersion();
    const res = Shell.run(line);
    let html = cmdHtml(line) + res.out.slice(0, LIMIT).map(lineHtml).join('');
    if (res.out.length > LIMIT) html += `<div class="dim">… ${res.out.length - LIMIT} more lines</div>`;
    html += res.err.map((e) => `<div class="o-err">${esc(e)}</div>`).join('');
    if (!res.out.length && !res.err.length && res.status === 1) html += '<div class="dim">(no matches — exit status 1)</div>';
    if (res.out.length) html += `<div class="dim count">${res.out.length} line${res.out.length === 1 ? '' : 's'}</div>`;
    printBlock(html);
    if (state.viewing === PS || Shell.fsVersion() !== fsBefore) refreshFiles();
    check(line, res, before, awsBefore);
  }

  function complete(input) {
    const v = input.value;
    const pos = input.selectionStart;
    const before = v.slice(0, pos);
    const m = before.match(/(\S*)$/);
    const word = m[1].replace(/^["']/, '');
    const pre = word.startsWith('./') ? './' : '';
    const w = word.slice(pre.length);
    const cands = [...Shell.DIRS.map((d) => d + '/'), ...Shell.FILE_LIST].filter((p) => p.startsWith(w));
    if (!cands.length) return;
    let common = cands[0];
    cands.forEach((c) => { while (!c.startsWith(common)) common = common.slice(0, -1); });
    if (common.length > w.length) {
      const insert = common.slice(w.length);
      input.value = before + insert + v.slice(pos);
      input.selectionStart = input.selectionEnd = pos + insert.length;
    } else if (cands.length > 1) {
      printBlock(`<div class="dim">${cands.map(esc).join('   ')}</div>`);
    }
  }

  // ---------- files ----------
  function renderTree() {
    const walk = (dir, depth) => Shell.children(dir).map((c) => {
      const path = dir ? dir + '/' + c.name : c.name;
      if (c.dir) return `<li class="dir" style="--d:${depth}">📁 ${esc(c.name)}/</li>${walk(path, depth + 1)}`;
      return `<li><button class="file-link" data-open="${esc(path)}" style="--d:${depth}">${esc(c.name)}</button></li>`;
    }).join('');
    $('file-tree').innerHTML = walk('', 0) +
      `<li><button class="file-link procs-link" data-open="${PS}" style="--d:0">⚙ processes (ps aux)</button></li>`;
  }

  // Files can change (git restore, checkout …): redraw the tree and the open file.
  function refreshFiles() {
    renderTree();
    const v = state.viewing;
    if (v === PS || (v && Shell.isFile(v))) openFile(v);
    else if (v) { state.viewing = null; $('viewer').innerHTML = `<div class="viewer-head"><code>${esc(v)}</code><span class="dim">file no longer exists</span></div>`; }
  }

  function openFile(path) {
    const ps = path === PS;
    if (!ps && !Shell.isFile(path)) return;
    state.viewing = path;
    const lines = ps ? Shell.run('ps aux').out.map(Shell.str) : Shell.readFile(path);
    document.querySelectorAll('.file-link').forEach((b) => b.classList.toggle('active', b.dataset.open === path));
    $('viewer').innerHTML = `
      <div class="viewer-head"><code>${ps ? 'ps aux' : esc(path)}</code><span class="dim">${ps ? `${lines.length - 1} processes` : `${lines.length} lines`}</span>
        ${ps ? '<span class="dim">live · <code>reset</code> restores</span>' : `<button class="btn small" data-insert="${esc(path)}" title="Add this path to the terminal">Insert path</button>`}</div>
      <div class="viewer-body"><table>${lines.map((l, i) => `<tr><td class="ln">${i + 1}</td><td>${esc(l) || '&nbsp;'}</td></tr>`).join('')}</table></div>`;
  }

  // ---------- help ----------
  // Neovim pages: the keys typed so far, split into commands and explained.
  function vimHelpHtml() {
    const keys = Vim.keyStr(EditorUI.typed());
    const rows = keys ? Vim.explain(keys).slice(-18) : [];
    return `<section><h3>Your keys</h3>${rows.length ? rows.map((r) => `<div class="xrow"><code class="tok k-cmd">${esc(r.keys)}</code><div class="xdesc">${esc(r.desc)}</div></div>`).join('') : '<p class="dim">Type in the editor, then press Help to see each command explained.</p>'}</section>
      <section><h3>How Normal-mode commands are built</h3>
        <p class="syntax"><code class="tok k-flag">[count]</code> <code class="tok k-cmd">operator</code> <code class="tok k-flag">[count]</code> <code class="tok k-file">motion | text object</code></p>
        <p><code>d2w</code> delete two words · <code>ci"</code> change inside quotes · <code>yap</code> yank a paragraph · <code>gcc</code> comment the line · <code>.</code> repeat.</p>
        <p>Press a key and wait: which-key (bottom right) shows what can follow. <button class="btn small" data-ref="nvim">≡ Full key reference</button></p></section>`;
  }
  function openHelp(line) {
    if (isVim(currentPage())) { $('help-body').innerHTML = vimHelpHtml(); $('help-modal').hidden = false; $('help-close').focus(); return; }
    $('help-body').innerHTML = Help.render(line);
    $('help-modal').hidden = false;
    $('help-close').focus();
  }
  function closeHelp() {
    $('help-modal').hidden = true;
    if (isVim(currentPage())) EditorUI.focus(); else $('term-input').focus();
  }

  // ---------- events ----------
  document.addEventListener('click', (e) => {
    const el = e.target.closest('button, [data-open]');
    if (!el) return;
    const d = el.dataset;
    if ((d.nav != null || d.ref != null || d.page != null || d.module != null) && !$('help-modal').hidden) $('help-modal').hidden = true;
    if (d.page != null) { goPage(d.page); return; }
    if (d.module != null) { openModule(d.module); return; }
    if (d.nav != null) {
      state.refQuery = '';
      show(d.nav === 'reference' ? { type: 'reference' } : d.nav === 'home' ? { type: 'home' } : { type: 'home', category: d.nav });
      return;
    }
    if (d.ref != null) { state.refQuery = ''; show({ type: 'reference', cmd: d.ref }); return; }
    if (d.refq != null) { state.refQuery = d.refq; show({ type: 'reference' }); return; }
    if (d.side != null) { state.side = d.side; renderSidebar(); return; }
    if (d.open != null) {
      if (d.open === PS || Shell.isFile(d.open)) openFile(d.open);
      return;
    }
    if (d.explain != null) { openHelp(d.explain); return; }
    if (d.insert != null) {
      const inp = $('term-input');
      inp.value = (inp.value && !/\s$/.test(inp.value) ? inp.value + ' ' : inp.value) + d.insert;
      inp.focus();
      return;
    }
    // Neovim: play the first alternative of "a / b" entries; entries with placeholders ({char}, …) are only read.
    if (d.cmd != null && isVim(currentPage())) {
      const keys = d.cmd.split(/ \/ | · /)[0].trim() || d.cmd;
      if (!/\{[a-z]+\}|…/.test(keys)) EditorUI.play(keys, () => EditorUI.focus());
      return;
    }
    if (d.cmd != null) {
      $('term-input').value = d.cmd;
      $('term-input').focus();
      return;
    }
    const t = currentPage();
    switch (el.id) {
      case 'hint-btn':
        if (state.hint.has(t.id)) state.hint.delete(t.id); else state.hint.add(t.id);
        renderCenter();
        break;
      case 'sol-btn': $('solution').hidden = !$('solution').hidden; break;
      case 'use-sol':
        if (t.vim) {
          EditorUI.reset();
          EditorUI.play(t.solution, () => { setStatus('', 'That was the solution. Press <b>Reset</b> above the editor and type it yourself.'); EditorUI.focus(); });
          break;
        }
        $('term-input').value = t.solution; $('term-input').focus(); break;
      case 'prev-btn': goPage(neighbour(t, -1).id); break;
      case 'next-btn':
      case 'status-next': goPage(neighbour(t, 1).id); break;
      case 'help-btn': openHelp($('term-input').value.trim() || state.lastCmd); break;
      case 'help-close': closeHelp(); break;
      case 'flags-key-btn':
      case 'flags-all-btn': {
        const m = el.id === 'flags-key-btn' ? 'key' : 'all';
        state.flagsMode = state.flagsMode === m ? null : m;
        renderFlags();
        $('term-input').focus();
        break;
      }
      case 'clear-btn': out().innerHTML = ''; $('term-input').focus(); break;
      case 'expand-btn': {
        const on = $('terminal').classList.toggle('expanded');
        el.setAttribute('aria-pressed', on);
        el.textContent = on ? 'Collapse ⤡' : 'Expand ⤢';
        break;
      }
      case 'reset':
        if (confirm('Reset all progress?')) { state.solved.clear(); state.read.clear(); state.modulePos = {}; show({ type: 'home' }); }
        break;
      default:
    }
  });

  // Right-click on a command, flag or example: short explanation in a popover.
  const pop = document.createElement('div');
  pop.id = 'pop';
  pop.className = 'pop';
  pop.hidden = true;
  document.body.appendChild(pop);
  const hidePop = () => { pop.hidden = true; };
  // Expanding "Other options" grows the popover: keep it inside the window.
  pop.addEventListener('toggle', () => {
    const r = pop.getBoundingClientRect();
    if (r.bottom > innerHeight - 8) pop.style.top = Math.max(8, innerHeight - r.height - 8) + 'px';
  }, true);
  // Word under the mouse: letters, digits and - . / _ = so flags and paths stay whole.
  function wordAt(x, y) {
    const r = document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : null;
    if (!r || r.startContainer.nodeType !== 3) return '';
    const t = r.startContainer.textContent, i = r.startOffset, ok = /[\w\-./=]/;
    let a = i, b = i;
    while (a > 0 && ok.test(t[a - 1])) a--;
    while (b < t.length && ok.test(t[b])) b++;
    return t.slice(a, b).replace(/^[.,]+|[.,]+$/g, '');
  }
  // Every right-click shows the popover; only text fields keep the browser menu (paste).
  document.addEventListener('contextmenu', (e) => {
    if (e.target.closest('input, textarea, #pop')) return;
    e.preventDefault();
    const s = window.getSelection();
    const el = e.target.closest('code, .cmd-text, .demo-cmd, [data-cmd], [data-explain]');
    const word = wordAt(e.clientX, e.clientY);
    const p = currentPage();
    const prefer = p ? moduleOf(p).commands : state.view.cmd ? [state.view.cmd] : [];
    const tries = [s.toString(), el && (el.dataset.cmd || el.dataset.explain || el.textContent), word].filter((t) => t && t.trim());
    let html = null;
    if (isVim(p) && el) {
      const rows = Vim.explain((tries[0] || '').trim());
      if (rows.length && rows.some((r) => !/^not a command|^incomplete/.test(r.desc))) {
        html = rows.map((r) => `<div class="pop-row"><code>${esc(r.keys)}</code><div>${esc(r.desc)}</div></div>`).join('');
      }
    }
    if (!html) for (const t of tries) if ((html = Help.quick(t, prefer))) break;
    const q = (tries[0] || '').trim().slice(0, 60);
    if (!html) {
      html = q
        ? `<p>No explanation for <code>${esc(q)}</code>.</p><button class="crumb-link" data-refq="${esc(q)}">Search the Reference</button>`
        : '<p class="dim">Right-click a command, flag or example to get it explained.</p>';
    }
    pop.innerHTML = html;
    pop.hidden = false;
    const r = pop.getBoundingClientRect();
    pop.style.left = Math.max(8, Math.min(e.clientX, innerWidth - r.width - 8)) + 'px';
    pop.style.top = Math.max(8, e.clientY + r.height + 12 > innerHeight ? e.clientY - r.height - 4 : e.clientY + 12) + 'px';
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('#pop') || e.target.closest('button')) hidePop(); }, true);
  document.addEventListener('scroll', (e) => { if (!pop.contains(e.target)) hidePop(); }, true);
  window.addEventListener('resize', hidePop);

  // Reference search box (rendered by Reference.render).
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'ref-search') return;
    state.refQuery = e.target.value;
    const pos = e.target.selectionStart;
    $('task').innerHTML = Reference.render(state.view.cmd, state.refQuery);
    const box = $('ref-search');
    box.focus();
    box.setSelectionRange(pos, pos);
  });

  // Remember levels opened or closed by hand (toggle does not bubble, so capture it).
  $('task-list').addEventListener('toggle', (e) => {
    const lv = e.target.dataset && e.target.dataset.level;
    if (lv == null) return;
    if (e.target.open) state.openLevels.add(lv); else state.openLevels.delete(lv);
  }, true);

  $('help-modal').addEventListener('click', (e) => { if (e.target.id === 'help-modal') closeHelp(); });

  $('auto-files').checked = state.autoFiles;
  $('auto-files').addEventListener('change', (e) => { state.autoFiles = e.target.checked; persist(); $('term-input').focus(); });

  $('term-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $('term-input');
    runLine(inp.value);
    inp.value = '';
  });

  $('term-input').addEventListener('keydown', (e) => {
    const inp = e.target;
    if (e.key === 'ArrowUp' && state.hPos > 0) {
      state.hPos--; inp.value = state.history[state.hPos]; e.preventDefault();
    } else if (e.key === 'ArrowDown' && state.hPos < state.history.length) {
      state.hPos++; inp.value = state.history[state.hPos] || ''; e.preventDefault();
    } else if (e.key === 'Tab') {
      e.preventDefault(); complete(inp);
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault(); out().innerHTML = '';
    }
  });

  $('terminal').addEventListener('click', (e) => {
    if (!e.target.closest('button') && !window.getSelection().toString()) $('term-input').focus();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'F1') { e.preventDefault(); openHelp($('term-input').value.trim() || state.lastCmd); }
    if (e.key === 'Escape') { hidePop(); if (!$('help-modal').hidden) closeHelp(); }
    // Cmd+←/→: Prev / Next, from anywhere.
    if (e.metaKey && !e.altKey && !e.ctrlKey && !e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      const btn = $(e.key === 'ArrowLeft' ? 'prev-btn' : 'next-btn');
      if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
    }
  });

  // ---------- init ----------
  EditorUI.mount($('editor'));
  renderTree();
  printBlock(`<div class="dim">Welcome! Type commands below and press Enter. Tasks check your output automatically.
Try <span class="cmd-text">ls</span> or <span class="cmd-text">cat users.csv</span> to look around.
Press <b>Help</b> (or F1) any time to have the command you are typing explained. Right-click any command or flag for a quick explanation.</div>`);
  show(state.view);
})();
