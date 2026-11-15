// Globs (basics). Levels: intro lesson + tasks (with optional `about` articles) + cheat sheet.

Trainer.module({ id: 'globs', category: 'basics', name: 'Globs', commands: ['ls', 'echo'], blurb: 'Let the shell pick files: * ? [ ] {a,b}.' });

Trainer.level({
  id: 'globs/wildcards', module: 'globs', name: 'Wildcards * and ?',
  intro: {
    title: 'Globs: the shell picks files',
    body: `<p>Before a command runs, the <b>shell</b> replaces patterns in arguments with matching file names. The command never sees the pattern.</p>
      <ul><li><code>*</code> any characters (also none)</li><li><code>?</code> exactly one character</li></ul>
      <p><code>echo</code> shows what a glob expands to.</p>`,
    examples: [
      ['echo logs/*', 'Everything in logs.'],
      ['ls logs/*.log', 'Names ending in .log.'],
      ['grep -c ERROR logs/*.log', 'grep gets the expanded list.'],
    ],
  },
  cheatsheet: {
    points: [
      ['echo src/*.py', 'The shell expands globs into file names before the command runs.'],
      ['ls logs/*.log', '<code>*</code> any characters (also none), within one path segment.'],
      ['ls logs/auth.log*', '<code>*</code> at the end: "starts with".'],
      ['ls src/test_*', 'Prefix match.'],
      ['ls reports/2026-0?.csv', '<code>?</code> exactly one character.'],
      ['ls src/???.py', 'Several <code>?</code> = exact length.'],
      ['echo .*', 'Hidden files (leading dot) are only matched by a pattern starting with a dot.'],
      ['grep -c "Failed password" logs/auth.log*', 'Globs work with every command, grep included.'],
    ],
    tips: ['If nothing matches, the glob stays as typed and the command gets the literal text (e.g. <code>ls *.xml</code> → error).', '<code>*</code> never crosses <code>/</code>: <code>src/*</code> does not reach into subfolders.'],
  },
});

Trainer.tasks('globs/wildcards', [
  {
    id: 'glob-echo-star', title: 'See what * expands to',
    prompt: 'Run <code>echo src/*.py</code>. The <b>shell</b> replaces the glob with matching file names before the command runs; echo just prints them.',
    files: ['src'],
    hint: 'Type exactly <code>echo src/*.py</code>.',
    solution: 'echo src/*.py',
  },
  {
    id: 'glob-star-ext', title: 'All files with an extension',
    prompt: 'List the <code>.log</code> files in <code>logs/</code>. The rotated <code>auth.log.1</code> must not appear.',
    files: ['logs'],
    hint: '<code>*</code> matches any characters, but the name must still <b>end</b> in <code>.log</code>: <code>ls logs/*.log</code>.',
    solution: 'ls logs/*.log',
  },
  {
    id: 'glob-star-suffix', title: 'Anything after',
    prompt: 'List <b>all</b> auth logs, current and rotated.',
    files: ['logs'],
    hint: 'Put <code>*</code> at the end: <code>logs/auth.log*</code>. <code>*</code> also matches nothing at all.',
    solution: 'ls logs/auth.log*',
  },
  {
    id: 'glob-star-prefix', title: 'Starts with',
    prompt: 'List the Python test files in <code>src</code>: names starting with <code>test_</code>.',
    files: ['src'],
    hint: '<code>ls src/test_*</code>.',
    solution: 'ls src/test_*',
  },
  {
    id: 'glob-question', title: 'Exactly one character (?)',
    prompt: 'List the reports for months <code>2026-0X</code> (August and September), not October.',
    files: ['reports'],
    hint: '<code>?</code> matches exactly one character: <code>reports/2026-0?.csv</code>.',
    solution: 'ls reports/2026-0?.csv',
  },
  {
    id: 'glob-question-count', title: 'Count characters with ?',
    prompt: 'List the Python files in <code>src</code> whose name before <code>.py</code> is exactly <b>3</b> characters.',
    files: ['src'],
    hint: 'Three <code>?</code>: <code>src/???.py</code>.',
    solution: 'ls src/???.py',
  },
  {
    id: 'glob-dotfiles', title: 'Hidden files',
    prompt: '<code>*</code> skips files whose name starts with a dot. Use a glob that shows the hidden files in the project root.',
    files: ['.env'],
    hint: 'Start the pattern with a dot: <code>echo .*</code>.',
    solution: 'echo .*',
  },
  {
    id: 'glob-with-grep', title: 'Globs feed grep',
    prompt: 'Count <code>Failed password</code> in <b>every</b> auth log, current and rotated.',
    files: ['logs'],
    hint: 'The glob from before works with any command: <code>grep -c "Failed password" logs/auth.log*</code>.',
    solution: 'grep -c "Failed password" logs/auth.log*',
  },
]);

Trainer.level({
  id: 'globs/sets', module: 'globs', name: 'Sets, braces, globs vs regex',
  intro: {
    title: 'More globs, and globs vs regex',
    body: `<p><code>[abc]</code> one of these characters, <code>[0-9]</code> a range. <code>{a,b}</code> brace expansion: makes both words, even if no file exists.</p>
      <p>Globs and regex look alike but differ: glob <code>*</code> = regex <code>.*</code>, glob <code>?</code> = regex <code>.</code>. Quotes stop the shell from expanding.</p>`,
    examples: [
      ['ls reports/2026-0[89].csv', 'August and September.'],
      ['echo src/{app,utils}.py', 'Brace expansion.'],
      ['echo "src/*.py"', 'Quoted: not expanded.'],
    ],
  },
  cheatsheet: {
    points: [
      ['ls reports/2026-0[89].csv', '<code>[89]</code> one character from the set.'],
      ['ls reports/[0-9]*.csv', '<code>[0-9]</code> one character from a range.'],
      ['ls src/[!t]*', '<code>[!t]</code> one character NOT in the set.'],
      ['ls reports/2026-{08,10}.csv', '<code>{a,b}</code> brace list: expands even if the files don\'t exist.'],
      ['echo reports/2026-{08..10}.csv', '<code>{a..b}</code> brace range; leading zeros are kept.'],
      ['echo "src/*.py"', 'Quotes stop expansion.'],
      ['ls src | grep "^test_.*\\.py$"', 'Regex equivalent of the glob <code>test_*.py</code>.'],
      ['grep -r --include="*.csv" 2026-10 .', 'Quoted glob handed to grep, which matches it itself.'],
    ],
    tips: ['Glob <code>*</code> = regex <code>.*</code>; glob <code>?</code> = regex <code>.</code>; glob <code>.</code> = a literal dot, regex <code>.</code> = any character.'],
  },
});

Trainer.tasks('globs/sets', [
  {
    id: 'glob-set', title: 'One of a set [ ]',
    prompt: 'List the reports for August and September using a set of characters.',
    files: ['reports'],
    hint: '<code>[89]</code> matches one character, 8 or 9: <code>reports/2026-0[89].csv</code>.',
    solution: 'ls reports/2026-0[89].csv',
  },
  {
    id: 'glob-range', title: 'Ranges [0-9]',
    prompt: 'List every monthly report (name is a date), but not <code>summary.txt</code>.',
    files: ['reports'],
    hint: '<code>reports/[0-9]*.csv</code>: starts with a digit.',
    solution: 'ls reports/[0-9]*.csv',
  },
  {
    id: 'glob-negate', title: 'Not in a set [!...]',
    prompt: 'List the files in <code>src</code> that do <b>not</b> start with <code>t</code>.',
    files: ['src'],
    hint: '<code>[!t]</code> is any one character except t (bash also accepts <code>[^t]</code>).',
    solution: 'ls src/[!t]*',
  },
  {
    id: 'brace-list', title: 'Braces {a,b}',
    prompt: 'List the August and October reports with one brace expression.',
    files: ['reports'],
    hint: '<code>reports/2026-{08,10}.csv</code> expands to two words. Braces are not globs: they expand even if the files don\'t exist.',
    solution: 'ls reports/2026-{08,10}.csv',
  },
  {
    id: 'brace-range', title: 'Brace ranges {a..b}',
    prompt: 'Print the names of the August to October reports with <code>echo</code> and a brace range.',
    files: ['reports'],
    hint: '<code>echo reports/2026-{08..10}.csv</code>. A leading zero keeps the padding.',
    solution: 'echo reports/2026-{08..10}.csv',
  },
  {
    id: 'glob-quoted', title: 'Quotes stop expansion',
    prompt: 'Print the text <code>src/*.py</code> literally, without the shell expanding it.',
    files: ['src'],
    hint: 'Quote it: <code>echo "src/*.py"</code>.',
    solution: 'echo "src/*.py"',
  },
  {
    id: 'glob-vs-regex', title: 'Same files, with regex',
    prompt: 'List the test files again, but this time with <b>grep</b> on the output of <code>ls src</code>.',
    files: ['src'],
    hint: 'In regex, <code>*</code> repeats the previous item, so "anything" is <code>.*</code>, and a dot must be escaped: <code>ls src | grep "^test_.*\\.py$"</code>.',
    solution: 'ls src | grep "^test_.*\\.py$"',
  },
  {
    id: 'glob-grep-include', title: 'Glob inside grep',
    prompt: 'Search only <code>.csv</code> files in the whole project for <code>2026-10</code>.',
    files: ['.'],
    hint: 'grep matches <code>--include</code> globs itself, so quote them: <code>grep -r --include="*.csv" 2026-10 .</code>.',
    solution: 'grep -r --include="*.csv" 2026-10 .',
  },
]);
