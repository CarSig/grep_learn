# Terminal trainer

Open `index.html` in a browser. No build, no server.

- Top bar: **Home · Basics · Commands · Workflows · Challenges · AWS · Neovim · Reference**.
- Neovim pages show an editor (`js/vim/`) instead of terminal + files: a Neovim emulator with stock LazyVim behaviour (flash `s` / multi-line `f t`, mini.ai objects, mini.pairs, `gc`, which-key, noice popup, relative numbers, tokyonight). Leader and plugin keys only show a notification.
- Neovim task: `vim: {file, text, cursor: [line, col]}`, `solution` = keys in Vim notation (`ciwfoo<Esc>`). Passes in Normal mode when the buffer equals the solution's result; if the solution does not edit, when the cursor matches. `check: 'text' | 'cursor' | 'both'` overrides. Level `sandbox: {file, text, cursor}` = buffer on Learn pages; clicked keys play in it.
- Home: module cards per category with progress. A module = levels.
- Module sidebar: **Learn** (level intros, "What is X?" lessons, cheat sheets) · **Practice** (tasks) · **Reference** (its commands).
- Reference: per command synopsis, options table, recipes, "learn and practise it" links; search across all commands and options. `real only` = exists in real life, not simulated.
- Terminal emulates a shell (pipes, globs, brace expansion, quotes) over mock files; commands in `js/commands/`.
- `ps aux kill pgrep pkill` use a mock process table; `git` a mock repo whose working tree is the mock files. `reset` restores processes, files and repo; opening a page resets them too.
- `aws` uses a mock account (`data/aws.js`): `s3` `s3api` `ec2` `sts` `iam` `logs` `configure`; `--query` (JMESPath subset), `--output json|text|table`. `reset` restores it.
- A task passes when your output equals the output of its solution; `check: 'git' | 'procs' | 'aws'` tasks compare state instead (`aws`: buckets, objects, instance states, local files).
- **Help** / F1 / `?` next to a past command: explains each token.
- Right-click a command, flag or example (or a selection inside one): short explanation popover (`Help.quick`).
- ↑/↓ history, Tab completes paths, `clear`.
- Progress (solved tasks, read lessons, last page per module, last 100 commands) in localStorage key `terminal-trainer-v1`.

## Files
- `data/files.js` mock files · `data/processes.js` mock processes · `data/repo.js` mock git history (commits as edits relative to the mock files) · `data/aws.js` mock AWS account.
- `js/core/regex.js` POSIX regex → JS, globs → JS.
- `js/core/shell.js` tokenizer, pipes, globs, mutable files, `register`, `doc`, `onReset`.
- `js/core/trainer.js` content registry: categories, `Trainer.module / level / tasks`.
- `js/commands/*.js` one file per command (or family): implementation + `Shell.doc` reference data.
- `content/modules/*.js` one file per module: levels with intro, cheat sheet, tasks. Script order in `index.html` = display order.
- `js/vim/vim.js` Neovim emulator (no DOM): `Vim.create(buf).feed(keys)`, `Vim.explain(keys)`, `Vim.whichKey(ed)`, key reference tables · `js/vim/editor.js` editor pane, `nvim` shell command and Reference page.
- `js/ui/app.js` navigation, pages, terminal, checking · `js/ui/help.js` explainer · `js/ui/reference.js` reference pages.
- Not simulated: git conflict resolution, `--graph`, editors, `reflog`; aws `--output yaml`, `configure set`, services beyond the list above; Neovim: see `Vim.LIMITS` (`js/vim/vim.js`), shown in Reference › nvim › not-simulated and the lesson "All the modes › Not simulated here".

## Adding content

Module (`content/modules/NAME.js`, plus a `<script>` line in `index.html`):

```js
Trainer.module({ id: 'sed', category: 'commands', group: 'Text', name: 'sed', commands: ['sed'], blurb: 'Edit text in a stream.' });
Trainer.level({
  id: 'sed/basics', module: 'sed', name: 'Basics',
  intro: { title: '…', body: `<p>…</p>`, examples: [['sed …', 'what it does']] },
  cheatsheet: { points: [['sed …', 'html description']], tips: ['html'] },
});
Trainer.tasks('sed/basics', [
  {
    id: 'unique-never-renamed',   // progress key
    title: 'Short title',
    prompt: 'What to do. HTML allowed.',
    files: ['logs/server.log'],   // chips on the card; '.' = whole project, '::ps' = process list
    hint: 'Nudge, HTML allowed.',
    solution: 'grep -n ERROR logs/server.log',
    // about: `<p>…</p>`, aboutTitle, demo: [cmd] → a "What is X?" lesson in Learn
    // setup: [cmd] → run on fresh state before the task
    // check: 'git' | 'procs' → compare repo / process state instead of output
  },
]);
```

- Categories: `basics`, `commands`, `workflows`, `challenges`, `aws`, `editor` (`js/core/trainer.js`).
- Browser console warns if a Neovim solution leaves Insert / pending mode or changes nothing.
- Expected output = output of `solution`; any command with identical output passes.
- Escape backslashes in JS strings: `"grep -E \"[0-9]+\\.\""`.
- Browser console warns if a solution errors or prints nothing, and errors on a missing/duplicate `id`.

Command (`js/commands/NAME.js`, plus a `<script>` line before the content files):

```js
Shell.register('name', function (args, stdin, ctx) { return { out: Shell.txt(lines), err: [], status: 0 }; });
Shell.doc('name', { group: 'Text', synopsis: 'name [OPTIONS] FILE', summary: '…',
  flags: [{ f: '-x', long: '--example', arg: 'N', d: 'html', ex: 'name -x 1 users.csv', real: true }],
  recipes: [['cmd', 'desc', real?]], seeAlso: ['grep'], notes: ['html'] });
```
- Help explainer and Reference both read `Shell.doc` data.
- New mock file: add ``'dir/name.ext': f(String.raw`...`)`` to `data/files.js`.
