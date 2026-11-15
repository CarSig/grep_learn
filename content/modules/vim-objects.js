// Neovim: text objects — built-in (iw a" i( ip it) and LazyVim's mini.ai (q b a u g f c).
(function () {
  const buf = (file, text, l, c) => ({ file, text, cursor: [l, c] });

  Trainer.module({ id: 'vim-objects', category: 'editor', group: 'Core Vim', name: 'Text objects', commands: ['nvim'], blurb: 'ciw, ci", da(, dap, cit — and mini.ai: quotes, brackets, arguments, functions.' });

  Trainer.level({
    id: 'vim-objects/builtin', module: 'vim-objects', name: 'Inside and around',
    sandbox: buf('api.py', 'url = "http://localhost:3000"\nsend(user, retries=3)\nprint(len(items))', 0, 0),
    intro: {
      title: 'Text objects',
      body: `<p>After an operator (or in Visual mode), <code>i</code> = <b>inside</b>, <code>a</code> = <b>around</b>, then what:</p>
        <pre class="flow">ciw   change inside word         daw  delete a word + its space
ci"   change inside "…"          da"  delete "…" with the quotes
di(   delete inside ( … )        dap  delete a paragraph
cit   change inside &lt;tag&gt;…&lt;/tag&gt;</pre>
        <p>The cursor can be anywhere in the object — no need to go to its start. With LazyVim's <b>mini.ai</b>, if the cursor is not inside one, it uses the <b>next</b> one: <code>ci"</code> at the start of a line changes the first string on it.</p>`,
      examples: [['ci"https://example.com<Esc>', 'Change the string.'], ['j0di(', 'Empty the parentheses.'], ['u', 'Undo.']],
    },
    cheatsheet: {
      points: [
        ['iw / aw', 'Word / word with its space.'],
        ['i" a" i\' a\' i` a`', 'Inside / around quotes (mini.ai: "around" = with the quotes, no extra spaces).'],
        ['i( a( · i[ a[ · i{ a{ · i< a<', 'Inside / around brackets (also <code>ib</code> / <code>iB</code> in plain Vim).'],
        ['ip / ap', 'Paragraph / with the empty lines after it.'],
        ['it / at', 'Inside / around an HTML or JSX tag.'],
        ['ciw · diw · yiw · viw', 'Same objects with every operator and in Visual mode.'],
      ],
      tips: ['Think "change inside quotes", not "go to the quote, delete to the other quote".'],
    },
  });

  Trainer.tasks('vim-objects/builtin', [
    {
      id: 'vim-ciw', title: 'Change inside word (ciw)',
      prompt: 'Rename <code>user_name</code> to <code>username</code>. The cursor is in the middle of the word.',
      vim: buf('user.py', 'user_name = get_name()', 0, 3),
      hint: '<code>ciw</code> — inside word, wherever the cursor is in it.',
      solution: 'ciwusername<Esc>',
    },
    {
      id: 'vim-daw', title: 'Delete a word (daw)',
      prompt: 'Remove <code>very</code> and one of the spaces around it.',
      vim: buf('msg.py', 'print("the very slow result")', 0, 12),
      hint: '<code>daw</code> = "a word": the word plus its space.',
      solution: 'daw',
    },
    {
      id: 'vim-ci-quote', title: 'Change inside quotes (ci")',
      prompt: 'Change the URL to <code>https://api.example.com</code>. Stay where you are: the cursor is at the line start.',
      vim: buf('api.py', 'url = "http://localhost:3000"', 0, 0),
      hint: '<code>ci"</code> works from before the string too: mini.ai picks the next quotes on the line.',
      solution: 'ci"https://api.example.com<Esc>',
    },
    {
      id: 'vim-di-paren', title: 'Empty the parentheses (di()',
      prompt: 'Delete all the arguments of <code>send</code>, keep the parentheses.',
      vim: buf('api.py', 'send(user, retries=3)', 0, 6),
      hint: '<code>di(</code> (or <code>dib</code>).',
      solution: 'di(',
    },
    {
      id: 'vim-ci-paren-next', title: 'From outside the brackets',
      prompt: 'Make it <code>print(items)</code>. The cursor is on the <code>p</code> of print.',
      vim: buf('count.py', 'print(len(items))', 0, 0),
      hint: '<code>ci(</code> uses the next parentheses: the outer ones. Then type <code>items</code>.',
      solution: 'ci(items<Esc>',
    },
    {
      id: 'vim-dap', title: 'Delete a paragraph (dap)',
      prompt: 'Delete the old function and the empty line after it.',
      vim: buf('funcs.py', 'def old():\n    pass\n\ndef new():\n    return 1', 0, 0),
      hint: '<code>dap</code>: a paragraph plus the blank lines after it.',
      solution: 'dap',
    },
    {
      id: 'vim-cit', title: 'Change inside a tag (cit)',
      prompt: 'Change the heading text to <code>Welcome</code>.',
      vim: buf('index.html', '<h1>Hello</h1>', 0, 0),
      hint: '<code>cit</code> = change inside tag.',
      solution: 'citWelcome<Esc>',
    },
  ]);

  Trainer.level({
    id: 'vim-objects/miniai', module: 'vim-objects', name: 'mini.ai extras',
    sandbox: buf('db.ts', 'connect(host, 5432, timeout);\nconst msg = \'hi\';\ntotal = items[index];', 0, 0),
    intro: {
      title: 'Text objects from mini.ai',
      body: `<p>LazyVim adds more objects through <b>mini.ai</b> and treesitter:</p>
        <pre class="flow">q   any quote " ' \`          b   any bracket ( [ {
a   function argument         u   function call   name(…)
f   function (treesitter)     c   class (treesitter)
g   whole buffer              d   digits</pre>
        <p><code>cia</code> changes one argument and leaves the commas alone; <code>daa</code> deletes it with its comma. <code>vaf</code> selects the whole function you are in, <code>yaf</code> copies it.</p>
        <p>Press <code>d</code> then <code>i</code> and wait: which-key lists all of them.</p>`,
      examples: [['cia3306<Esc>', 'Change one argument.'], ['jciqhello<Esc>', 'Any quotes.'], ['jcibi + 1<Esc>', 'Any brackets.']],
    },
    cheatsheet: {
      points: [
        ['ciq / daq', 'Inside / around the nearest quotes, whichever kind.'],
        ['cib / dab', 'Inside / around the nearest ( [ or {.'],
        ['cia / daa', 'One argument (daa takes its comma too).'],
        ['ciu / dau', 'Inside a call\'s parentheses / the whole call with its name.'],
        ['vaf / yaf / vif', 'Select / yank the function; inside = its body.'],
        ['vac / vic', 'Class.'],
        ['yag / gcag', 'Yank / comment the whole buffer.'],
      ],
      tips: ['Function and class objects come from treesitter, so they follow the real code structure in Python and TypeScript.'],
    },
  });

  Trainer.tasks('vim-objects/miniai', [
    {
      id: 'vim-ciq', title: 'Any quote (ciq)',
      prompt: 'Change the message to <code>hello</code>, keeping its single quotes.',
      vim: buf('msg.ts', "const msg = 'hi';", 0, 0),
      hint: '<code>ciq</code>: q = whichever quotes are nearest.',
      solution: 'ciqhello<Esc>',
    },
    {
      id: 'vim-cib', title: 'Any bracket (cib)',
      prompt: 'Make the index <code>i + 1</code>.',
      vim: buf('items.py', 'total = items[index]', 0, 0),
      hint: '<code>cib</code>: b = the nearest ( [ or {.',
      solution: 'cibi + 1<Esc>',
    },
    {
      id: 'vim-cia', title: 'Change an argument (cia)',
      prompt: 'Change the port argument to <code>3306</code>.',
      vim: buf('db.ts', 'connect(host, 5432, timeout);', 0, 14),
      hint: '<code>cia</code> — inside argument: just the value, not the commas.',
      solution: 'cia3306<Esc>',
    },
    {
      id: 'vim-daa', title: 'Delete an argument (daa)',
      prompt: 'Remove the <code>"r"</code> argument, including its comma.',
      vim: buf('read.py', 'open("data.csv", "r")', 0, 18),
      hint: '<code>daa</code> — around argument: the value and one comma.',
      solution: 'daa',
    },
    {
      id: 'vim-gcag', title: 'The whole buffer (ag)',
      prompt: 'Comment out the whole file in one command.',
      vim: buf('scratch.py', 'import os\nprint(os.getcwd())\nprint("done")', 1, 3),
      hint: '<code>gc</code> + <code>ag</code> (entire buffer).',
      solution: 'gcag',
    },
  ]);
})();
