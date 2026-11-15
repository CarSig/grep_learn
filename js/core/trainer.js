// Content registry. content/modules/*.js call Trainer.module / level / tasks; script order = display order.
// Exposes window.Trainer.
(function () {
  'use strict';

  const CATEGORIES = [
    { id: 'basics', name: 'Basics', blurb: 'How the terminal works: commands, pipes, globs.' },
    { id: 'commands', name: 'Commands', blurb: 'One module per command.' },
    { id: 'workflows', name: 'Workflows', blurb: 'Real tasks that combine several commands.' },
    { id: 'challenges', name: 'Challenges', blurb: 'Mixed questions, no hints about the tools.' },
    { id: 'aws', name: 'AWS', blurb: 'The aws CLI on a mock account: S3, EC2, queries, logs.' },
    { id: 'editor', name: 'Neovim', blurb: 'Vim motions and your LazyVim setup, in a simulated Neovim.' },
  ];
  const modules = [];
  const levels = [];
  const byId = (list, id) => list.find((x) => x.id === id);

  // module: {id, category, group?, name, commands: [names it teaches], blurb}
  function module(m) {
    if (byId(modules, m.id)) console.error('Trainer: duplicate module', m.id);
    if (!byId(CATEGORIES, m.category)) console.error('Trainer: unknown category', m.category, m.id);
    modules.push({ ...m, levels: [] });
  }
  // level: {id, module, name, intro?: {title, body, examples, demo?}, cheatsheet?: {points, tips}}
  function level(lv) {
    const m = byId(modules, lv.module);
    if (!m) { console.error('Trainer: level for unknown module', lv.id); return; }
    const l = { ...lv, tasks: [] };
    m.levels.push(l);
    levels.push(l);
  }
  // Task fields: see README. `level` is set from the levelId.
  function tasks(levelId, list) {
    const l = byId(levels, levelId);
    if (!l) { console.error('Trainer: tasks for unknown level', levelId); return; }
    list.forEach((t) => { t.level = levelId; l.tasks.push(t); });
  }

  window.Trainer = {
    CATEGORIES, modules, levels, module, level, tasks,
    getModule: (id) => byId(modules, id),
    getLevel: (id) => byId(levels, id),
    moduleOfLevel: (id) => byId(modules, byId(levels, id).module),
    allTasks: () => levels.flatMap((l) => l.tasks),
  };
})();
