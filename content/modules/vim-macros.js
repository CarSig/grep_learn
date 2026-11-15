// Neovim: registers ("0 "_ "a) and macros (q, @, @@, Q).
(function () {
  const buf = (file, text, l, c) => ({ file, text, cursor: [l, c] });

  Trainer.module({ id: 'vim-macros', category: 'editor', group: 'Core Vim', name: 'Registers & macros', commands: ['nvim'], blurb: 'Where yanks and deletes go, and recording keys to replay them.' });

  Trainer.level({
    id: 'vim-macros/registers', module: 'vim-macros', name: 'Registers',
    sandbox: buf('vars.py', 'name = "Ana"\n# delete me\ngreeting = ', 0, 8),
    intro: {
      title: 'Registers',
      body: `<p>Every yank and delete lands in a <b>register</b>. <code>p</code> uses the unnamed one — which a later delete overwrites. That is why "yank, delete something, paste" pastes the wrong thing.</p>
        <pre class="flow">"0     the last yank (deletes don't touch it)
"1-"9  the last line deletes        "-   the last small delete
"a-"z  your own: "ayy yank into a, "ap put it, "Ayy append to it
"_     black hole: "_dd deletes without touching any register
"+     the system clipboard — the same as "" in LazyVim</pre>
        <p>Type <code>"</code> and wait: which-key shows what each register holds. <code>:reg</code> lists them all.</p>`,
      examples: [['yi"', 'Yank Ana.'], ['jdd', 'Delete a line (overwrites "").'], ['$"0p', 'Put the yank anyway.'], [':reg<CR>', 'List registers.']],
    },
    cheatsheet: {
      points: [
        ['"0p', 'Put the last yank, even after deletes.'],
        ['"_dd · "_diw', 'Delete without saving it anywhere.'],
        ['"ayy · "ap', 'Yank into / put from register a.'],
        ['"Ayy', 'Append to register a.'],
        [':reg', 'Show all registers.'],
        ['<C-r>a', 'In Insert or Command-line mode: insert register a.'],
      ],
      tips: ['Visual <code>p</code> puts the replaced text into the register — use <code>P</code> to keep the register as it was.'],
    },
  });

  Trainer.tasks('vim-macros/registers', [
    {
      id: 'vim-reg-0', title: 'The yank register ("0)',
      prompt: 'Make the last line <code>greeting = Ana</code>: yank <code>Ana</code>, delete the comment line with <code>dd</code>, then put the yank at the end of the last line.',
      vim: buf('vars.py', 'name = "Ana"\n# delete me\ngreeting = ', 0, 8),
      hint: 'After <code>dd</code>, plain <code>p</code> would put the deleted line. <code>"0p</code> puts the last yank: <code>yi"</code> <code>j</code> <code>dd</code> <code>$</code> <code>"0p</code>.',
      solution: 'yi"jdd$"0p',
    },
    {
      id: 'vim-reg-blackhole', title: 'Delete into the black hole ("_)',
      prompt: 'Make it <code>result = 42</code>: yank <code>42</code>, delete the <code>old = 1</code> line <b>without</b> overwriting the yank, then paste with plain <code>p</code>.',
      vim: buf('calc.py', 'value = 42\nold = 1\nresult = ', 0, 8),
      hint: '<code>yiw</code>, <code>j</code>, <code>"_dd</code>, <code>$p</code>.',
      solution: 'yiwj"_dd$p',
    },
  ]);

  Trainer.level({
    id: 'vim-macros/macros', module: 'vim-macros', name: 'Macros',
    sandbox: buf('team.txt', 'ana\nivan\nmila', 0, 0),
    intro: {
      title: 'Record and replay',
      body: `<p><code>qa</code> starts recording into register <code>a</code> (lualine shows <b>recording @a</b>), do the edit, <code>q</code> stops. <code>@a</code> replays it, <code>@@</code> replays the last one again, <code>5@a</code> five times. Neovim's <code>Q</code> replays the last recorded macro.</p>
        <p>Make macros repeatable: start with a motion that puts the cursor in the same spot on every line (<code>0</code>, <code>^</code>, <code>f=</code>), end by moving to the next line (<code>j</code>). A failing motion stops the replay — so <code>100@a</code> just runs until the last line.</p>`,
      examples: [['qaI"<Esc>A",<Esc>jq', 'Record.'], ['@a', 'Replay on the next line.'], ['@@', 'Again.']],
    },
    cheatsheet: {
      points: [
        ['qa … q', 'Record into register a.'],
        ['@a · 3@a', 'Replay once / three times.'],
        ['@@ · Q', 'Replay the last used / last recorded macro.'],
        ['100@a', 'Until it fails (end of file).'],
        [':%norm @a', 'Run macro a on every line.'],
        ['"ap … "ayy', 'Paste the macro as text, fix it, yank it back.'],
      ],
      tips: ['A macro is just text in a register: <code>:reg a</code> shows the keys.'],
    },
  });

  Trainer.tasks('vim-macros/macros', [
    {
      id: 'vim-macro-quote', title: 'Record a macro',
      prompt: 'Turn each name into <code>"ana",</code>: record the edit on the first line as macro <code>a</code>, then replay it on the other two.',
      vim: buf('team.txt', 'ana\nivan\nmila', 0, 0),
      hint: '<code>qa</code> <code>I"&lt;Esc&gt;</code> <code>A",&lt;Esc&gt;</code> <code>j</code> <code>q</code>, then <code>2@a</code>. (mini.pairs does not double the quote here: it sits next to a letter.)',
      solution: 'qaI"<Esc>A",<Esc>jq2@a',
    },
    {
      id: 'vim-macro-kv', title: 'Replay with @@',
      prompt: 'Convert <code>key=value</code> to <code>key: value</code> on every line with a macro. Replay it once with <code>@a</code>, then with <code>@@</code>.',
      vim: buf('app.conf', 'port=8080\nhost=localhost\ndebug=true', 0, 0),
      hint: '<code>qa</code> <code>0f=</code> <code>r:</code> <code>a&nbsp;&lt;Esc&gt;</code> <code>j</code> <code>q</code>, then <code>@a</code> <code>@@</code>.',
      solution: 'qa0f=r:a <Esc>jq@a@@',
    },
  ]);
})();
