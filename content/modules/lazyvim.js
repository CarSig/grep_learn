// LazyVim layer, matched to this setup: LazyVim + extras telescope, lang.python, lang.typescript (+ biome);
// own plugins lazygit.nvim (<leader>gg) and pyright using the project's .venv. Leader / plugin keys only notify here.
(function () {
  const buf = (file, text, l, c) => ({ file, text, cursor: [l, c] });
  const worker = buf('worker.py', 'import asyncio\n\n\nasync def worker(queue):\n    while True:\n        job = await queue.get()\n        print("job", job)', 0, 0);

  Trainer.module({ id: 'lazyvim', category: 'editor', group: 'Your LazyVim', name: 'LazyVim keys', commands: ['nvim'], blurb: 'Leader keys, which-key, flash, Telescope, LSP, git — the layer on top of Vim in your config.' });

  Trainer.level({
    id: 'lazyvim/editing', module: 'lazyvim', name: 'Editing extras',
    sandbox: worker,
    intro: {
      title: 'What LazyVim adds to editing',
      body: `<p>Your config is stock LazyVim (no custom keymaps), so these are its defaults:</p>
        <ul><li><b>which-key</b>: press any prefix — <code>&lt;Space&gt;</code>, <code>g</code>, <code>d</code>, <code>"</code> — and wait 300 ms: a list of what can follow appears bottom right.</li>
        <li><b>flash</b>: <code>s</code> jumps anywhere with labels; <code>f t F T</code> search across lines.</li>
        <li><b>comments</b>: <code>gcc</code>, <code>gc{motion}</code>, and <code>gco</code> / <code>gcO</code> to start a new comment line below / above.</li>
        <li><b>mini.pairs</b>: brackets and quotes close themselves.</li>
        <li><code>&lt;A-j&gt;</code> / <code>&lt;A-k&gt;</code> move lines; <code>&lt;C-s&gt;</code> saves; <code>H</code> / <code>L</code> switch buffers (tabs).</li></ul>
        <p>On macOS, Alt-j needs the terminal to send Option as Meta (iTerm2: Profiles → Keys → Left Option key: Esc+; WezTerm / Kitty / Ghostty have a similar setting).</p>`,
      examples: [['squ', 'flash: labels appear on "qu".'], ['<Esc>', 'Cancel.'], ['gcc', 'Comment the line.'], ['<leader>', 'Leader: wait for which-key.']],
    },
    cheatsheet: {
      points: [
        ['s{chars}{label}', 'flash jump.'],
        ['S', 'flash treesitter: select a code node.'],
        ['gco / gcO', 'New comment line below / above.'],
        ['gcc / gcip', 'Toggle comment: line / paragraph.'],
        ['<A-j> / <A-k>', 'Move line or selection down / up.'],
        ['<C-s>', 'Save (Normal, Insert, Visual).'],
        ['H / L', 'Previous / next buffer.'],
        ['<leader>bd', 'Close the buffer.'],
        ['<leader>ur', 'Clear highlight and redraw.'],
        ['<leader>ul / <leader>uL', 'Toggle line numbers / relative numbers.'],
      ],
      tips: ['<code>&lt;leader&gt;</code> is the space bar. Forgot a key? <code>&lt;leader&gt;sk</code> searches all keymaps.'],
    },
  });

  Trainer.tasks('lazyvim/editing', [
    {
      id: 'lz-flash', title: 'flash with a choice of labels',
      prompt: 'Jump to <code>queue.get()</code> with flash. Typing <code>s</code> <code>q</code> <code>u</code> labels both places that contain "qu" — pick the one on <code>queue.get</code>.',
      vim: worker,
      hint: 'Labels go to the nearest match first: <code>a</code> on <code>worker(queue)</code>, <code>s</code> on <code>queue.get</code>.',
      solution: 'squs',
    },
    {
      id: 'lz-gco', title: 'New comment line (gco)',
      prompt: 'Add a comment line <code># TODO: add timeout</code> below the return.',
      vim: buf('fetch.py', 'def fetch(url):\n    return requests.get(url)', 1, 4),
      hint: '<code>gco</code> opens a line below with <code>#&nbsp;</code> already typed and leaves you in Insert mode.',
      solution: 'gcoTODO: add timeout<Esc>',
    },
    {
      id: 'lz-gcip', title: 'Comment a paragraph (gcip)',
      prompt: 'Comment out the whole <code>b</code> function.',
      vim: buf('funcs.py', 'def a():\n    pass\n\ndef b():\n    pass', 3, 0),
      hint: '<code>gc</code> + <code>ip</code>.',
      solution: 'gcip',
    },
    {
      id: 'lz-alt-k', title: 'Move a line (<A-k>)',
      prompt: 'Setup must come first: move the current line up.',
      vim: buf('boot.py', 'run()\nsetup()', 1, 0),
      hint: '<code>&lt;A-k&gt;</code> (Alt/Option-k). Without LazyVim: <code>ddkP</code> or <code>:m-2</code>.',
      solution: '<A-k>',
    },
    {
      id: 'lz-pairs', title: 'Let mini.pairs close it',
      prompt: 'Replace <code>pass</code> with <code>print("hi")</code> — type only <code>print("hi</code>; mini.pairs adds the closing <code>")</code>.',
      vim: buf('hello.py', 'def hello():\n    pass', 1, 4),
      hint: '<code>cc</code> (keeps the indent), type <code>print("hi</code>, <code>&lt;Esc&gt;</code>. Typing the closers anyway just steps over them.',
      solution: 'ccprint("hi<Esc>',
    },
  ]);

  Trainer.level({
    id: 'lazyvim/find', module: 'lazyvim', name: 'Find files and text',
    sandbox: worker,
    intro: {
      title: 'Finding things: Telescope, explorer, buffers',
      body: `<p>You enabled the <b>telescope</b> extra, so the pickers are Telescope (fuzzy finder, with telescope-fzf-native; ripgrep and fd are installed). Type to filter, <code>&lt;C-j&gt;</code> / <code>&lt;C-k&gt;</code> or arrows to move, Enter to open, <code>&lt;C-v&gt;</code> / <code>&lt;C-x&gt;</code> to open in a vertical / horizontal split, <code>&lt;Esc&gt;</code> to close.</p>
        <p>"Root dir" = the project root (git or LSP root), "cwd" = where you started Neovim.</p>
        <p>Click a key below: the editor shows what it would open in your Neovim.</p>`,
      examples: [['<leader><Space>', 'Find files.'], ['<leader>/', 'Grep the project.'], ['<leader>,', 'Open buffers.'], ['<leader>e', 'File explorer.']],
    },
    cheatsheet: {
      points: [
        ['<leader><Space>', 'Find files (root dir). <code>&lt;leader&gt;ff</code> is the same.'],
        ['<leader>fr', 'Recent files.'],
        ['<leader>/', 'Live grep in the project (<code>&lt;leader&gt;sg</code> too).'],
        ['<leader>sw', 'Grep the word under the cursor.'],
        ['<leader>,', 'Switch between open buffers.'],
        ['<leader>e', 'File explorer (snacks): <code>a</code> add, <code>d</code> delete, <code>r</code> rename, <code>?</code> help.'],
        ['<leader>ss', 'Symbols in this file (functions, classes) via LSP.'],
        ['<leader>sk', 'Search keymaps.'],
        ['<leader>sh', 'Search help pages.'],
        ['<leader>sR', 'Resume the last picker.'],
        ['<leader>fc', 'Find files in your Neovim config.'],
        ['H / L', 'Previous / next buffer; <code>&lt;leader&gt;bd</code> closes one.'],
      ],
      tips: ['In a grep picker, <code>&lt;C-q&gt;</code> sends results to the quickfix list; <code>]q</code> / <code>[q</code> walk through them.'],
    },
  });

  Trainer.level({
    id: 'lazyvim/code', module: 'lazyvim', name: 'Code: LSP, completion, format',
    sandbox: worker,
    intro: {
      title: 'Language tools in your setup',
      body: `<p>Mason installed these for you: <b>pyright</b> and <b>ruff</b> (Python), <b>vtsls</b> and <b>biome</b> (TypeScript / JavaScript), <b>lua-language-server</b>, <b>stylua</b>, <b>shfmt</b>. Your <code>pyright-venv.lua</code> points pyright at the project's <code>.venv/bin/python</code> and silences two noisy checks (attribute access, incompatible variable override).</p>
        <p><b>Completion</b> is blink.cmp: suggestions pop up as you type; <code>&lt;CR&gt;</code> accepts, <code>&lt;C-n&gt;</code> / <code>&lt;C-p&gt;</code> move, <code>&lt;C-e&gt;</code> closes, <code>&lt;C-space&gt;</code> opens it by hand, <code>&lt;Tab&gt;</code> jumps inside snippets.</p>
        <p><b>Formatting</b> runs on save (conform: ruff for Python, biome for TS/JS). <code>&lt;leader&gt;uf</code> toggles it.</p>`,
      examples: [['gd', 'Goto definition.'], ['K', 'Hover docs.'], ['<leader>ca', 'Code action.'], ['<leader>cr', 'Rename.']],
    },
    cheatsheet: {
      points: [
        ['gd / gr', 'Goto definition / list references.'],
        ['gI / gy / gD', 'Goto implementation / type definition / declaration.'],
        ['K', 'Hover documentation (press again to enter the window).'],
        ['<leader>ca', 'Code action: quick fixes, imports.'],
        ['<leader>cr', 'Rename the symbol in the whole project.'],
        ['<leader>cf', 'Format the buffer (conform).'],
        ['<leader>co', 'Organize imports (TypeScript; ruff for Python).'],
        ['<leader>cd', 'Show the diagnostic of this line.'],
        [']d / [d', 'Next / previous diagnostic; <code>]e</code> errors, <code>]w</code> warnings.'],
        ['<leader>xx', 'All diagnostics in Trouble.'],
        ['<leader>cv', 'Pick a Python virtualenv (venv-selector).'],
        ['<leader>cm', 'Mason: install / update tools.'],
        ['<leader>cl', 'LSP info: which servers are attached.'],
      ],
      tips: ['If pyright cannot find your packages, check the venv: <code>&lt;leader&gt;cv</code>, or create <code>.venv</code> in the project root — your config picks it up.'],
    },
  });

  Trainer.level({
    id: 'lazyvim/git', module: 'lazyvim', name: 'Git',
    sandbox: worker,
    intro: {
      title: 'Git inside Neovim',
      body: `<p><b>gitsigns</b> marks changed lines in the sign column (left of the numbers). Jump between changed blocks ("hunks") and stage or reset them one at a time.</p>
        <p><code>&lt;leader&gt;gg</code> opens <b>lazygit</b> in a floating window — in your config it comes from your own <code>lazygit.nvim</code> plugin (<code>lua/plugins/lazygit.lua</code>), and lazygit is installed via Homebrew. Inside lazygit: <code>space</code> stage, <code>c</code> commit, <code>P</code> push, <code>?</code> help, <code>q</code> quit.</p>`,
      examples: [[']h', 'Next hunk.'], ['<leader>ghp', 'Preview hunk.'], ['<leader>gg', 'lazygit.']],
    },
    cheatsheet: {
      points: [
        [']h / [h', 'Next / previous hunk.'],
        ['<leader>ghs / ghr', 'Stage / reset the hunk (also on a Visual selection).'],
        ['<leader>ghS / ghR', 'Stage / reset the whole buffer.'],
        ['<leader>ghu', 'Undo stage hunk.'],
        ['<leader>ghp', 'Preview the hunk inline.'],
        ['<leader>ghb', 'Blame this line.'],
        ['<leader>ghd', 'Diff this file.'],
        ['<leader>gg', 'lazygit (your lazygit.nvim).'],
        ['<leader>gc', 'Commits (Telescope).'],
        ['<leader>gs', 'Status (Telescope).'],
        ['vih', 'Text object: the hunk under the cursor (<code>vih</code>, <code>dih</code>).'],
      ],
      tips: ['Practise the git commands themselves in the git module (Commands tab).'],
    },
  });

  Trainer.level({
    id: 'lazyvim/project', module: 'lazyvim', name: 'Project tools',
    sandbox: worker,
    intro: {
      title: 'Search and replace, TODOs, sessions, plugins',
      body: `<ul><li><b>grug-far</b> (<code>&lt;leader&gt;sr</code>): search and replace across the project with ripgrep, previewed before you apply it.</li>
        <li><b>todo-comments</b>: <code>TODO</code> <code>FIXME</code> <code>HACK</code> <code>NOTE</code> are highlighted; <code>]t</code> / <code>[t</code> jump, <code>&lt;leader&gt;st</code> lists them.</li>
        <li><b>trouble</b>: lists of diagnostics, TODOs, quickfix in a panel (<code>&lt;leader&gt;x…</code>).</li>
        <li><b>persistence</b>: sessions. <code>&lt;leader&gt;qs</code> restores the session of this directory.</li>
        <li><code>:Lazy</code> (<code>&lt;leader&gt;l</code>) updates plugins; <code>:LazyExtras</code> turns extras on or off; <code>:Mason</code> manages tools; <code>:checkhealth</code> diagnoses problems.</li></ul>`,
      examples: [['<leader>sr', 'grug-far.'], ['<leader>st', 'TODOs.'], ['<leader>qs', 'Restore session.'], ['<leader>l', 'Lazy.']],
    },
    cheatsheet: {
      points: [
        ['<leader>sr', 'Search and replace in the project (grug-far).'],
        [']t / [t', 'Next / previous TODO comment.'],
        ['<leader>st', 'All TODOs (Telescope).'],
        ['<leader>xt', 'TODOs in Trouble.'],
        ['<leader>qs / ql', 'Restore session of this directory / the last one.'],
        ['<leader>qq', 'Quit all.'],
        ['<leader>l', 'Lazy plugin manager.'],
        ['<leader>-  /  |', 'Split window below / right; <code>&lt;C-h/j/k/l&gt;</code> move between windows.'],
        ['<C-/>', 'Toggle a terminal.'],
        ['<leader>n', 'Notification history.'],
      ],
      tips: ['<code>:LazyExtras</code> is where your telescope, python and typescript extras were enabled.'],
    },
  });
})();
