// Neovim: operators (d c y > gU gc), counts, put, undo, dot repeat.
(function () {
  const py = (text, l, c, file) => ({ file: file || 'main.py', text, cursor: [l, c] });

  Trainer.module({ id: 'vim-operators', category: 'editor', group: 'Core Vim', name: 'Operators', commands: ['nvim'], blurb: 'Delete, change, yank: operator + motion, counts, undo and the dot.' });

  Trainer.level({
    id: 'vim-operators/delete', module: 'vim-operators', name: 'Delete',
    sandbox: py('def main():\n    config = load()\n    print("DEBUG", config)\n    run(config)', 2, 4),
    intro: {
      title: 'Operator + motion',
      body: `<p>An <b>operator</b> waits for a <b>motion</b> and acts on the text it covers. <code>d</code> deletes:</p>
        <pre class="flow">dw   delete to the next word       d$  to line end (= D)
de   to the end of the word        dt) till the next )
dd   the whole line (doubled)      3dd three lines</pre>
        <p>Press <code>d</code> and wait: which-key (bottom right) lists what can follow. <code>x</code> deletes the character under the cursor.</p>
        <p>Deleted text is not lost: it goes into a register, and <code>p</code> puts it back after the cursor — so <code>xp</code> swaps two letters, <code>ddp</code> two lines.</p>`,
      examples: [['dd', 'Delete the line.'], ['u', 'Undo it.'], ['dw', 'Delete a word.'], ['x', 'Delete a character.']],
    },
    cheatsheet: {
      points: [
        ['x', 'Delete the character under the cursor (<code>X</code> the one before).'],
        ['dw / de / db', 'Delete to next word / end of word / back.'],
        ['dd / 3dd', 'Delete one / three lines.'],
        ['D', 'Delete to the end of the line (<code>d$</code>).'],
        ['dt) / df)', 'Delete till / including the next <code>)</code>.'],
        ['dj / dk', 'Delete this line and the one below / above.'],
        ['dG / dgg', 'Delete to the end / start of the file.'],
        ['xp / ddp', 'Swap two characters / two lines.'],
      ],
      tips: ['Grammar: <code>[count] operator [count] motion</code> — <code>d3w</code> = <code>3dw</code>.'],
    },
  });

  Trainer.tasks('vim-operators/delete', [
    {
      id: 'vim-xp', title: 'Fix a typo (x, p)',
      prompt: 'Fix <code>retrun</code> → <code>return</code>. The cursor is on the misplaced <code>r</code>.',
      vim: py('    retrun total', 0, 7),
      hint: '<code>x</code> deletes the r, <code>p</code> puts it after the next letter: <code>xp</code> swaps two characters.',
      solution: 'xp',
    },
    {
      id: 'vim-dw', title: 'Delete a word (dw)',
      prompt: 'Remove the duplicated <code>the</code>.',
      vim: py('print("the the result")', 0, 11),
      hint: '<code>dw</code> deletes the word and the space after it.',
      solution: 'dw',
    },
    {
      id: 'vim-dd', title: 'Delete a line (dd)',
      prompt: 'Remove the debug print.',
      vim: py('def main():\n    config = load()\n    print("DEBUG", config)\n    run(config)', 2, 4),
      hint: '<code>dd</code>.',
      solution: 'dd',
    },
    {
      id: 'vim-3dd', title: 'Several lines (3dd)',
      prompt: 'Remove all three debug prints at once.',
      vim: py('def handler(event):\n    print("DEBUG 1")\n    print("DEBUG 2")\n    print("DEBUG 3")\n    return process(event)', 1, 4),
      hint: 'A count before <code>dd</code>: <code>3dd</code>. (<code>d2j</code> works too.)',
      solution: '3dd',
    },
    {
      id: 'vim-dt', title: 'Delete till (dt)',
      prompt: 'Remove the <code>retries=3,&nbsp;</code> argument. The cursor is on its <code>r</code>.',
      vim: py('send(message, retries=3, verbose=True)', 0, 14),
      hint: '<code>dtv</code>: delete till (not including) the next <code>v</code>.',
      solution: 'dtv',
    },
    {
      id: 'vim-D', title: 'To the end of the line (D)',
      prompt: 'Remove the trailing comment, including the spaces before it.',
      vim: py('total = price * qty  # TODO', 0, 19),
      hint: '<code>D</code> = <code>d$</code>.',
      solution: 'D',
    },
  ]);

  Trainer.level({
    id: 'vim-operators/change', module: 'vim-operators', name: 'Change',
    sandbox: py('timeout = 30\nretries = 5\ncolor = "red"', 0, 10, 'settings.py'),
    intro: {
      title: 'Change and friends',
      body: `<p><code>c</code> is <code>d</code> followed by Insert mode: <code>cw</code> replaces a word, <code>cc</code> the whole line (keeping its indent), <code>C</code> the rest of the line.</p>
        <p>One-key edits: <code>r</code> replaces one character, <code>~</code> toggles case, <code>J</code> joins the next line, <code>&lt;C-a&gt;</code> / <code>&lt;C-x&gt;</code> add / subtract on the number under or after the cursor.</p>
        <p>More operators: <code>&gt;</code> / <code>&lt;</code> indent, <code>gU</code> / <code>gu</code> upper / lower case, and <code>gc</code> comments (Neovim built-in): <code>gcc</code> toggles the comment of a line.</p>`,
      examples: [['cw60<Esc>', 'Change a word.'], ['j0fr', 'Go to the 5 …'], ['r3', '…replace it with 3.'], ['gcc', 'Comment the line.']],
    },
    cheatsheet: {
      points: [
        ['cw / ce', 'Change to the end of the word (both: <code>cw</code> does not eat the space).'],
        ['cc', 'Change the whole line, keep its indent.'],
        ['C', 'Change to the end of the line.'],
        ['r{char}', 'Replace one character.'],
        ['~', 'Toggle case of the character.'],
        ['gUe / guiw', 'Uppercase / lowercase (to end of word / the word).'],
        ['J', 'Join with the next line.'],
        ['>> / <<', 'Indent / dedent the line (2 spaces; 4 in Python).'],
        ['gcc / gc2j', 'Toggle comment: this line / three lines.'],
        ['<C-a> / 5<C-x>', 'Increment / subtract 5 from the number.'],
      ],
      tips: ['<code>s</code> is <b>not</b> "substitute" in LazyVim — it is flash. Use <code>cl</code> to replace one character with text.'],
    },
  });

  Trainer.tasks('vim-operators/change', [
    {
      id: 'vim-cw', title: 'Change a word (cw)',
      prompt: 'Change the timeout to <code>60</code>.',
      vim: py('timeout = 30', 0, 10, 'settings.py'),
      hint: '<code>cw</code>, type <code>60</code>, <code>&lt;Esc&gt;</code>.',
      solution: 'cw60<Esc>',
    },
    {
      id: 'vim-r', title: 'Replace one character (r)',
      prompt: 'Make it <code>retries = 3</code> without entering Insert mode.',
      vim: py('retries = 5', 0, 10, 'settings.py'),
      hint: '<code>r3</code>.',
      solution: 'r3',
    },
    {
      id: 'vim-cc', title: 'Change the whole line (cc)',
      prompt: 'Replace the line with <code>return "pong"</code>. Let mini.pairs close the quote for you.',
      vim: py('def ping():\n    return "pong!!!"', 1, 10),
      hint: '<code>cc</code> keeps the indent. Type <code>return "pong</code> — the closing <code>"</code> is already there.',
      solution: 'ccreturn "pong<Esc>',
    },
    {
      id: 'vim-C', title: 'Change to the end (C)',
      prompt: 'The cursor is on the opening quote. Change the value to <code>"blue"</code>.',
      vim: py('color = "red"', 0, 8, 'settings.py'),
      hint: '<code>C</code> deletes to the end of the line and enters Insert mode.',
      solution: 'C"blue<Esc>',
    },
    {
      id: 'vim-gU', title: 'Uppercase (gU)',
      prompt: 'It is a constant: make it <code>API_URL</code>.',
      vim: { file: 'config.ts', text: 'const api_url = "/api";', cursor: [0, 6] },
      hint: '<code>gU</code> + motion: <code>gUe</code> (or <code>gUiw</code>).',
      solution: 'gUe',
    },
    {
      id: 'vim-J', title: 'Join lines (J)',
      prompt: 'Put the expression on one line.',
      vim: py('message = "Hello, " +\n    name', 0, 0),
      hint: '<code>J</code> joins the next line and drops its indentation.',
      solution: 'J',
    },
    {
      id: 'vim-indent', title: 'Indent (>>)',
      prompt: 'The return statement belongs inside the function: indent it.',
      vim: py('def area(r):\nreturn 3.14 * r * r', 1, 0),
      hint: '<code>&gt;&gt;</code> indents by one level (4 spaces in Python files).',
      solution: '>>',
    },
    {
      id: 'vim-gcc', title: 'Comment a line (gcc)',
      prompt: 'Comment out the debug print.',
      vim: py('def main():\n    print("debug")\n    run()', 1, 4),
      hint: '<code>gcc</code> toggles the comment of the line; run it again to uncomment.',
      solution: 'gcc',
    },
    {
      id: 'vim-ctrl-a', title: 'Add to a number (<C-a>)',
      prompt: 'Raise the number from 3 to 8 without typing it.',
      vim: py('retries = 3', 0, 0, 'settings.py'),
      hint: '<code>5&lt;C-a&gt;</code> adds 5 to the next number on the line — the cursor does not need to be on it.',
      solution: '5<C-a>',
    },
  ]);

  Trainer.level({
    id: 'vim-operators/repeat', module: 'vim-operators', name: 'Copy, undo, repeat',
    sandbox: { file: 'consts.js', text: 'const a = 1\nconst b = 2\nconst c = 3', cursor: [0, 0] },
    intro: {
      title: 'Yank, put, undo and the dot',
      body: `<p><code>y</code> yanks (copies): <code>yy</code> a line, <code>yw</code> a word. <code>p</code> puts after the cursor (below for lines), <code>P</code> before. LazyVim shares the system clipboard, so yanks paste into other apps too, and the yanked text flashes briefly.</p>
        <p><code>u</code> undoes, <code>&lt;C-r&gt;</code> redoes. In Insert mode LazyVim adds undo steps after <code>,</code> <code>.</code> <code>;</code> — so one <code>u</code> may undo only part of what you typed.</p>
        <p><code>.</code> repeats the last change. Make a change once, move, press <code>.</code> — the most useful key in Vim.</p>`,
      examples: [['A;<Esc>', 'Add a semicolon.'], ['j.', 'Same on the next line.'], ['u', 'Undo.'], ['yyp', 'Duplicate the line.']],
    },
    cheatsheet: {
      points: [
        ['yy / yw / y$', 'Yank a line / word / to the end of line (<code>Y</code> = <code>y$</code> in Neovim).'],
        ['p / P', 'Put after / before (lines: below / above).'],
        ['yyp / ddp', 'Duplicate a line / move it down one.'],
        ['u / <C-r>', 'Undo / redo.'],
        ['.', 'Repeat the last change. With a count: <code>3.</code>'],
        ['*Nciwnew<Esc> then n.', 'Rename a word occurrence by occurrence: n to the next, . to change it.'],
      ],
      tips: ['A change = everything from entering Insert mode until <code>&lt;Esc&gt;</code>, or one operator command — that is what <code>.</code> repeats.', 'For a real rename across files use the LSP: <code>&lt;leader&gt;cr</code>.'],
    },
  });

  Trainer.tasks('vim-operators/repeat', [
    {
      id: 'vim-yyp', title: 'Duplicate a line (yyp)',
      prompt: 'Duplicate the <code>"web-1",</code> line (you would then edit the copy).',
      vim: py('servers = [\n    "web-1",\n]', 1, 4, 'servers.py'),
      hint: '<code>yy</code> yanks the line, <code>p</code> puts it below.',
      solution: 'yyp',
    },
    {
      id: 'vim-ddp', title: 'Swap two lines (ddp)',
      prompt: 'The steps are in the wrong order: swap the two lines.',
      vim: py('step_two()\nstep_one()', 0, 0),
      hint: '<code>dd</code> cuts the line, <code>p</code> puts it below the next one.',
      solution: 'ddp',
    },
    {
      id: 'vim-dot', title: 'Repeat with .',
      prompt: 'Add <code>;</code> to the end of all three lines. Do it once, then repeat it with <code>.</code>.',
      vim: { file: 'consts.js', text: 'const a = 1\nconst b = 2\nconst c = 3', cursor: [0, 0] },
      hint: '<code>A;&lt;Esc&gt;</code>, then <code>j.</code> <code>j.</code>',
      solution: 'A;<Esc>j.j.',
    },
    {
      id: 'vim-dot-rename', title: 'Rename with n and .',
      prompt: 'Rename every <code>total</code> to <code>sum</code>: change the first one, then jump with <code>n</code> and repeat with <code>.</code>.',
      vim: py('let total = 0\ntotal = total + price\nprint(total)', 0, 4, 'sum.py'),
      hint: '<code>*</code> searches the word (then <code>N</code> back to the first), <code>ciwsum&lt;Esc&gt;</code>, then <code>n.</code> three times.',
      solution: '*Nciwsum<Esc>n.n.n.',
    },
    {
      id: 'vim-undo', title: 'Undo (u)',
      prompt: 'Delete the first two lines with <code>dd</code> <code>dd</code>, then change your mind about the second: undo once.',
      vim: py('a = 1\nb = 2\nc = 3', 0, 0),
      hint: '<code>dddd</code> then <code>u</code>. Redo would be <code>&lt;C-r&gt;</code>.',
      solution: 'ddddu',
    },
  ]);
})();
