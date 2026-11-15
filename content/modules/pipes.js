// Pipes (basics). Levels: intro lesson + tasks (with optional `about` articles) + cheat sheet.

Trainer.module({ id: 'pipes', category: 'basics', name: 'Pipes', commands: ['wc', 'head', 'sort', 'uniq'], blurb: 'Connect commands: the output of one becomes the input of the next.' });

Trainer.level({
  id: 'pipes/basics', module: 'pipes', name: 'Pipes',
  intro: {
    title: 'Pipes',
    body: `<p><code>A | B</code> sends what A prints into B. A command without a file name reads that input instead.</p>
      <p>Build pipelines step by step: run the first part, look at the output, then add the next <code>|</code>.</p>
      <p>Common steps: <code>grep</code> filter, <code>sort</code>, <code>uniq -c</code> count repeats, <code>wc -l</code> count lines, <code>head</code> take the top.</p>`,
    examples: [
      ['grep ERROR logs/server.log | grep -v Forbidden', 'Filter twice.'],
      ['grep ERROR logs/server.log | wc -l', 'Count.'],
      ['grep -oE "\\[[a-z]+\\]" logs/server.log | sort | uniq -c', 'Count each value.'],
    ],
  },
  cheatsheet: {
    points: [
      ['grep ERROR logs/server.log | grep -v Forbidden', '<code>|</code> feeds output into the next command; grep without a file reads it.'],
      ['grep ERROR logs/server.log | head -n 2', '<code>head -n N</code> first N lines.'],
      ['grep -ri todo . | wc -l', '<code>wc -l</code> count lines.'],
      ['grep Accepted logs/auth.log | grep -oE "for [a-z]+" | sort -u', '<code>sort -u</code> sorted, duplicates removed.'],
      ['grep -oE "\\[[a-z]+\\]" logs/server.log | sort | uniq -c', '<code>sort | uniq -c</code> count each distinct value.'],
      ['grep -oE "\\[[a-z]+\\]" logs/server.log | sort | uniq -c | sort -rn', '<code>sort -rn</code> biggest number first.'],
    ],
    tips: ['<code>uniq</code> only merges adjacent duplicates: always <code>sort</code> first.'],
  },
});

Trainer.tasks('pipes/basics', [
  {
    id: 'grep-into-grep', title: 'grep into grep',
    prompt: 'Show the <code>ERROR</code> lines of the server log, but drop the <code>Forbidden</code> ones.',
    files: ['logs/server.log'],
    hint: '<code>|</code> sends the output of one command into the next: <code>grep ERROR FILE | grep -v Forbidden</code>.',
    solution: 'grep ERROR logs/server.log | grep -v Forbidden',
  },
  {
    id: 'count-with-wc', title: 'Count with wc',
    prompt: 'How many lines in the <b>whole project</b> mention <code>todo</code> in any case? Print a single number.',
    files: ['.'],
    hint: '<code>grep -ri todo .</code> lists them; pipe into <code>wc -l</code> to count lines.',
    solution: 'grep -ri todo . | wc -l',
  },
  {
    id: 'who-is-attacking', title: 'Who is attacking?',
    prompt: 'For the <code>Failed password</code> lines, print each attacking IP with the number of attempts from it (like <code>      4 45.33.12.9</code>).',
    files: ['logs/auth.log'],
    hint: 'Three steps: grep the failed lines → <code>grep -oE</code> the IPs → <code>sort | uniq -c</code>.',
    solution: 'grep "Failed password" logs/auth.log | grep -oE "[0-9]+(\\.[0-9]+){3}" | sort | uniq -c',
  },
  {
    id: 'head-first-n', title: 'First N results (head)',
    prompt: 'Show only the first 2 <code>ERROR</code> lines, using a pipe instead of <code>-m</code>.',
    files: ['logs/server.log'],
    hint: '<code>| head -n 2</code> keeps the first two lines.',
    solution: 'grep ERROR logs/server.log | head -n 2',
  },
  {
    id: 'unique-users', title: 'Unique values (sort -u)',
    prompt: 'List each user who logged in successfully (<code>Accepted</code>), once each, as <code>for NAME</code>.',
    files: ['logs/auth.log'],
    hint: 'grep the Accepted lines → <code>grep -oE "for [a-z]+"</code> → <code>sort -u</code>.',
    solution: 'grep Accepted logs/auth.log | grep -oE "for [a-z]+" | sort -u',
  },
  {
    id: 'ranking', title: 'Ranking (sort -rn)',
    prompt: 'Which components log the most? Count each <code>[component]</code> tag in the server log, biggest first.',
    files: ['logs/server.log'],
    hint: '<code>grep -oE "\\[[a-z]+\\]"</code> → <code>sort</code> → <code>uniq -c</code> → <code>sort -rn</code>.',
    solution: 'grep -oE "\\[[a-z]+\\]" logs/server.log | sort | uniq -c | sort -rn',
  },
]);
