// Challenges (challenges). Levels: intro lesson + tasks (with optional `about` articles) + cheat sheet.

Trainer.module({ id: 'challenges', category: 'challenges', name: 'Challenges', commands: [], blurb: 'Real questions, no hints about which tools to use.' });

Trainer.level({
  id: 'challenges/mixed', module: 'challenges', name: 'Challenges',
  intro: {
    title: 'Challenges',
    body: `<p>Real questions, no new tools. Pick the commands yourself.</p>
      <p>Approach: find the right lines first, then cut out the part you need, then sort, count or rank.</p>`,
    examples: [
      ['grep " 403 " logs/server.log', 'Step 1: the right lines.'],
      ['grep " 403 " logs/server.log | grep -oE "[0-9]+(\\.[0-9]+){3}"', 'Step 2: the part you need.'],
      ['grep " 403 " logs/server.log | grep -oE "[0-9]+(\\.[0-9]+){3}" | sort -u', 'Step 3: tidy up.'],
    ],
  },
  cheatsheet: {
    points: [
      ['grep " 403 " logs/server.log | grep -oE "[0-9]+(\\.[0-9]+){3}" | sort -u', 'Narrow down, then extract: grep the lines → <code>grep -o</code> the field.'],
      ['grep -i password config/app.conf | grep -v "^#"', 'Drop noise with a second <code>grep -v</code>.'],
      ['grep -oE "[0-9]+(\\.[0-9]+){3}" logs/server.log | sort | uniq -c | sort -rn | head -n 1', 'Rank: <code>sort | uniq -c | sort -rn | head</code>.'],
      ['grep -rlE "TODO|FIXME" .', 'Find where: <code>-rl</code> plus alternatives.'],
    ],
    tips: ['Build pipelines one step at a time: run the first grep, look at the output, then add the next <code>|</code>.'],
  },
});

Trainer.tasks('challenges/mixed', [
  {
    id: 'ch-root-attempts', title: 'Brute force on root',
    prompt: 'How many times did someone fail to log in as <code>root</code>? One number.',
    files: ['logs/auth.log'],
    hint: 'Be precise with the phrase, then count.',
    solution: 'grep -c "Failed password for root" logs/auth.log',
  },
  {
    id: 'ch-forbidden-ips', title: 'Who hit forbidden pages?',
    prompt: 'List the IP addresses that received a <code>403</code>, each only once.',
    files: ['logs/server.log'],
    hint: 'Find the 403 lines, extract IPs with <code>-oE</code>, then <code>sort -u</code>.',
    solution: 'grep " 403 " logs/server.log | grep -oE "[0-9]+(\\.[0-9]+){3}" | sort -u',
  },
  {
    id: 'ch-live-secrets', title: 'Live secrets',
    prompt: 'Find active (not commented-out) config lines mentioning <code>password</code> in any case.',
    files: ['config/app.conf'],
    hint: 'Two greps: one finds password lines, one drops lines starting with <code>#</code>.',
    solution: 'grep -i password config/app.conf | grep -v "^#"',
  },
  {
    id: 'ch-function-names', title: 'Function inventory',
    prompt: 'List every function defined in the Python files as <code>file:def name</code>.',
    files: ['src/app.py', 'src/utils.py'],
    hint: '<code>-oE "def [a-z_]+"</code> on both files.',
    solution: 'grep -oE "def [a-z_]+" src/app.py src/utils.py',
  },
  {
    id: 'ch-disk-trend', title: 'Disk trend',
    prompt: 'Extract just the disk usage readings, e.g. <code>Disk usage at 85%</code>.',
    files: ['logs/server.log'],
    hint: '<code>-oE</code> with <code>[0-9]+%</code> at the end.',
    solution: 'grep -oE "Disk usage at [0-9]+%" logs/server.log',
  },
  {
    id: 'ch-hr-emails', title: 'Emails of Croatian users',
    prompt: 'Print only the email addresses of users whose country is <code>HR</code>.',
    files: ['users.csv'],
    hint: 'First keep lines ending in <code>,HR</code>, then extract <code>[a-z.]+@[a-z.]+</code> with <code>-oE</code>.',
    solution: 'grep ",HR$" users.csv | grep -oE "[a-z.]+@[a-z.]+"',
  },
  {
    id: 'ch-busiest-ip', title: 'Busiest client',
    prompt: 'Which IP appears most often in the server log? Print just one line: its count and the IP.',
    files: ['logs/server.log'],
    hint: 'Extract IPs → <code>sort | uniq -c | sort -rn | head -n 1</code>.',
    solution: 'grep -oE "[0-9]+(\\.[0-9]+){3}" logs/server.log | sort | uniq -c | sort -rn | head -n 1',
  },
  {
    id: 'ch-todo-files', title: 'Where is the work?',
    prompt: 'List every file in the project with a <code>TODO</code> or <code>FIXME</code>, names only.',
    files: ['.'],
    hint: '<code>-rl</code> with <code>-E "TODO|FIXME"</code>, or two <code>-e</code> patterns.',
    solution: 'grep -rlE "TODO|FIXME" .',
  },
]);
