// Neovim: f / t (flash), %, search, *, flash jump (s).
(function () {
  const server = {
    file: 'server.ts',
    text: `import express from "express";

const app = express();
const port = 3000;

app.get("/health", (req, res) => {
  res.send({ status: "ok" });
});

app.listen(port, () => {
  console.log(\`listening on \${port}\`);
});`,
  };
  const at = (l, c) => ({ ...server, cursor: [l, c] });

  Trainer.module({ id: 'vim-jump', category: 'editor', group: 'Core Vim', name: 'Jump & search', commands: ['nvim'], blurb: 'f / t with flash, %, / search, * and flash jumps with s.' });

  Trainer.level({
    id: 'vim-jump/find', module: 'vim-jump', name: 'Find a character',
    sandbox: at(5, 0),
    intro: {
      title: 'f and t — with flash',
      body: `<p><code>f(</code> jumps to the next <code>(</code>, <code>t(</code> to just before it; <code>F</code> and <code>T</code> go backwards. <code>;</code> and <code>,</code> repeat forward / backward.</p>
        <p>Your LazyVim has <b>flash.nvim</b>, which changes them a little:</p>
        <ul><li>they search <b>across lines</b>, not just the current one;</li>
        <li>pressing <code>f</code> again goes to the next match (<code>F</code> the previous) — no need for <code>;</code>.</li></ul>
        <p><code>%</code> jumps between matching brackets.</p>`,
      examples: [['f(', 'Next (.'], ['f(f', 'The one after that (flash).'], ['t:', 'Just before the next :.'], ['%', 'Matching bracket.']],
    },
    cheatsheet: {
      points: [
        ['f{char} / F{char}', 'To the next / previous char. flash: across lines.'],
        ['t{char} / T{char}', 'Till: stop one before (after) it — handy with operators: <code>dt)</code>.'],
        ['f again / ;', 'Next match (flash repeats with f itself; <code>;</code> works too).'],
        ['F again / ,', 'Previous match.'],
        ['%', 'Matching ( ) [ ] { }.'],
      ],
      tips: ['In plain Vim, f / t stay on the current line — your config is different.'],
    },
  });

  Trainer.tasks('vim-jump/find', [
    {
      id: 'vim-f', title: 'f: to a character',
      prompt: 'Jump to the first <code>(</code> of the line.',
      vim: at(5, 0),
      hint: '<code>f(</code>.',
      solution: 'f(',
    },
    {
      id: 'vim-f-again', title: 'f again (flash)',
      prompt: 'Jump to the <b>second</b> <code>(</code> of the line — the one before <code>req</code>.',
      vim: at(5, 0),
      hint: '<code>f(</code>, then <code>f</code> again: flash goes to the next match. (<code>f(;</code> also works.)',
      solution: 'f(f',
    },
    {
      id: 'vim-t', title: 't: just before',
      prompt: 'Put the cursor on the last letter of <code>status</code>, right before the <code>:</code>.',
      vim: at(6, 2),
      hint: '<code>t:</code> stops one character before the <code>:</code>.',
      solution: 't:',
    },
    {
      id: 'vim-F', title: 'F: backwards',
      prompt: 'From the end of the line, jump back to the <code>{</code>.',
      vim: at(6, 28),
      hint: '<code>F{</code>.',
      solution: 'F{',
    },
    {
      id: 'vim-f-lines', title: 'f across lines (flash)',
      prompt: 'From the top of the file, jump to the <code>3</code> of <code>3000</code> with a single <code>f</code>.',
      vim: at(0, 0),
      hint: '<code>f3</code> — flash searches the following lines too. Plain Vim would fail here.',
      solution: 'f3',
    },
    {
      id: 'vim-percent', title: 'Matching bracket (%)',
      prompt: 'The cursor is on the <code>{</code> that opens the handler. Jump to the <code>}</code> that closes it.',
      vim: at(5, 33),
      hint: '<code>%</code>.',
      solution: '%',
    },
  ]);

  Trainer.level({
    id: 'vim-jump/search', module: 'vim-jump', name: 'Search and flash',
    sandbox: at(0, 0),
    intro: {
      title: 'Search, and jump anywhere with s',
      body: `<p><code>/text</code> Enter searches forward, <code>?text</code> backward. <code>n</code> / <code>N</code> go to the next / previous match — in LazyVim <code>n</code> is always forward, whichever way you searched. Search ignores case unless you type a capital (smartcase). <code>&lt;Esc&gt;</code> clears the highlight.</p>
        <p><code>*</code> searches the word under the cursor (<code>#</code> backward).</p>
        <p><b>flash</b>: press <code>s</code>, type a couple of characters of where you want to go, and a pink <b>label</b> appears next to every match — type the label to jump there. Usually 3–4 keys to anywhere on screen.</p>
        <p>The search box pops up in the middle (noice.nvim) instead of the bottom line.</p>`,
      examples: [['/listen<CR>', 'Search.'], ['n', 'Next match.'], ['*', 'Next match of this word.'], ['soka', 'flash: s, "ok", label a.']],
    },
    cheatsheet: {
      points: [
        ['/pattern<CR>', 'Search forward (regex, smartcase).'],
        ['?pattern<CR>', 'Search backward.'],
        ['n / N', 'Next / previous match (LazyVim: always forward / backward).'],
        ['* / #', 'Next / previous match of the word under the cursor.'],
        ['<Esc>', 'Clear the highlight (LazyVim).'],
        ['s{chars}{label}', 'flash jump: type what you see, then the label.'],
        ['S', 'flash treesitter: select a whole code node with a label.'],
        ['ma / `a', 'Set mark a / jump back to it exactly (<code>\'a</code> = its line).'],
      ],
      tips: ['<code>\\&lt;port\\&gt;</code> matches the whole word only.', 'Search is a motion too: <code>d/foo</code> deletes up to the next foo.'],
    },
  });

  Trainer.tasks('vim-jump/search', [
    {
      id: 'vim-search', title: 'Search forward (/)',
      prompt: 'Jump to <code>listen</code> by searching for it.',
      vim: at(0, 0),
      hint: '<code>/listen</code> then Enter.',
      solution: '/listen<CR>',
    },
    {
      id: 'vim-search-n', title: 'Next match (n)',
      prompt: 'Search for <code>port</code> and press <code>n</code> until you are on the one in <code>app.listen(port</code>. Notice that <code>import</code> matches too.',
      vim: at(0, 0),
      hint: '<code>/port</code> Enter lands inside <code>import</code>; <code>n</code> twice.',
      solution: '/port<CR>nn',
    },
    {
      id: 'vim-search-back', title: 'Search backward (?)',
      prompt: 'From the bottom, search backward for <code>express</code>: the nearest one above.',
      vim: at(11, 0),
      hint: '<code>?express</code> then Enter.',
      solution: '?express<CR>',
    },
    {
      id: 'vim-star', title: 'Word under the cursor (*)',
      prompt: 'The cursor is on <code>app</code>. Jump to the next place that uses <code>app</code>.',
      vim: at(2, 6),
      hint: '<code>*</code> searches the whole word under the cursor.',
      solution: '*',
    },
    {
      id: 'vim-flash', title: 'flash jump (s)',
      prompt: 'Jump to <code>ok</code> with flash: press <code>s</code>, type <code>ok</code>, then the pink label that appears on it.',
      vim: at(0, 0),
      hint: '<code>s</code> <code>o</code> <code>k</code> — the label is <code>a</code>.',
      solution: 'soka',
    },
  ]);
})();
