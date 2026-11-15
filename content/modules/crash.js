// Crash → editor (workflows). Levels: intro lesson + tasks (with optional `about` articles) + cheat sheet.

Trainer.module({ id: 'crash', category: 'workflows', name: 'Crash → editor', commands: ['grep', 'tail', 'awk', 'xargs', 'code'], blurb: 'Read a stack trace and jump to the failing line.' });

Trainer.level({
  id: 'crash/stack-traces', module: 'crash', name: 'Stack traces',
  intro: {
    title: 'Reading a stack trace',
    body: `<p>When a program crashes it prints a <b>stack trace</b>: the chain of function calls that led to the error, one <b>frame</b> per call, each with file and line.</p>
      <p>Python prints the outermost call first and the failing line <b>last</b>, then the error type and message. Java and JavaScript put the failing line <b>first</b>.</p>
      <p>grep finds the frames, awk turns them into <code>file:line</code>, and <code>code -g file:line</code> opens VS Code there.</p>`,
    examples: [
      ['cat logs/crash.log', 'The whole crash.'],
      ["grep 'File \"src/' logs/crash.log", 'Frames in your code.'],
      ['code -g src/utils.py:13', 'Jump to the line.'],
    ],
  },
  cheatsheet: {
    points: [
      ["grep -A1 'File \"src/' logs/crash.log", 'Your frames + the code line under each.'],
      ['grep -E "^[A-Za-z]+Error:" logs/crash.log', 'The exception itself.'],
      ["grep -oE 'src/[a-z_]+\\.py\", line [0-9]+' logs/crash.log | tail -n 1 | awk -F'\", line ' '{print $1\":\"$2}'", 'Deepest frame as <code>file:line</code>.'],
      ['code -g src/utils.py:13', '<code>code -g FILE:LINE[:COL]</code> opens VS Code at that line.'],
      ["grep -oE 'src/[a-z_]+\\.py\", line [0-9]+' logs/crash.log | tail -n 1 | awk -F'\", line ' '{print $1\":\"$2}' | xargs code -g", 'Crash log → editor in one line.'],
    ],
    tips: ['Python: the <b>last</b> frame is where it failed (<code>tail -n 1</code>). Java/JS print it <b>first</b> (<code>head -n 1</code>).', 'JS stacks already say <code>(src/app.js:12:5)</code>: <code>grep -oE "src/[^)]+" | head -n 1 | xargs code -g</code>.', 'Real terminal: install the <code>code</code> command via VS Code → Command Palette → "Shell Command: Install \'code\' command in PATH".'],
  },
});

Trainer.tasks('crash/stack-traces', [
  {
    id: 'stack-own-frames', title: 'Read the stack trace',
    prompt: 'The app crashed. Show the stack frames in your own code (<code>src/</code>), each with the line of code printed under it.',
    files: ['logs/crash.log'],
    hint: 'Frames look like <code>File "src/app.py", line 11, in main</code>; the code is on the next line. <code>-A1</code>.',
    solution: "grep -A1 'File \"src/' logs/crash.log",
  },
  {
    id: 'stack-exception', title: 'What went wrong?',
    prompt: 'Print only the exception line: the one starting with the error type, e.g. <code>KeyError:</code>.',
    files: ['logs/crash.log'],
    hint: '<code>^</code> + letters + <code>Error:</code>.',
    solution: 'grep -E "^[A-Za-z]+Error:" logs/crash.log',
  },
  {
    id: 'stack-deepest-frame', title: 'Where exactly? (file:line)',
    prompt: 'Print the deepest frame (the last one, where the error was raised) as <code>file:line</code>, e.g. <code>src/app.py:11</code>.',
    files: ['logs/crash.log'],
    hint: '<code>grep -oE \'src/[a-z_]+\\.py", line [0-9]+\'</code> → <code>tail -n 1</code> → <code>awk -F\'", line \' \'{print $1":"$2}\'</code>.',
    solution: "grep -oE 'src/[a-z_]+\\.py\", line [0-9]+' logs/crash.log | tail -n 1 | awk -F'\", line ' '{print $1\":\"$2}'",
  },
  {
    id: 'stack-open-in-editor', title: 'Open it in VS Code (xargs code -g)',
    prompt: 'Open the deepest frame in VS Code at the right line. <code>code -g FILE:LINE</code> jumps to that line; here the terminal shows a preview.',
    files: ['logs/crash.log'],
    hint: 'Take the previous pipeline and add <code>| xargs code -g</code>: xargs turns <code>src/…:13</code> into the argument of <code>code -g</code>.',
    solution: "grep -oE 'src/[a-z_]+\\.py\", line [0-9]+' logs/crash.log | tail -n 1 | awk -F'\", line ' '{print $1\":\"$2}' | xargs code -g",
  },
]);
