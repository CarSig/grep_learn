// Neovim: all the modes (Normal, Insert, Replace, Visual, Operator-pending, Command-line, Insert-Normal)
// and a page listing what the trainer's editor does not simulate (Vim.LIMITS).
(function () {
  const buf = (file, text, l, c) => ({ file, text, cursor: [l, c] });
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  Trainer.module({ id: 'vim-modes', category: 'editor', group: 'Core Vim', name: 'All the modes', commands: ['nvim'], blurb: 'Replace, Visual, Operator-pending, Command-line — and switching between them.' });

  Trainer.level({
    id: 'vim-modes/modes', module: 'vim-modes', name: 'Mode map',
    sandbox: buf('version.py', 'version = "1.0.0"\nstatus: TODO', 0, 11),
    intro: {
      title: 'The modes of Neovim',
      body: `<p>The lualine block bottom left always says where you are; the cursor shape changes too.</p>
        <pre class="flow">            i a I A o O c            v  V  &lt;C-v&gt;
   INSERT  ◀────────────  NORMAL  ────────────▶  VISUAL
  (typing)  ──── &lt;Esc&gt; ──▶   ▲ │ ◀──── &lt;Esc&gt; ──   (selecting)
                             │ │
  REPLACE  ◀────── R ────────┤ ├── d c y &gt; gc ──▶  O-PENDING (waits for a motion)
  (overwrite)                │ └── : / ? ──────▶  COMMAND (noice popup)
                             └──── &lt;C-o&gt; from Insert: one Normal command, then back</pre>
        <ul><li><b>Replace</b> (<code>R</code>, red, underline cursor): typing overwrites; <code>&lt;BS&gt;</code> brings back what was there. <code>r</code> is the one-character version.</li>
        <li><b>Operator-pending</b>: after <code>d</code>, <code>c</code>, <code>y</code>… lualine shows O-PENDING and which-key lists motions. <code>&lt;Esc&gt;</code> cancels.</li>
        <li><b>Insert-Normal</b> (<code>&lt;C-o&gt;</code> while typing): lualine shows (INSERT); run one command, keep typing.</li>
        <li>In Insert mode, a few keys edit without leaving it: <code>&lt;C-w&gt;</code> word back, <code>&lt;C-u&gt;</code> to line start, <code>&lt;C-r&gt;"</code> paste.</li>
        <li><b>Terminal</b> mode exists too (<code>&lt;C-/&gt;</code> in LazyVim) — not simulated here.</li></ul>`,
      examples: [['R2.1.3<Esc>', 'Replace mode.'], ['u', 'Undo.'], ['RXXXX<BS><BS><Esc>', 'Backspace restores.'], ['d', 'O-PENDING: look at lualine and which-key…'], ['<Esc>', '…and cancel.']],
    },
    cheatsheet: {
      points: [
        ['R…<Esc>', 'Replace mode: overwrite as you type.'],
        ['r{char}', 'Replace one character, stay in Normal.'],
        ['<C-o>', 'In Insert: one Normal command (e.g. <code>&lt;C-o&gt;0</code>, <code>&lt;C-o&gt;dd</code>).'],
        ['<C-w> / <C-u>', 'In Insert: delete word / to line start.'],
        ['<C-r>"', 'In Insert or Command line: paste the unnamed register.'],
        ['v ↔ V ↔ <C-v>', 'Switch Visual kind without losing the selection.'],
        ['d + <Esc>', 'Leave Operator-pending without doing anything.'],
        ['<Esc>', 'From any mode back to Normal.'],
      ],
      tips: ['Lost? Press <code>&lt;Esc&gt;</code> twice — you are in Normal mode.'],
    },
  });

  Trainer.tasks('vim-modes/modes', [
    {
      id: 'mode-R', title: 'Replace mode (R)',
      prompt: 'Bump the version to <code>2.1.3</code> by typing over the old one. The cursor is on the <code>1</code>.',
      vim: buf('version.py', 'version = "1.0.0"', 0, 11),
      hint: '<code>R</code>, type <code>2.1.3</code>, <code>&lt;Esc&gt;</code>. Same length, so nothing else moves.',
      solution: 'R2.1.3<Esc>',
    },
    {
      id: 'mode-R-longer', title: 'Replace past the end',
      prompt: 'Change <code>TODO</code> to <code>IN PROGRESS</code> in Replace mode: once the old text is used up, typing just appends.',
      vim: buf('task.yml', 'status: TODO', 0, 8),
      hint: '<code>RIN PROGRESS&lt;Esc&gt;</code>.',
      solution: 'RIN PROGRESS<Esc>',
    },
    {
      id: 'mode-ctrl-o', title: 'One command from Insert (<C-o>)',
      prompt: 'Append <code>!</code> to the line, then — without leaving Insert mode — jump to the line start and type <code>-&nbsp;</code>. Result: <code>- buy milk!</code>',
      vim: buf('todo.md', 'buy milk', 0, 0),
      hint: '<code>A!</code>, then <code>&lt;C-o&gt;0</code> (lualine shows (INSERT) for that one command), then <code>- </code> and <code>&lt;Esc&gt;</code>.',
      solution: 'A!<C-o>0- <Esc>',
    },
    {
      id: 'mode-ctrl-w', title: 'Delete a word while typing (<C-w>)',
      prompt: 'Append <code>&nbsp;really fast</code>, then change your mind: delete <code>fast</code> with <code>&lt;C-w&gt;</code> and type <code>slow</code>, all in one Insert.',
      vim: buf('notes.txt', 'run', 0, 0),
      hint: '<code>A really fast</code> <code>&lt;C-w&gt;</code> <code>slow</code> <code>&lt;Esc&gt;</code>.',
      solution: 'A really fast<C-w>slow<Esc>',
    },
    {
      id: 'mode-ctrl-r', title: 'Paste while typing (<C-r>")',
      prompt: 'Copy the quoted token (with its quotes) and append it to the second line from Insert mode.',
      vim: buf('auth.py', 'TOKEN = "s3cr3t"\nheaders = ', 0, 9),
      hint: '<code>ya"</code> yanks it with the quotes, <code>j</code>, <code>A</code>, then <code>&lt;C-r&gt;"</code> inserts the unnamed register.',
      solution: 'ya"jA<C-r>"<Esc>',
    },
    {
      id: 'mode-v-to-V', title: 'Switch Visual kinds',
      prompt: 'Start a character selection with <code>v</code>, extend it down a line, then switch to line-wise with <code>V</code> and delete both lines.',
      vim: buf('imports.py', 'import os\nimport sys\nimport re', 0, 4),
      hint: '<code>vj</code> selects part of two lines; <code>V</code> turns it into whole lines; <code>d</code>.',
      solution: 'vjVd',
    },
    {
      id: 'mode-op-pending', title: 'Operator-pending',
      prompt: 'Press <code>d</code> and stop: lualine shows O-PENDING and which-key lists what can follow. Finish it with <code>}</code> to delete the first paragraph.',
      vim: buf('vars.py', 'a = 1\nb = 2\n\nc = 3', 0, 0),
      hint: '<code>d}</code> deletes up to the next empty line.',
      solution: 'd}',
    },
  ]);

  Trainer.level({
    id: 'vim-modes/limits', module: 'vim-modes', name: 'Not simulated here',
    intro: {
      title: 'What this editor does not simulate',
      body: `<p>The editor here covers Vim editing and LazyVim's editing defaults. These parts are left out — all of them work in your real Neovim:</p>
        <table class="limits">${Vim.LIMITS.map(([a, d]) => `<tr><td>${esc(a)}</td><td>${esc(d)}</td></tr>`).join('')}</table>
        <p>The same list is in the Reference: <button class="crumb-link" data-ref="nvim">nvim › not-simulated</button>. For the real thing, run <code>:Tutor</code> in Neovim — your config disables the tutor plugin, so remove <code>"tutor"</code> from <code>disabled_plugins</code> in <code>lua/config/lazy.lua</code> first.</p>`,
      examples: [],
    },
  });
})();
