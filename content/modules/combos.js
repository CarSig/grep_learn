// Everyday combos (workflows). Levels: intro lesson + tasks (with optional `about` articles) + cheat sheet.

Trainer.module({ id: 'combos', category: 'workflows', name: 'Everyday combos', commands: ['grep', 'awk', 'sort', 'xargs'], blurb: 'Small pipelines you will type every week.' });

Trainer.level({
  id: 'combos/everyday', module: 'combos', name: 'Everyday combos',
  intro: {
    title: 'Small pipelines',
    body: `<p>Most terminal work is a short chain: <b>find</b> the right lines, <b>cut</b> out the part you need, then <b>sort, count or act</b> on it.</p>
      <p>Build it one <code>|</code> at a time: run the first command, look at the output, add the next step.</p>`,
    examples: [
      ['grep -E "[0-9]+ms$" logs/server.log', 'Step 1: the right lines.'],
      ["grep -E \"[0-9]+ms$\" logs/server.log | awk '{print $NF, $6}'", 'Step 2: the parts you need.'],
      ['grep -rl TODO src | xargs grep import', 'Act on files: names → arguments.'],
    ],
  },
  cheatsheet: {
    points: [
      ["grep -E \"[0-9]+ms$\" logs/server.log | awk '{print $NF, $6}' | sort -rn", 'Filter → pick columns → rank.'],
      ['grep -rl TODO src | xargs grep import', '<code>grep -l</code> lists files, <code>xargs</code> passes them on.'],
    ],
    tips: ['Too much output while building? Add <code>| head</code> until the pipeline is right.'],
  },
});

Trainer.tasks('combos/everyday', [
  {
    id: 'slowest-requests', title: 'Top 3 slowest',
    prompt: 'Show the 3 slowest requests as <code>TIMEms PATH</code>, slowest first.',
    files: ['logs/server.log'],
    hint: 'Lines ending in <code>[0-9]+ms</code> → <code>awk \'{print $NF, $6}\'</code> → <code>sort -rn</code> → <code>head -n 3</code>.',
    solution: 'grep -E "[0-9]+ms$" logs/server.log | awk \'{print $NF, $6}\' | sort -rn | head -n 3',
  },
  {
    id: 'xargs-grep', title: 'Feed file names to a command (xargs)',
    prompt: 'In the <code>src</code> files that contain <code>TODO</code>, find the <code>import</code> lines.',
    files: ['src'],
    hint: '<code>grep -rl TODO src</code> prints file names; <code>| xargs grep import</code> turns them into arguments of the next grep.',
    solution: 'grep -rl TODO src | xargs grep import',
  },
]);
