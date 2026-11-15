// Neovim: the : command line — :s, ranges, :g, :normal, :sort, :m.
(function () {
  const buf = (file, text, l, c) => ({ file, text, cursor: [l, c] });
  const theme = (l) => buf('theme.py', 'color = "red"\nbackground_color = "red"\nborder_color = "red"', l, 0);

  Trainer.module({ id: 'vim-cmdline', category: 'editor', group: 'Core Vim', name: 'Command line', commands: ['nvim'], blurb: 'Search and replace, ranges, :g, :normal, :sort and :m.' });

  Trainer.level({
    id: 'vim-cmdline/substitute', module: 'vim-cmdline', name: 'Search and replace',
    sandbox: theme(0),
    intro: {
      title: ':s — substitute',
      body: `<p><code>:s/old/new/</code> replaces the first match on the current line. In front of it, a <b>range</b>; after it, <b>flags</b>:</p>
        <pre class="flow">:s/red/blue/       this line, first match
:%s/red/blue/g     whole file (%), every match per line (g)
:2,3s/red/blue/    lines 2 to 3
:'&lt;,'&gt;s/a/b/      the visual selection (press : in Visual mode)</pre>
        <p>The pattern is a Vim regex: groups are <code>\\(…\\)</code>, reused as <code>\\1</code>; <code>\\u</code> uppercases the next character. Case: smartcase, like search. In LazyVim the command line opens as a popup in the middle (noice).</p>`,
      examples: [[':s/red/blue/<CR>', 'This line.'], [':%s/red/green/g<CR>', 'Everywhere.'], ['u', 'Undo.']],
    },
    cheatsheet: {
      points: [
        [':s/a/b/', 'First match on this line.'],
        [':s/a/b/g', 'Every match on this line.'],
        [':%s/a/b/g', 'Whole file.'],
        [':%s/a/b/gn', 'Only count the matches.'],
        [':5,10s/a/b/', 'Lines 5–10 (<code>.</code> = this line, <code>$</code> = last, <code>.,+3</code>).'],
        ["V…:s/a/b/", 'Selection: <code>:</code> fills in <code>\'&lt;,\'&gt;</code>.'],
        [':%s/\\(\\w\\+\\)_id/\\1Id/g', 'Groups: <code>\\(…\\)</code> and <code>\\1</code>.'],
        [':s//x/', 'Empty pattern = the last search.'],
      ],
      tips: ['Search first with <code>/</code> to check what matches, then <code>:%s//new/g</code>.', 'Across files: <code>&lt;leader&gt;sr</code> opens grug-far (search and replace in the project).'],
    },
  });

  Trainer.tasks('vim-cmdline/substitute', [
    {
      id: 'vim-s', title: 'Replace on this line (:s)',
      prompt: 'Make the first line <code>"blue"</code>, leave the others.',
      vim: theme(0),
      hint: '<code>:s/red/blue/</code> then Enter.',
      solution: ':s/red/blue/<CR>',
    },
    {
      id: 'vim-s-all', title: 'Whole file (:%s)',
      prompt: 'Make every colour <code>"blue"</code>.',
      vim: theme(0),
      hint: '<code>%</code> = all lines: <code>:%s/red/blue/</code>. (Add <code>g</code> when a line can contain it twice.)',
      solution: ':%s/red/blue/g<CR>',
    },
    {
      id: 'vim-s-range', title: 'A line range',
      prompt: 'Make lines 2 and 3 <code>"green"</code>; line 1 stays red.',
      vim: theme(0),
      hint: '<code>:2,3s/red/green/</code>.',
      solution: ':2,3s/red/green/<CR>',
    },
    {
      id: 'vim-s-visual', title: 'Replace in a selection',
      prompt: 'Select lines 2–3 with <code>V</code>, then replace red with blue only there.',
      vim: theme(1),
      hint: '<code>Vj</code>, then <code>:</code> — the range <code>\'&lt;,\'&gt;</code> is filled in — <code>s/red/blue/</code> Enter.',
      solution: 'Vj:s/red/blue/<CR>',
    },
    {
      id: 'vim-s-groups', title: 'snake_case → camelCase',
      prompt: 'Convert every name to camelCase: <code>backgroundColor</code>, <code>borderColor</code>, <code>fontSize</code>.',
      vim: buf('style.ts', 'background_color = 1\nborder_color = 2\nfont_size = 3', 0, 0),
      hint: 'Match <code>_</code> plus a letter, keep the letter uppercased: <code>:%s/_\\(\\w\\)/\\u\\1/g</code>.',
      solution: ':%s/_\\(\\w\\)/\\u\\1/g<CR>',
    },
  ]);

  Trainer.level({
    id: 'vim-cmdline/global', module: 'vim-cmdline', name: ':g, :normal, :sort',
    sandbox: buf('main.py', 'def main():\n    print("start")\n    load()\n    print("loaded")\n    run()\n    print("done")', 0, 0),
    intro: {
      title: 'Commands on many lines',
      body: `<pre class="flow">:g/pat/d            delete every line matching pat
:v/pat/d            delete every line NOT matching (keep only matches)
:g/pat/normal A;    type "A;" in Normal mode on every match
:%normal A,         … on every line
:sort u             sort lines, drop duplicates
:m0  :m$  :t.       move line to the top / bottom, copy it below</pre>
        <p><code>:normal</code> runs any Normal-mode keys — your edit, applied to many lines. An unfinished Insert at the end is closed for you.</p>`,
      examples: [[':g/print/d<CR>', 'Delete all prints.'], ['u', 'Undo.'], [':v/print/d<CR>', 'Keep only prints.']],
    },
    cheatsheet: {
      points: [
        [':g/pat/d', 'Delete matching lines.'],
        [':v/pat/d', 'Delete the other lines (<code>:g!</code> is the same).'],
        [':g/pat/normal …', 'Run Normal-mode keys on each match.'],
        [':%norm A;', 'Append ; to every line.'],
        [':sort · :sort u · :sort n · :sort!', 'Sort / unique / numeric / reverse.'],
        [':m0 · :m$ · :m+1', 'Move the line to the top / bottom / down one.'],
        [':t. · :t0', 'Copy the line below / to the top.'],
        [':12', 'Go to line 12.'],
      ],
      tips: ['<code>:g/pat/</code> with no command prints the matching lines.'],
    },
  });

  Trainer.tasks('vim-cmdline/global', [
    {
      id: 'vim-g-d', title: 'Delete matching lines (:g)',
      prompt: 'Remove every <code>print</code> line.',
      vim: buf('main.py', 'def main():\n    print("start")\n    load()\n    print("loaded")\n    run()\n    print("done")', 0, 0),
      hint: '<code>:g/print/d</code>.',
      solution: ':g/print/d<CR>',
    },
    {
      id: 'vim-v-d', title: 'Keep only matches (:v)',
      prompt: 'Keep only the pinned packages (lines with <code>==</code>); delete the comments.',
      vim: buf('requirements.txt', 'flask==3.0.0\n# dev tools\npytest==8.0.0\n# formatting\nruff==0.4.0', 0, 0),
      hint: '<code>:v/==/d</code> deletes every line that does <b>not</b> match.',
      solution: ':v/==/d<CR>',
    },
    {
      id: 'vim-g-normal', title: 'Normal keys on matches',
      prompt: 'Add <code>;</code> to the end of the <code>const</code> lines only.',
      vim: buf('vars.js', 'const a = 1\nlet b = 2\nconst c = 3', 0, 0),
      hint: '<code>:g/const/normal A;</code>.',
      solution: ':g/const/normal A;<CR>',
    },
    {
      id: 'vim-norm-all', title: 'Every line (:%norm)',
      prompt: 'Turn each name into an e-mail address: <code>ana@acme.com</code> and so on.',
      vim: buf('team.txt', 'ana\nivan\nmila', 0, 0),
      hint: '<code>:%norm A@acme.com</code>.',
      solution: ':%norm A@acme.com<CR>',
    },
    {
      id: 'vim-sort-u', title: 'Sort and dedupe',
      prompt: 'Sort the imports alphabetically and drop the duplicate.',
      vim: buf('imports.py', 'import sys\nimport os\nimport json\nimport os', 0, 0),
      hint: '<code>:sort u</code>.',
      solution: ':sort u<CR>',
    },
    {
      id: 'vim-m0', title: 'Move a line (:m)',
      prompt: 'The shebang must be the first line. The cursor is on it: move it to the top.',
      vim: buf('tool.py', 'def main():\n    run()\n\n#!/usr/bin/env python3', 3, 0),
      hint: '<code>:m0</code> = move below line 0, i.e. to the top.',
      solution: ':m0<CR>',
    },
  ]);
})();
