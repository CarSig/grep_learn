// Neovim: Visual mode (v V <C-v>), block insert / append, LazyVim's sticky < >.
(function () {
  const buf = (file, text, l, c) => ({ file, text, cursor: [l, c] });

  Trainer.module({ id: 'vim-visual', category: 'editor', group: 'Core Vim', name: 'Visual mode', commands: ['nvim'], blurb: 'Select first, then act: characters, lines, blocks — and edit many lines at once.' });

  Trainer.level({
    id: 'vim-visual/select', module: 'vim-visual', name: 'Select and act',
    sandbox: buf('imports.py', 'import os\nimport sys\nimport json\nimport re', 0, 0),
    intro: {
      title: 'Visual mode',
      body: `<p>Visual mode turns it around: <b>select first</b>, then press the operator.</p>
        <pre class="flow">v       characters          V       whole lines
&lt;C-v&gt;   a block (columns)   o       jump to the other end
then:   d delete · c change · y yank · &gt; indent · gc comment · p replace · J join · u / U case</pre>
        <p>Motions and text objects grow the selection: <code>viw</code> selects a word, <code>vi(</code> the inside of parentheses, <code>Vip</code> a paragraph.</p>
        <p>LazyVim keeps the selection after <code>&gt;</code> and <code>&lt;</code>, so you can press them again; <code>&lt;Esc&gt;</code> when done.</p>`,
      examples: [['Vj', 'Select two lines.'], ['d', 'Delete them.'], ['u', 'Undo.'], ['viw', 'Select a word.'], ['<Esc>', 'Leave Visual mode.']],
    },
    cheatsheet: {
      points: [
        ['v / V / <C-v>', 'Visual: characters / lines / block.'],
        ['viw · vi" · vip · vaf', 'Select a text object.'],
        ['o', 'Move to the other end of the selection.'],
        ['d · c · y · gc · J', 'Act on the selection.'],
        ['> / <', 'Indent / dedent; LazyVim keeps the selection — repeat, then <code>&lt;Esc&gt;</code>.'],
        ['p', 'Replace the selection with the register (the replaced text goes into it).'],
        ['gv', 'Select the last selection again.'],
        ['<A-j> / <A-k>', 'Move the selected lines down / up (LazyVim).'],
      ],
      tips: ['<code>viwp</code> replaces a word with what you yanked — no need to delete first.'],
    },
  });

  Trainer.tasks('vim-visual/select', [
    {
      id: 'vim-V-d', title: 'Select lines (V)',
      prompt: 'Delete the <code>sys</code> and <code>json</code> imports by selecting them first.',
      vim: buf('imports.py', 'import os\nimport sys\nimport json\nimport re', 1, 0),
      hint: '<code>V</code> selects the line, <code>j</code> extends it, <code>d</code> deletes.',
      solution: 'Vjd',
    },
    {
      id: 'vim-viwp', title: 'Replace a word (viwp)',
      prompt: 'Use the default port in the call: copy <code>8080</code> and put it in place of <code>3000</code>.',
      vim: buf('server.py', 'DEFAULT_PORT = 8080\nserver.listen(3000)', 0, 15),
      hint: '<code>yiw</code> copies 8080. <code>j</code> lands on 3000; <code>viw</code> selects it, <code>p</code> replaces it.',
      solution: 'yiwjviwp',
    },
    {
      id: 'vim-V-indent', title: 'Indent a selection (>)',
      prompt: 'Both lines belong inside the function: indent them, then leave Visual mode.',
      vim: buf('run.py', 'def run():\nprint("start")\nwork()', 1, 0),
      hint: '<code>Vj&gt;</code> — LazyVim keeps the selection, so finish with <code>&lt;Esc&gt;</code>.',
      solution: 'Vj><Esc>',
    },
    {
      id: 'vim-V-gc', title: 'Comment a selection (gc)',
      prompt: 'Comment out the two debug calls.',
      vim: buf('main.py', 'def main():\n    setup()\n    debug_dump()\n    debug_trace()\n    run()', 2, 4),
      hint: '<code>Vj</code> then <code>gc</code>. (Without Visual mode: <code>gcj</code>.)',
      solution: 'Vjgc',
    },
  ]);

  Trainer.level({
    id: 'vim-visual/block', module: 'vim-visual', name: 'Block mode',
    sandbox: buf('list.txt', 'milk\nbread\neggs', 0, 0),
    intro: {
      title: 'Edit many lines at once',
      body: `<p><code>&lt;C-v&gt;</code> selects a rectangle. Then:</p>
        <pre class="flow">I text &lt;Esc&gt;   insert the text at the left edge of every line
$A text &lt;Esc&gt;  append at the end of every line
d / c / r       delete / change / replace the block</pre>
        <p>You type on the first line only; the other lines get the text when you press <code>&lt;Esc&gt;</code>. Your LazyVim has no multi-cursor plugin — this, <code>.</code> and macros cover most of it.</p>`,
      examples: [['<C-v>jjI- <Esc>', 'Prefix three lines.'], ['u', 'Undo.'], ['<C-v>jj$A;<Esc>', 'Append to three lines.']],
    },
    cheatsheet: {
      points: [
        ['<C-v>jj', 'Select a column across three lines.'],
        ['I…<Esc>', 'Insert before the block on every line.'],
        ['$A…<Esc>', 'Append at each line end (lines of different length).'],
        ['A…<Esc>', 'Append after the block column.'],
        ['d / c / r{char}', 'Delete / change / replace the block.'],
      ],
      tips: ['On a Mac, <code>&lt;C-v&gt;</code> is Control-v, not Cmd-v.'],
    },
  });

  Trainer.tasks('vim-visual/block', [
    {
      id: 'vim-block-I', title: 'Prefix every line (<C-v> I)',
      prompt: 'Turn the three lines into a list: <code>- milk</code>, <code>- bread</code>, <code>- eggs</code>.',
      vim: buf('list.md', 'milk\nbread\neggs', 0, 0),
      hint: '<code>&lt;C-v&gt;jj</code> selects the first column, <code>I- </code> types on the first line, <code>&lt;Esc&gt;</code> copies it down.',
      solution: '<C-v>jjI- <Esc>',
    },
    {
      id: 'vim-block-A', title: 'Append to every line ($A)',
      prompt: 'Add a comma after each host.',
      vim: buf('hosts.txt', '"web-1"\n"web-2"\n"db-primary"', 0, 0),
      hint: '<code>&lt;C-v&gt;jj$</code> extends every line to its end (they differ in length), then <code>A,&lt;Esc&gt;</code>.',
      solution: '<C-v>jj$A,<Esc>',
    },
    {
      id: 'vim-block-d', title: 'Delete a column',
      prompt: 'Remove the <code>01.&nbsp;</code> … <code>03.&nbsp;</code> numbering in front of each line.',
      vim: buf('steps.txt', '01. install\n02. configure\n03. run', 0, 0),
      hint: '<code>&lt;C-v&gt;</code>, <code>jj</code> down, <code>3l</code> right to cover <code>01.&nbsp;</code>, then <code>d</code>.',
      solution: '<C-v>jj3ld',
    },
  ]);
})();
