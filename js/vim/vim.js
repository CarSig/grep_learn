// Neovim emulator with the defaults of a stock LazyVim install (no DOM).
// Neovim: Y = y$, Q replays the last recorded macro, gc / gcc comment. LazyVim: sw=2 (python, markdown 4), expandtab,
// ignorecase + smartcase, clipboard=unnamedplus, <Esc> clears hlsearch, n / N always forward / backward,
// visual < > keep the selection, <A-j> / <A-k> move lines, <C-s> saves, gco / gcO add a comment line,
// undo break points after , . ; in insert mode, H / L switch buffers, <Space> = leader.
// Plugins: flash (s jumps with labels; f F t T search across lines, f again = next), mini.ai text objects
// (q quote, b bracket, a argument, f function, c class, u call, g buffer, d digits; quotes without whitespace),
// mini.pairs (brackets and quotes close themselves, LazyVim skip rules).
// Vim.create({text, cursor: [line, col], file}) -> editor; editor.feed('ciwfoo<Esc>'). Exposes window.Vim.
(function () {
  'use strict';

  // ---------- keys ----------
  // Tokens: single characters, or '<Esc>' '<CR>' '<BS>' '<Tab>' '<Del>' '<Left>' … '<C-r>' '<A-j>'. Space is ' '.
  const NAMED = {
    esc: '<Esc>', escape: '<Esc>', cr: '<CR>', enter: '<CR>', return: '<CR>', bs: '<BS>', backspace: '<BS>', tab: '<Tab>',
    space: ' ', leader: ' ', lt: '<', bar: '|', bslash: '\\', del: '<Del>', left: '<Left>', right: '<Right>', up: '<Up>',
    down: '<Down>', home: '<Home>', end: '<End>',
  };
  function parseKeys(s) {
    const out = [];
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '<') {
        const m = /^<([^<>\s]+)>/.exec(s.slice(i));
        if (m) {
          const low = m[1].toLowerCase();
          let tok = NAMED[low] || null;
          if (!tok && /^[ca]-.$/.test(low)) tok = low === 'c-[' ? '<Esc>' : `<${low[0].toUpperCase()}-${low[2]}>`;
          if (tok) { out.push(tok); i += m[0].length - 1; continue; }
        }
      }
      out.push(s[i]);
    }
    return out;
  }
  const keyStr = (toks) => toks.map((t) => (t === '<' ? '<lt>' : t)).join('');

  // ---------- characters ----------
  const isWs = (ch) => ch === ' ' || ch === '\t';
  const isKw = (ch) => /[\wÀ-ɏ]/.test(ch);
  const cls = (ch, big) => (ch === undefined || ch === '\n' ? -1 : isWs(ch) ? 0 : big || isKw(ch) ? 1 : 2);
  const indentOf = (s) => /^[ \t]*/.exec(s)[0];
  const firstNb = (s) => { const m = /\S/.exec(s); return m ? m.index : Math.max(0, s.length - 1); };
  const nbIndex = (s) => { const m = /\S/.exec(s); return m ? m.index : s.length; };
  const isBlank = (s) => !/\S/.test(s);
  const before = (a, b) => a.l < b.l || (a.l === b.l && a.c < b.c);
  const OPEN = { '(': ')', '[': ']', '{': '}', '<': '>' };
  const CLOSE = { ')': '(', ']': '[', '}': '{', '>': '<' };
  const QUOTES = '"\'`';

  const FT = { py: 'python', js: 'javascript', mjs: 'javascript', ts: 'typescript', tsx: 'typescriptreact', jsx: 'javascriptreact', lua: 'lua', sh: 'sh', md: 'markdown', html: 'html', css: 'css', json: 'json', yml: 'yaml', yaml: 'yaml', conf: 'conf', txt: 'text', csv: 'csv' };
  const COMMENT = { python: '# %s', lua: '-- %s', javascript: '// %s', typescript: '// %s', typescriptreact: '// %s', javascriptreact: '// %s', sh: '# %s', yaml: '# %s', conf: '# %s', html: '<!-- %s -->', markdown: '<!-- %s -->', css: '/* %s */', json: '// %s' };
  const SW = { python: 4, markdown: 4 };

  // ---------- Vim regex -> JS ----------
  // Magic mode: \( \) \| \+ \? \= \{n,m} \{-} \< \> \d \w \s \a \l \u \x \h; \v very magic; \c / \C case.
  const CLASS = { a: '[A-Za-z]', l: '[a-z]', u: '[A-Z]', x: '[0-9A-Fa-f]', h: '[A-Za-z_]', n: '\\n', t: '\\t', e: '\\x1b', d: '\\d', D: '\\D', w: '\\w', W: '\\W', s: '\\s', S: '\\S', i: '\\w', k: '\\w', f: '\\S', p: '\\S' };
  function vimToJs(p) {
    let very = false;
    let ic = null;
    let out = '';
    let i = 0;
    const brace = (j) => {
      const k = p.indexOf('}', j);
      const end = k < 0 ? p.length : k;
      const body = p.slice(j, end).replace(/\\$/, '');
      i = end;
      if (body === '-') return '*?';
      if (body.startsWith('-')) return `{${body.slice(1) || '0,'}}?`;
      return `{${body}}`;
    };
    for (; i < p.length; i++) {
      const c = p[i];
      if (c === '\\') {
        const n = p[++i];
        if (n === undefined) { out += '\\\\'; break; }
        if (n === 'v') { very = true; continue; }
        if (n === 'm' || n === 'M' || n === 'V') { very = false; continue; }
        if (n === 'c') { ic = true; continue; }
        if (n === 'C') { ic = false; continue; }
        if (!very && '(|)+?'.includes(n)) { out += n; continue; }
        if (!very && n === '=') { out += '?'; continue; }
        if (!very && n === '{') { out += brace(i + 1); continue; }
        if (n === '<' || n === '>') { out += '\\b'; continue; }
        if (CLASS[n]) { out += CLASS[n]; continue; }
        out += /[A-Za-z0-9]/.test(n) ? n : '\\' + n;
        continue;
      }
      if (very) {
        if (c === '<' || c === '>') out += '\\b';
        else if (c === '=') out += '?';
        else if (c === '{') out += brace(i + 1);
        else out += c;
        continue;
      }
      if ('(|)+?{}'.includes(c)) { out += '\\' + c; continue; }
      out += c;
    }
    return { src: out, ic };
  }

  // Replacement: & or \0 whole match, \1…\9 groups, \r / \n line break, \t tab, \u \l next char, \U \L … \E.
  function expandRep(rep, m) {
    let out = '';
    let mode = null;
    let one = null;
    const add = (s) => {
      for (const ch of s) {
        let x = ch;
        if (one) { x = one === 'u' ? x.toUpperCase() : x.toLowerCase(); one = null; }
        else if (mode) x = mode === 'U' ? x.toUpperCase() : x.toLowerCase();
        out += x;
      }
    };
    for (let i = 0; i < rep.length; i++) {
      const c = rep[i];
      if (c === '\\') {
        const n = rep[++i];
        if (n === undefined) break;
        if (/\d/.test(n)) add(m[+n] || '');
        else if (n === 'r' || n === 'n') out += '\n';
        else if (n === 't') out += '\t';
        else if (n === 'u' || n === 'l') one = n;
        else if (n === 'U' || n === 'L') mode = n;
        else if (n === 'e' || n === 'E') mode = null;
        else add(n);
        continue;
      }
      if (c === '&') { add(m[0]); continue; }
      add(c);
    }
    return out;
  }

  // Split on an unescaped delimiter; "\/" becomes "/" when / is the delimiter.
  function splitDelim(s, d) {
    const parts = [''];
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '\\' && i + 1 < s.length) {
        parts[parts.length - 1] += s[i + 1] === d ? d : s[i] + s[i + 1];
        i++;
      } else if (s[i] === d) parts.push('');
      else parts[parts.length - 1] += s[i];
    }
    return parts;
  }

  // ---------- reference data (which-key, explanations, Reference page) ----------
  const MOTIONS = {
    h: 'left', j: 'down', k: 'up', l: 'right', w: 'next word', W: 'next WORD (only spaces separate)', b: 'back to word start',
    B: 'back to WORD start', e: 'end of word', E: 'end of WORD', ge: 'end of previous word', gE: 'end of previous WORD',
    0: 'start of line', '^': 'first non-blank character', $: 'end of line', g_: 'last non-blank character',
    gg: 'first line (with count: line N)', G: 'last line (with count: line N)', f: 'to the next CHAR (flash: across lines; f again = next)',
    F: 'back to CHAR', t: 'till before CHAR', T: 'back till after CHAR', ';': 'repeat f / t', ',': 'repeat f / t backwards',
    '%': 'matching bracket', '}': 'next empty line (paragraph)', '{': 'previous empty line (paragraph)', '/': 'search forward',
    '?': 'search backward', n: 'next match (always forward in LazyVim)', N: 'previous match', '*': 'next match of the word under the cursor',
    '#': 'previous match of the word under the cursor', "'": 'line of a mark', '`': 'exact position of a mark', _: 'first non-blank (count: lines down)',
    '<C-d>': 'half a page down', '<C-u>': 'half a page up', '+': 'first non-blank of next line', '-': 'first non-blank of previous line', '|': 'column N',
  };
  const OPDOCS = { d: 'delete', c: 'change (delete, then Insert mode)', y: 'yank (copy)', '>': 'indent', '<': 'dedent', 'g~': 'toggle case', gu: 'lowercase', gU: 'uppercase', gc: 'toggle comment', '=': 'reindent' };
  const OBJDOCS = {
    w: 'word', W: 'WORD', s: 'sentence', p: 'paragraph', '"': 'double quotes', "'": 'single quotes', '`': 'backticks', q: 'any quote (mini.ai)',
    '(': 'parentheses', ')': 'parentheses', b: 'any bracket ( [ { (mini.ai)', '[': 'square brackets', ']': 'square brackets', '{': 'braces', '}': 'braces',
    B: 'braces', '<': 'angle brackets', '>': 'angle brackets', t: 'HTML / XML tag', f: 'function (treesitter, mini.ai)', c: 'class (treesitter, mini.ai)',
    a: 'argument (mini.ai)', u: 'function call (mini.ai)', U: 'function call, name without dots (mini.ai)', g: 'entire buffer (mini.ai)', d: 'digits (mini.ai)',
  };
  const ACTDOCS = {
    x: 'delete the character', X: 'delete the character before', D: 'delete to end of line', C: 'change to end of line', Y: 'yank to end of line (Neovim)',
    p: 'put after cursor / below line', P: 'put before cursor / above line', r: 'replace one character with CHAR', '~': 'toggle case of the character',
    J: 'join with the next line', gJ: 'join without adding a space', u: 'undo', '<C-r>': 'redo', '.': 'repeat the last change',
    i: 'Insert before the cursor', a: 'append after the cursor', I: 'Insert at first non-blank', A: 'append at end of line', gI: 'Insert at column 0',
    o: 'open a line below', O: 'open a line above', v: 'Visual mode', V: 'Visual Line mode', '<C-v>': 'Visual Block mode', gv: 'reselect the last selection',
    q: 'record a macro into REG (q again stops)', '@': 'play the macro in REG (@@ = last one)', Q: 'replay the last recorded macro (Neovim)',
    m: 'set mark CHAR', ':': 'command line', '"': 'use register REG for the next delete / yank / put', s: 'flash jump: type chars, then a label (LazyVim)',
    S: 'flash treesitter selection (LazyVim)', '<C-a>': 'increment the number', '<C-x>': 'decrement the number', '&': 'repeat the last :s on this line',
    gco: 'add a comment line below (LazyVim)', gcO: 'add a comment line above (LazyVim)', '<A-j>': 'move line down (LazyVim)', '<A-k>': 'move line up (LazyVim)',
    '<C-s>': 'save the file (LazyVim)', ZZ: 'save and quit', ZQ: 'quit without saving', zz: 'scroll: cursor line to the middle', zt: 'scroll: cursor line to the top',
    zb: 'scroll: cursor line to the bottom', za: 'toggle fold', zc: 'close fold', zo: 'open fold', zR: 'open all folds', zM: 'close all folds',
    H: 'previous buffer (LazyVim, bufferline)', L: 'next buffer (LazyVim, bufferline)', '[b': 'previous buffer', ']b': 'next buffer',
    K: 'hover documentation (LSP)', gd: 'goto definition (LSP)', gr: 'references (LSP)', gD: 'goto declaration (LSP)', gI: 'goto implementation (LSP)',
    gy: 'goto type definition (LSP)', ']d': 'next diagnostic', '[d': 'previous diagnostic', ']e': 'next error', '[e': 'previous error',
    ']w': 'next warning', '[w': 'previous warning', ']h': 'next git hunk (gitsigns)', '[h': 'previous git hunk (gitsigns)', ']t': 'next TODO comment',
    '[t': 'previous TODO comment', ']q': 'next quickfix item', '[q': 'previous quickfix item', ']f': 'next function start', '[f': 'previous function start',
    '<C-h>': 'window left', '<C-j>': 'window below', '<C-k>': 'window above', '<C-l>': 'window right', '<C-o>': 'jump back', '<C-i>': 'jump forward',
    gx: 'open the link under the cursor', '<C-/>': 'toggle terminal (LazyVim)', R: 'Replace mode: typing overwrites, <BS> restores',
  };
  // Keys inside Insert / Replace mode.
  const INSDOCS = {
    '<Esc>': 'back to Normal mode', '<C-o>': 'run one Normal-mode command, then continue inserting', '<C-w>': 'delete the word before the cursor',
    '<C-u>': 'delete back to the start of the line', '<C-r>': 'insert register REG (<C-r>" = last yank / delete)', '<BS>': 'delete back (Replace mode: restore the original)',
    '<CR>': 'new line, indented', '<Tab>': 'indent (spaces)', '<A-j>': 'move line down (LazyVim)', '<A-k>': 'move line up (LazyVim)', '<C-s>': 'save and leave Insert (LazyVim)',
  };
  // Not simulated here: [area, what is missing / what to use instead].
  const LIMITS = [
    ['Plugin windows', 'Telescope pickers, the explorer, lazygit, Trouble, grug-far, Lazy, Mason: their keys only show a notification saying what would open.'],
    ['LSP and completion', 'No language server: no diagnostics, hover, goto definition, rename, code actions, blink.cmp completion, snippets or format-on-save.'],
    ['Windows, buffers, tabs', 'One buffer only: splits, <C-w> window commands, H / L buffer switching, :e and :split just notify.'],
    ['Normal-mode commands', 'cgn / gn, g<C-a>, gi, gp / gP, gq / gw formatting, = reindent, ga, U (line undo), M / H / L screen jumps, <C-e> / <C-y> scrolling.'],
    ['Jumps', 'Jump list (<C-o> / <C-i> in Normal mode), change list (g; g,), file marks A–Z.'],
    ['Text objects', 'Counts on objects (d2aw), sentences (is / as), [( ]). Treesitter objects f / c are approximations; multi-line i{ follows plain Vim.'],
    ['Insert mode', '<C-n> / <C-p> word completion, <C-t> / <C-d> indent, <C-v> literal keys, abbreviations, digraphs.'],
    ['Command line', ':s///c (confirm), \\= expressions, :!cmd filters, :read, :e file, :split, command history (↑), Tab completion, mini.pairs in the command line.'],
    ['Folds', 'za zc zo zR zM only notify.'],
    ['Undo', 'Undo tree / :earlier / persistent undo. u and <C-r> work step by step.'],
    ['Options', ':set only changes number / relativenumber (also <leader>ul / <leader>uL). No wrap, spell, list.'],
    ['Terminal mode', '<C-/> (LazyVim terminal) and terminal-mode keys only notify.'],
    ['Mouse', 'Clicking only focuses the editor; no mouse selection or scrolling.'],
  ];
  // LazyVim <leader> maps (stock config + telescope / python / typescript extras + your lazygit.nvim on <leader>gg).
  const LEADER = {
    ' ': 'Find Files (Root Dir)', ',': 'Switch Buffer', '/': 'Grep (Root Dir)', ':': 'Command History', e: 'Explorer (Root Dir)', E: 'Explorer (cwd)',
    '-': 'Split Window Below', '|': 'Split Window Right', l: 'Lazy (plugin manager)', L: 'LazyVim Changelog', K: 'Keywordprg', '`': 'Switch to Other Buffer', n: 'Notification History',
    ff: 'Find Files (Root Dir)', fF: 'Find Files (cwd)', fr: 'Recent Files', fR: 'Recent (cwd)', fb: 'Buffers', fc: 'Find Config File', fg: 'Find Files (git-files)', fn: 'New File', ft: 'Terminal (Root Dir)', fT: 'Terminal (cwd)',
    sg: 'Grep (Root Dir)', sG: 'Grep (cwd)', sw: 'Word under cursor (Root Dir)', sW: 'Word (cwd)', ss: 'Goto Symbol', sS: 'Goto Symbol (Workspace)', sr: 'Search and Replace (grug-far)',
    sk: 'Key Maps', sh: 'Help Pages', sd: 'Document Diagnostics', sD: 'Workspace Diagnostics', sb: 'Buffer (fuzzy lines)', 's"': 'Registers', sm: 'Jump to Mark',
    st: 'Todo', sT: 'Todo/Fix/Fixme', sR: 'Resume last search', sc: 'Command History', sC: 'Commands', sa: 'Auto Commands', sj: 'Jumplist', so: 'Options', sq: 'Quickfix List', sl: 'Location List',
    ca: 'Code Action', cr: 'Rename (LSP)', cR: 'Rename File', cf: 'Format (conform)', cd: 'Line Diagnostics', cl: 'Lsp Info', cm: 'Mason', cA: 'Source Action', co: 'Organize Imports', cv: 'Select VirtualEnv (venv-selector)',
    gg: 'LazyGit (your lazygit.nvim)', gG: 'Lazygit (cwd)', gb: 'Git Blame Line', gf: 'Git Current File History', gl: 'Git Log', gL: 'Git Log (cwd)', gs: 'Git Status', gc: 'Git Commits', gB: 'Git Browse (open in browser)',
    ghs: 'Stage Hunk', ghr: 'Reset Hunk', ghS: 'Stage Buffer', ghu: 'Undo Stage Hunk', ghR: 'Reset Buffer', ghp: 'Preview Hunk Inline', ghb: 'Blame Line', ghB: 'Blame Buffer', ghd: 'Diff This', ghD: 'Diff This ~',
    bd: 'Delete Buffer', bo: 'Delete Other Buffers', bD: 'Delete Buffer and Window', bb: 'Switch to Other Buffer', bp: 'Toggle Pin', bP: 'Delete Non-Pinned Buffers', bl: 'Delete Buffers to the Left', br: 'Delete Buffers to the Right',
    xx: 'Diagnostics (Trouble)', xX: 'Buffer Diagnostics (Trouble)', xL: 'Location List (Trouble)', xQ: 'Quickfix List (Trouble)', xt: 'Todo (Trouble)', xT: 'Todo/Fix/Fixme (Trouble)', xl: 'Location List', xq: 'Quickfix List',
    qq: 'Quit All', qs: 'Restore Session', qS: 'Select Session', ql: 'Restore Last Session', qd: "Don't Save Current Session",
    uf: 'Toggle Auto Format (Global)', uF: 'Toggle Auto Format (Buffer)', us: 'Toggle Spelling', uw: 'Toggle Wrap', ul: 'Toggle Line Numbers', uL: 'Toggle Relative Number',
    ud: 'Toggle Diagnostics', uc: 'Toggle Conceal Level', uh: 'Toggle Inlay Hints', ub: 'Toggle Dark Background', uC: 'Colorscheme with Preview', ui: 'Inspect Pos', ur: 'Redraw / Clear hlsearch', un: 'Dismiss All Notifications', uT: 'Toggle Treesitter Highlight',
    wd: 'Delete Window', 'w-': 'Split Window Below', 'w|': 'Split Window Right', wm: 'Toggle Zoom Mode',
    '<Tab><Tab>': 'New Tab', '<Tab>d': 'Close Tab', '<Tab>]': 'Next Tab', '<Tab>[': 'Previous Tab', '<Tab>l': 'Last Tab', '<Tab>f': 'First Tab', '<Tab>o': 'Close Other Tabs',
  };
  const LEADER_GROUPS = { f: 'file/find', s: 'search', c: 'code', g: 'git', gh: 'hunks', b: 'buffer', x: 'diagnostics/quickfix', q: 'quit/session', u: 'ui', w: 'windows', '<Tab>': 'tabs' };

  // ---------- command parser ----------
  const OPS = new Set(['d', 'c', 'y', '>', '<', '=', 'g~', 'gu', 'gU', 'gc']);
  const MOTION1 = new Set(['h', 'j', 'k', 'l', 'w', 'W', 'b', 'B', 'e', 'E', '0', '^', '$', 'G', '%', '{', '}', 'n', 'N', '*', '#', '_', '+', '-', ';', ',', '|', '<Left>', '<Right>', '<Up>', '<Down>', '<BS>', '<CR>', '<Home>', '<End>', '<C-d>', '<C-u>']);
  const GMOTION = new Set(['gg', 'ge', 'gE', 'g_', 'gj', 'gk']);
  const ARGMOTION = new Set(['f', 'F', 't', 'T', "'", '`']);
  const ACTIONS = new Set(['x', 'X', 'D', 'C', 'Y', 'p', 'P', 'r', '~', 'J', 'gJ', 'u', '<C-r>', '.', 'i', 'a', 'I', 'A', 'gI', 'o', 'O', 'v', 'V', '<C-v>', 'gv',
    'q', '@', 'Q', 'm', ':', 's', 'S', '<C-a>', '<C-x>', '&', '<A-j>', '<A-k>', '<C-s>', 'ZZ', 'ZQ', 'zz', 'zt', 'zb', 'za', 'zc', 'zo', 'zR', 'zM',
    'H', 'L', '[b', ']b', 'K', 'gd', 'gr', 'gD', 'gy', ']d', '[d', ']e', '[e', ']w', '[w', ']h', '[h', ']t', '[t', ']q', '[q', ']f', '[f',
    '<C-h>', '<C-j>', '<C-k>', '<C-l>', '<C-o>', '<C-i>', '<Tab>', 'gx', '<C-/>', 'M', 'R', 'U']);
  const ARGACTION = new Set(['r', 'm', '@']);
  const VISUAL_ACTIONS = new Set(['o', 'O', 'v', 'V', '<C-v>', 'd', 'x', 'X', 'D', '<Del>', 'c', 's', 'S', 'C', 'R', 'y', 'Y', '>', '<', '~', 'u', 'U', 'g~', 'gu', 'gU', 'gc',
    'J', 'gJ', 'r', 'p', 'P', ':', 'I', 'A', '*', '#', '<A-j>', '<A-k>', '<C-s>', '=', '<C-a>', '<C-x>']);

  const NEED = { need: true };
  const BAD = { bad: true };
  const digits = (p, i) => { let s = ''; while (i < p.length && /^\d$/.test(p[i]) && !(p[i] === '0' && !s)) s += p[i++]; return [s ? +s : 0, i]; };

  function parseMotion(p, i) {
    const k = p[i];
    if (k === undefined) return NEED;
    if (MOTION1.has(k)) return { key: k, end: i + 1 };
    if (ARGMOTION.has(k)) {
      if (i + 1 >= p.length) return NEED;
      if (p[i + 1].length > 1) return BAD;
      return { key: k, arg: p[i + 1], end: i + 2 };
    }
    if (k === 'g') {
      if (i + 1 >= p.length) return NEED;
      return GMOTION.has('g' + p[i + 1]) ? { key: 'g' + p[i + 1], end: i + 2 } : BAD;
    }
    if (k === '/' || k === '?') return { key: k, end: i + 1 };
    return BAD;
  }

  // Returns NEED, BAD or {reg, count, bodyStart, len, motion | op (+ ocount, motion | obj | line) | obj | action (+ arg) | leader}.
  function parseCmd(p, visual, ed) {
    let i = 0;
    let reg = null;
    if (p[0] === '"') {
      if (p.length < 2) return NEED;
      reg = p[1];
      if (!/^[a-zA-Z0-9"\-_+*.:/]$/.test(reg)) return BAD;
      i = 2;
    }
    let count;
    [count, i] = digits(p, i);
    const bodyStart = i;
    if (i >= p.length) return NEED;
    const base = { reg, count, bodyStart };
    const k = p[i];
    if (k === ' ' && !visual) {
      const rest = keyStr(p.slice(i + 1));
      if (LEADER[rest]) return { ...base, leader: rest, len: p.length };
      if (!rest || Object.keys(LEADER).some((x) => x.startsWith(rest))) return NEED;
      return BAD;
    }
    // flash: f / t right after an f / t jump goes to the next match, F / T to the previous one
    if (ed && ed.findStreak && !count && !reg && ed.lastFind && 'fFtT'.includes(k) && k.toLowerCase() === ed.lastFind.key.toLowerCase()) {
      return { ...base, motion: { key: k === k.toLowerCase() ? ';;' : ',,', end: i + 1 }, len: i + 1 };
    }
    let key = k;
    let j = i + 1;
    if ('gzZ[]'.includes(k)) {
      if (j >= p.length) return NEED;
      key = k + p[j];
      j++;
    }
    if (!visual && OPS.has(key)) {
      let ocount;
      [ocount, j] = digits(p, j);
      if (j >= p.length) return NEED;
      const last = key[key.length - 1];
      if (p[j] === last) return { ...base, op: key, ocount, line: true, len: j + 1 };
      if (key.length === 2 && p[j] === 'g') {
        if (j + 1 >= p.length) return NEED;
        if (p[j + 1] === key[1]) return { ...base, op: key, ocount, line: true, len: j + 2 };
      }
      if (key === 'gc' && (p[j] === 'o' || p[j] === 'O')) return { ...base, action: 'gc' + p[j], len: j + 1 };
      if (p[j] === 'i' || p[j] === 'a') {
        if (j + 1 >= p.length) return NEED;
        return { ...base, op: key, ocount, obj: p[j] + p[j + 1], len: j + 2 };
      }
      if (p[j] === 's' || p[j] === 'S') return BAD;
      const m = parseMotion(p, j);
      if (m.need) return NEED;
      if (m.bad) return BAD;
      return { ...base, op: key, ocount, motion: m, len: m.end };
    }
    if (visual && (k === 'i' || k === 'a')) {
      if (j >= p.length) return NEED;
      return { ...base, obj: k + p[j], len: j + 1 };
    }
    if (!(visual && VISUAL_ACTIONS.has(key))) {
      const m = parseMotion(p, i);
      if (m.need) return NEED;
      if (!m.bad) return { ...base, motion: m, len: m.end };
    }
    const acts = visual ? VISUAL_ACTIONS : ACTIONS;
    if (!acts.has(key) && !(visual && acts.has(k))) return BAD;
    if (visual && !acts.has(key)) { key = k; j = i + 1; }
    const needsArg = ARGACTION.has(key) || (key === 'q' && !(ed && ed.rec));
    if (needsArg) {
      if (j >= p.length) return NEED;
      return { ...base, action: key, arg: p[j], len: j + 1 };
    }
    return { ...base, action: key, len: j };
  }

  // ---------- editor ----------
  class Editor {
    constructor(o = {}) {
      this.file = o.file || 'scratch.txt';
      this.ft = FT[(this.file.split('.').pop() || '').toLowerCase()] || 'text';
      this.sw = SW[this.ft] || 2;
      this.cs = COMMENT[this.ft] || '# %s';
      this.nid = 1;
      const text = (o.text != null ? String(o.text) : '').replace(/\n$/, '');
      this.setLines(text.split('\n'));
      this.saved = text;
      this.cur = { l: 0, c: 0 };
      if (o.cursor) this.cur = { l: o.cursor[0], c: o.cursor[1] };
      this.mode = 'normal';
      this.clamp();
      this.want = this.cur.c;
      this.pend = [];
      this.regs = {};
      this.undos = [];
      this.redos = [];
      this.marks = {};
      this.lastFind = null;
      this.lastSearch = null;
      this.lastChange = null;
      this.lastEx = null;
      this.lastSub = null;
      this.rec = null;
      this.recBuf = [];
      this.lastRec = null;
      this.lastMacro = null;
      this.ins = null;
      this.vis = null;
      this.lastVis = null;
      this.cmd = null;
      this.flash = null;
      this.msg = '';
      this.msgErr = false;
      this.msgLines = null;
      this.notes = [];
      this.hls = true;
      this.modified = false;
      this.depth = 0;
      this.group = 0;
      this.changed = false;
      this.startCur = null;
      this.findStreak = false;
      this.yanked = null;
      this.opts = { number: true, relativenumber: true };
    }

    // ---------- buffer primitives ----------
    setLines(arr) { this.lines = arr.length ? arr : ['']; this.ids = this.lines.map(() => this.nid++); }
    text() { return this.lines.join('\n'); }
    get last() { return this.lines.length - 1; }

    snap() {
      if (this.changed) return;
      this.changed = true;
      this.undos.push({ lines: this.lines.slice(), ids: this.ids.slice(), cur: { ...(this.startCur || this.cur) } });
      this.redos = [];
    }
    endCommand() {
      if (this.group) return;
      this.changed = false;
      this.startCur = null;
    }

    // Replace `del` lines at `start` with `add`; ids of kept positions survive (marks follow them).
    replaceLines(start, del, add) {
      this.snap();
      const keep = Math.min(del, add.length);
      const ids = this.ids.slice(start, start + keep).concat(add.slice(keep).map(() => this.nid++));
      this.lines.splice(start, del, ...add);
      this.ids.splice(start, del, ...ids);
      if (!this.lines.length) { this.lines = ['']; this.ids = [this.nid++]; }
      this.modified = true;
      this.marks['.'] = { id: this.ids[Math.min(start, this.last)], c: 0 };
    }
    // Replace text from s to e (exclusive, positions {l, c}); returns the end of the inserted text.
    replaceRange(s, e, str) {
      const head = this.lines[s.l].slice(0, s.c);
      const tail = this.lines[e.l].slice(e.c);
      this.replaceLines(s.l, e.l - s.l + 1, (head + str + tail).split('\n'));
      const parts = str.split('\n');
      return parts.length === 1 ? { l: s.l, c: s.c + str.length } : { l: s.l + parts.length - 1, c: parts[parts.length - 1].length };
    }
    getRange(s, e) {
      if (s.l === e.l) return this.lines[s.l].slice(s.c, e.c);
      return [this.lines[s.l].slice(s.c), ...this.lines.slice(s.l + 1, e.l), this.lines[e.l].slice(0, e.c)].join('\n');
    }
    flat() {
      const T = this.lines.join('\n');
      const st = [];
      let o = 0;
      this.lines.forEach((x) => { st.push(o); o += x.length + 1; });
      const pos = (off) => { let l = st.length - 1; while (l > 0 && st[l] > off) l--; return { l, c: off - st[l] }; };
      return { T, off: (p) => st[p.l] + p.c, pos };
    }
    clamp() {
      const c = this.cur;
      c.l = Math.max(0, Math.min(c.l, this.last));
      const len = this.lines[c.l].length;
      const max = this.mode === 'insert' || (this.mode === 'visual' && this.want === Infinity) ? len : Math.max(0, len - 1);
      c.c = Math.max(0, Math.min(c.c, max));
    }
    colFor(l) { const len = this.lines[l].length; return Math.max(0, Math.min(this.want, len - 1)); }

    // ---------- messages ----------
    say(text, lines) { this.msg = text; this.msgErr = false; this.msgLines = lines || null; }
    err(text) { this.msg = text; this.msgErr = true; this.msgLines = null; return false; }
    notify(title, text, level) { this.notes.push({ title, text, level: level || 'info', t: Date.now() }); if (this.notes.length > 4) this.notes.shift(); }
    notSimulated(what, where) { this.notify(what, `${where || 'Opens in your Neovim'} — not simulated in this trainer.`); return true; }

    // ---------- registers ----------
    setReg(name, text, linewise, kind, extra) {
      if (name === '_') return;
      const val = { text, linewise, ...extra };
      if (name && /^[A-Z]$/.test(name)) {
        const low = name.toLowerCase();
        const old = this.regs[low];
        const lw = (old && old.linewise) || linewise;
        this.regs[low] = old ? { text: old.text + (lw ? '\n' : '') + text, linewise: lw } : val;
        this.regs['"'] = this.regs[low];
        return;
      }
      if (name && !'"+*'.includes(name)) { this.regs[name] = val; this.regs['"'] = val; return; }
      this.regs['"'] = val;
      if (kind === 'y') this.regs['0'] = val;
      else if (linewise || text.includes('\n')) {
        for (let i = 9; i > 1; i--) if (this.regs[i - 1]) this.regs[i] = this.regs[i - 1];
        this.regs['1'] = val;
      } else this.regs['-'] = val;
    }
    getReg(name) {
      if (!name || '"+*'.includes(name)) return this.regs['"'];
      if (name === '_') return null;
      if (name === ':') return this.lastEx != null ? { text: this.lastEx, linewise: false } : null;
      if (name === '/') return this.lastSearch ? { text: this.lastSearch.pat, linewise: false } : null;
      return this.regs[name.toLowerCase()];
    }

    // ---------- marks ----------
    setMark(ch, p) { this.marks[ch] = { id: this.ids[p.l], c: p.c }; }
    markPos(ch) {
      const m = this.marks[ch];
      if (!m) return null;
      const l = this.ids.indexOf(m.id);
      return l < 0 ? null : { l, c: Math.min(m.c, Math.max(0, this.lines[l].length - 1)) };
    }

    // ---------- input ----------
    feed(keys) { return this.run(typeof keys === 'string' ? parseKeys(keys) : keys, true); }
    run(toks, top) {
      if (!top) this.depth++;
      let ok = true;
      for (const t of toks) { if (!this.key(t)) { ok = false; if (!top) break; } }
      if (!top) this.depth--;
      return ok;
    }
    key(t) {
      if (this.rec && this.depth === 0) this.recBuf.push(t);
      let ok;
      if (this.mode === 'insert') ok = this.insKey(t);
      else if (this.mode === 'cmdline') ok = this.cmdKey(t);
      else if (this.mode === 'flash') ok = this.flashKey(t);
      else ok = this.normKey(t);
      return ok !== false;
    }

    // ---------- normal / visual ----------
    normKey(t) {
      if (!this.pend.length) {
        this.startCur = { ...this.cur };
        if (this.depth === 0) { this.msg = ''; this.msgLines = null; }
      }
      if (t === '<Esc>' || t === '<C-c>') {
        if (this.oneShot) { this.pend = []; this.mode = 'insert'; this.ins = this.oneShot; this.oneShot = null; return true; }
        if (this.pend.length) { this.pend = []; return true; }
        if (this.vis) { this.exitVisual(); return true; }
        this.hls = false;
        return true;
      }
      if (this.rec && !this.pend.length && t === 'q' && !this.vis) {
        this.recBuf.pop();
        const reg = this.rec;
        this.setRecording(reg, keyStr(this.recBuf));
        this.rec = null;
        this.recBuf = [];
        this.lastRec = reg.toLowerCase();
        return true;
      }
      this.pend.push(t);
      const r = parseCmd(this.pend, !!this.vis, this);
      if (r.need) return true;
      const toks = this.pend;
      this.pend = [];
      if (r.bad) { this.findStreak = false; return false; }
      const streak = r.motion && !r.op && /^[fFtT;,]$|^(;;|,,)$/.test(r.motion.key);
      const ok = this.vis ? this.visExec(r, toks) : this.exec(r, toks);
      this.findStreak = !!(streak && ok);
      if (this.oneShot) {
        const I = this.oneShot;
        this.oneShot = null;
        if (this.mode === 'normal') { this.mode = 'insert'; this.ins = I; this.clamp(); return ok; }
      }
      if (this.mode === 'normal' || this.mode === 'visual') this.endCommand();
      return ok;
    }
    setRecording(reg, text) {
      if (/^[A-Z]$/.test(reg)) {
        const low = reg.toLowerCase();
        this.regs[low] = { text: ((this.regs[low] && this.regs[low].text) || '') + text, linewise: false };
      } else this.regs[reg === '"' ? '"' : reg] = { text, linewise: false };
    }

    dot(r, toks) { return { reg: r.reg, count: r.count, body: toks.slice(r.bodyStart) }; }

    exec(r, toks) {
      if (r.leader != null) return this.leaderKey(r.leader);
      if (r.motion && !r.op) {
        const k = r.motion.key;
        if (k === '/' || k === '?') { this.openCmd(k, { count: r.count }); return true; }
        const p = this.motion(r.motion, r.count, false);
        if (!p || p.fail) return false;
        if (p.jump) this.setMark("'", this.cur);
        this.moveTo(p);
        return true;
      }
      if (r.op) return this.opExec(r, toks);
      return this.action(r, toks);
    }

    moveTo(p) {
      this.cur = { l: p.l, c: p.c };
      if (p.want !== undefined) this.want = p.want;
      this.clamp();
      if (p.want === undefined) this.want = this.cur.c;
    }

    opExec(r, toks) {
      const op = r.op;
      const n = (r.count || 1) * (r.ocount || 1);
      const counted = !!(r.count || r.ocount);
      const dot = op === 'y' ? null : this.dot(r, toks);
      if (op === '=') { this.notify('= (reindent)', 'Not simulated. In LazyVim, format with <leader>cf (conform).'); return true; }
      let R;
      if (r.line) {
        const l2 = this.cur.l + n - 1;
        if (l2 > this.last && n > 1 && this.cur.l === this.last) return false;
        R = { linewise: true, l1: this.cur.l, l2: Math.min(this.last, l2) };
      } else if (r.obj) {
        R = this.textObj(r.obj, n);
        if (!R) return false;
      } else {
        let m = r.motion;
        if (m.key === '/' || m.key === '?') { this.openCmd(m.key, { count: r.count, op: { op, reg: r.reg, n, dot } }); return true; }
        if (op === 'c' && (m.key === 'w' || m.key === 'W') && !isWs(this.lines[this.cur.l][this.cur.c] || ' ')) m = { key: m.key === 'w' ? 'e' : 'E' };
        const p = this.motion(m, counted ? n : 0, true);
        if (!p || p.fail) return false;
        R = this.rangeOf(p);
      }
      const ok = this.applyOp(op, R, r.reg, n);
      if (ok && dot) {
        if (this.mode === 'insert') this.ins.dot = dot;
        else this.lastChange = dot;
      }
      return ok;
    }

    // Motion result -> operator range {linewise, l1, l2} or {s, e} (e exclusive).
    rangeOf(p) {
      let s = { ...this.cur };
      let e = { l: p.l, c: p.c };
      if (before(e, s)) [s, e] = [e, s];
      if (p.linewise) return { linewise: true, l1: s.l, l2: e.l };
      if (p.inclusive) e = { l: e.l, c: Math.min(e.c + 1, this.lines[e.l].length) };
      else if (e.c === 0 && e.l > s.l) {
        e = { l: e.l - 1, c: this.lines[e.l - 1].length };
        if (s.c <= nbIndex(this.lines[s.l])) return { linewise: true, l1: s.l, l2: e.l };
      }
      return { s, e };
    }

    applyOp(op, R, reg, n) {
      const L = this.lines;
      if (R.linewise) {
        const { l1, l2 } = R;
        const count = l2 - l1 + 1;
        const text = L.slice(l1, l2 + 1).join('\n');
        switch (op) {
          case 'y':
            this.setReg(reg, text, true, 'y');
            this.yanked = { l1, l2, t: Date.now() };
            this.cur = { l: l1, c: this.cur.c };
            this.clamp();
            if (count > 2) this.say(`${count} lines yanked`);
            return true;
          case 'd': {
            this.setReg(reg, text, true, 'd');
            this.replaceLines(l1, count, []);
            const t = Math.min(l1, this.last);
            this.cur = { l: t, c: firstNb(this.lines[t]) };
            if (count > 2) this.say(`${count} fewer lines`);
            return true;
          }
          case 'c': {
            this.setReg(reg, text, true, 'd');
            const ind = indentOf(L[l1]);
            this.replaceLines(l1, count, [ind]);
            this.cur = { l: l1, c: ind.length };
            this.startInsert('c');
            if (ind) this.ins.autoL = l1;
            return true;
          }
          case '>': case '<':
            this.shift(l1, l2, op, 1);
            this.cur = { l: l1, c: firstNb(this.lines[l1]) };
            if (count > 2) this.say(`${count} lines ${op}ed 1 time`);
            return true;
          case 'g~': case 'gu': case 'gU':
            this.replaceLines(l1, count, L.slice(l1, l2 + 1).map((x) => caseOp(op, x)));
            this.cur = { l: l1, c: this.cur.l === l1 ? this.cur.c : 0 };
            this.clamp();
            return true;
          case 'gc':
            this.toggleComment(l1, l2);
            this.cur.l = l1;
            this.clamp();
            return true;
          default: return false;
        }
      }
      const { s, e } = R;
      const text = this.getRange(s, e);
      switch (op) {
        case 'y':
          this.setReg(reg, text, false, 'y');
          this.yanked = { s, e, t: Date.now() };
          this.cur = { ...s };
          this.clamp();
          return true;
        case 'd':
          this.setReg(reg, text, false, 'd');
          this.replaceRange(s, e, '');
          this.cur = { ...s };
          this.clamp();
          this.want = this.cur.c;
          return true;
        case 'c':
          this.setReg(reg, text, false, 'd');
          this.replaceRange(s, e, '');
          this.cur = { ...s };
          this.startInsert('c');
          return true;
        case '>': case '<':
          this.shift(s.l, e.l, op, 1);
          this.cur = { l: s.l, c: firstNb(this.lines[s.l]) };
          return true;
        case 'g~': case 'gu': case 'gU':
          this.replaceRange(s, e, caseOp(op, text));
          this.cur = { ...s };
          this.clamp();
          return true;
        case 'gc':
          this.toggleComment(s.l, e.l);
          this.cur.l = s.l;
          this.clamp();
          return true;
        default: return false;
      }
    }

    shift(l1, l2, op, times) {
      const w = this.sw * times;
      const out = this.lines.slice(l1, l2 + 1).map((x) => {
        if (!x.length) return x;
        if (op === '>') return ' '.repeat(w) + x;
        const ind = indentOf(x).replace(/\t/g, '  ');
        return ind.slice(Math.min(w, ind.length)) + x.slice(indentOf(x).length);
      });
      this.replaceLines(l1, l2 - l1 + 1, out);
    }

    // Neovim's gc: comment at the smallest indent; blank lines get the bare marker; uncomment when every non-blank line is commented.
    toggleComment(l1, l2) {
      const [left, right] = this.cs.split('%s');
      const lt = left.trim();
      const rt = right.trim();
      const lines = this.lines.slice(l1, l2 + 1);
      const has = (x) => { const t = x.trim(); return t.startsWith(lt) && (!rt || t.endsWith(rt)); };
      const nonBlank = lines.filter((x) => !isBlank(x));
      let out;
      if (nonBlank.length && nonBlank.every(has)) {
        out = lines.map((x) => {
          if (isBlank(x)) return x;
          const ind = indentOf(x);
          let t = x.slice(ind.length).slice(lt.length);
          if (t.startsWith(' ')) t = t.slice(1);
          if (rt) { t = t.replace(/\s+$/, '').slice(0, -rt.length); if (t.endsWith(' ')) t = t.slice(0, -1); }
          return ind + t;
        });
      } else {
        const ind = nonBlank.length ? nonBlank.map(indentOf).reduce((a, b) => (b.length < a.length ? b : a)) : '';
        out = lines.map((x) => (isBlank(x) ? ind + lt + rt : ind + left + x.slice(ind.length) + right));
      }
      this.replaceLines(l1, lines.length, out);
    }

    // ---------- motions ----------
    // Returns {l, c, linewise?, inclusive?, want?, jump?} or {fail: true}.
    motion(m, cnt, op) {
      const FAIL = { fail: true };
      const n = cnt || 1;
      const { l, c } = this.cur;
      const L = this.lines;
      const line = L[l];
      const last = this.last;
      switch (m.key) {
        case 'h': case '<Left>': case '<BS>':
          return c === 0 ? FAIL : { l, c: Math.max(0, c - n) };
        case 'l': case '<Right>': {
          const max = op ? line.length : Math.max(0, line.length - 1);
          return c >= max ? FAIL : { l, c: Math.min(max, c + n) };
        }
        case 'j': case '<Down>': case 'gj': case '<C-d>': {
          const k = m.key === '<C-d>' ? 10 * n : n;
          if (l >= last) return FAIL;
          const t = Math.min(last, l + k);
          return { l: t, c: this.colFor(t), linewise: true, want: this.want };
        }
        case 'k': case '<Up>': case 'gk': case '<C-u>': {
          const k = m.key === '<C-u>' ? 10 * n : n;
          if (l <= 0) return FAIL;
          const t = Math.max(0, l - k);
          return { l: t, c: this.colFor(t), linewise: true, want: this.want };
        }
        case '0': case '<Home>': return { l, c: 0 };
        case '^': return { l, c: firstNb(line) };
        case '|': return { l, c: Math.min(n - 1, Math.max(0, line.length - 1)) };
        case '$': case '<End>': {
          const t = Math.min(last, l + n - 1);
          return { l: t, c: Math.max(0, L[t].length - 1), inclusive: true, want: Infinity };
        }
        case 'g_': {
          const t = Math.min(last, l + n - 1);
          return { l: t, c: Math.max(0, L[t].replace(/\s+$/, '').length - 1), inclusive: true };
        }
        case 'G': { const t = cnt ? Math.min(last, cnt - 1) : last; return { l: t, c: firstNb(L[t]), linewise: true, jump: true }; }
        case 'gg': { const t = cnt ? Math.min(last, cnt - 1) : 0; return { l: t, c: firstNb(L[t]), linewise: true, jump: true }; }
        case '_': { const t = Math.min(last, l + n - 1); return { l: t, c: firstNb(L[t]), linewise: true }; }
        case '+': case '<CR>': { if (l >= last) return FAIL; const t = Math.min(last, l + n); return { l: t, c: firstNb(L[t]), linewise: true }; }
        case '-': { if (l <= 0) return FAIL; const t = Math.max(0, l - n); return { l: t, c: firstNb(L[t]), linewise: true }; }
        case 'w': case 'W': return this.mWord(n, m.key === 'W', op);
        case 'b': case 'B': return this.mBack(n, m.key === 'B');
        case 'e': case 'E': return this.mEnd(n, m.key === 'E');
        case 'ge': case 'gE': return this.mGe(n, m.key === 'gE');
        case 'f': case 'F': case 't': case 'T':
          this.lastFind = { key: m.key, ch: m.arg };
          return this.mFind(m.key, m.arg, n, false);
        case ';': case ',': case ';;': case ',,': {
          if (!this.lastFind) return FAIL;
          const { key, ch } = this.lastFind;
          const fwd = m.key[0] === ';';
          const k = fwd ? (m.key.length === 2 ? key.toLowerCase() : key) : (m.key.length === 2 ? key.toUpperCase() : ({ f: 'F', F: 'f', t: 'T', T: 't' })[key]);
          return this.mFind(k, ch, n, true);
        }
        case '%': return this.mPercent();
        case '}': case '{': return this.mPara(m.key === '}', n, op);
        case 'n': case 'N': {
          if (!this.lastSearch) { this.err('E35: No previous regular expression'); return FAIL; }
          this.hls = true;
          const p = this.searchFrom(this.lastSearch.pat, m.key === 'n' ? 1 : -1, n, this.lastSearch.ic);
          return p ? { ...p, jump: true } : FAIL;
        }
        case '*': case '#': {
          const w = this.wordUnder();
          if (!w) { this.err('E348: No string under cursor'); return FAIL; }
          const pat = '\\<' + w.replace(/[\\/.*$^~[\]]/g, '\\$&') + '\\>';
          this.lastSearch = { pat, ic: true };
          this.hls = true;
          this.say((m.key === '*' ? '/' : '?') + pat);
          const p = this.searchFrom(pat, m.key === '*' ? 1 : -1, n, true);
          return p ? { ...p, jump: true } : FAIL;
        }
        case "'": case '`': {
          const p = this.markPos(m.arg === "'" || m.arg === '`' ? "'" : m.arg);
          if (!p) { this.err('E20: Mark not set'); return FAIL; }
          return m.key === "'" ? { l: p.l, c: firstNb(L[p.l]), linewise: true, jump: true } : { ...p, jump: true };
        }
        default: return FAIL;
      }
    }

    mWord(n, big, op) {
      const F = this.flat();
      const { T } = F;
      const start = F.off(this.cur);
      const empty = (i) => T[i] === '\n' && (i === 0 || T[i - 1] === '\n');
      let o = start;
      let prev = o;
      for (let k = 0; k < n && o < T.length; k++) {
        prev = o;
        let i = o;
        if (empty(i)) i++;
        else { const k0 = cls(T[i], big); if (k0 > 0) while (i < T.length && cls(T[i], big) === k0) i++; }
        while (i < T.length) {
          if (T[i] === '\n') { i++; if (T[i] === '\n') break; continue; }
          if (isWs(T[i])) { i++; continue; }
          break;
        }
        o = i;
      }
      if (o === start) return { fail: true };
      if (op) {
        let p = F.pos(Math.min(o, T.length));
        if (o >= T.length) p = { l: this.last, c: this.lines[this.last].length };
        const pp = F.pos(prev);
        if (p.l > pp.l && this.lines[pp.l].length) p = { l: pp.l, c: this.lines[pp.l].length };
        return p;
      }
      if (o >= T.length) {
        const p = { l: this.last, c: Math.max(0, this.lines[this.last].length - 1) };
        return p.l === this.cur.l && p.c === this.cur.c ? { fail: true } : p;
      }
      return F.pos(o);
    }
    mEnd(n, big) {
      const F = this.flat();
      const { T } = F;
      let i = F.off(this.cur);
      const start = i;
      for (let k = 0; k < n; k++) {
        let j = i + 1;
        while (j < T.length && (T[j] === '\n' || isWs(T[j]))) j++;
        if (j >= T.length) break;
        const k0 = cls(T[j], big);
        while (j + 1 < T.length && cls(T[j + 1], big) === k0) j++;
        i = j;
      }
      return i === start ? { fail: true } : { ...F.pos(i), inclusive: true };
    }
    mBack(n, big) {
      const F = this.flat();
      const { T } = F;
      let i = F.off(this.cur);
      const start = i;
      for (let k = 0; k < n && i > 0; k++) {
        let j = i - 1;
        while (j > 0 && (T[j] === '\n' || isWs(T[j])) && !(T[j] === '\n' && T[j - 1] === '\n')) j--;
        if (T[j] === '\n' && (j === 0 || T[j - 1] === '\n')) { i = j; continue; }
        if (isWs(T[j]) || T[j] === '\n') { i = j; continue; }
        const k0 = cls(T[j], big);
        while (j > 0 && cls(T[j - 1], big) === k0) j--;
        i = j;
      }
      return i === start ? { fail: true } : F.pos(i);
    }
    mGe(n, big) {
      const F = this.flat();
      const { T } = F;
      let i = F.off(this.cur);
      const start = i;
      for (let k = 0; k < n; k++) {
        let j = i;
        const k0 = cls(T[j], big);
        if (k0 > 0) while (j >= 0 && cls(T[j], big) === k0) j--;
        else j--;
        while (j >= 0 && (isWs(T[j]) || T[j] === '\n')) {
          if (T[j] === '\n' && (j === 0 || T[j - 1] === '\n')) break;
          j--;
        }
        if (j < 0) { j = 0; i = j; break; }
        i = j;
      }
      return i === start ? { fail: true } : { ...F.pos(i), inclusive: true };
    }
    // flash char mode: multi-line.
    mFind(key, ch, n, repeat) {
      const F = this.flat();
      const { T } = F;
      let i = F.off(this.cur);
      const fwd = key === 'f' || key === 't';
      const till = key === 't' || key === 'T';
      for (let k = 0; k < n; k++) {
        const skip = till && (repeat || k > 0) ? 2 : 1;
        const j = fwd ? T.indexOf(ch, i + skip) : T.lastIndexOf(ch, i - skip);
        if (j < 0 || (!fwd && i - skip < 0)) return { fail: true };
        i = till ? (fwd ? j - 1 : j + 1) : j;
      }
      const p = F.pos(i);
      return fwd ? { ...p, inclusive: true } : p;
    }
    mPercent() {
      const { l, c } = this.cur;
      const line = this.lines[l];
      let k = c;
      while (k < line.length && !'()[]{}'.includes(line[k])) k++;
      if (k >= line.length) return { fail: true };
      const F = this.flat();
      const o = F.off({ l, c: k });
      const j = matchBracket(F.T, o);
      return j < 0 ? { fail: true } : { ...F.pos(j), inclusive: true, jump: true };
    }
    mPara(fwd, n, op) {
      const L = this.lines;
      let t = this.cur.l;
      for (let k = 0; k < n; k++) {
        if (fwd) {
          let i = t;
          while (i <= this.last && L[i].length === 0) i++;
          while (i <= this.last && L[i].length !== 0) i++;
          if (i > this.last) {
            if (t === this.last && this.cur.c >= Math.max(0, L[t].length - 1) && k === 0) return { fail: true };
            return op ? { l: this.last, c: L[this.last].length, jump: true } : { l: this.last, c: Math.max(0, L[this.last].length - 1), jump: true };
          }
          t = i;
        } else {
          let i = t;
          while (i >= 0 && L[i].length === 0) i--;
          while (i >= 0 && L[i].length !== 0) i--;
          if (i < 0) return t === 0 && this.cur.c === 0 && k === 0 ? { fail: true } : { l: 0, c: 0, jump: true };
          t = i;
        }
      }
      return { l: t, c: 0, jump: true };
    }
    wordUnder() {
      const line = this.lines[this.cur.l];
      let c = this.cur.c;
      while (c < line.length && !isKw(line[c])) c++;
      if (c >= line.length) return null;
      let a = c;
      let b = c;
      while (a > 0 && isKw(line[a - 1])) a--;
      while (b + 1 < line.length && isKw(line[b + 1])) b++;
      return line.slice(a, b + 1);
    }

    // ---------- search ----------
    re(pat, forceIc) {
      const { src, ic } = vimToJs(pat);
      const i = forceIc != null ? forceIc : ic != null ? ic : !/[A-Z]/.test(pat.replace(/\\./g, ''));
      try { return new RegExp(src, 'g' + (i ? 'i' : '')); } catch (e) { this.err(`E383: Invalid search string: ${pat}`); return null; }
    }
    matches(pat, ic) {
      const re = this.re(pat, ic);
      if (!re) return null;
      const out = [];
      this.lines.forEach((line, l) => {
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(line))) {
          out.push({ l, c: m.index, len: m[0].length });
          if (!m[0].length) { if (re.lastIndex >= line.length) break; re.lastIndex++; }
        }
      });
      return out;
    }
    searchFrom(pat, dir, n, ic) {
      const ms = this.matches(pat, ic);
      if (!ms) return null;
      if (!ms.length) { this.err(`E486: Pattern not found: ${pat}`); return null; }
      let p = this.cur;
      let wrapped = false;
      for (let k = 0; k < (n || 1); k++) {
        let hit = dir > 0 ? ms.find((m) => before(p, m)) : [...ms].reverse().find((m) => before(m, p));
        if (!hit) { hit = dir > 0 ? ms[0] : ms[ms.length - 1]; wrapped = true; }
        p = hit;
      }
      if (wrapped && this.depth === 0) this.say(dir > 0 ? 'search hit BOTTOM, continuing at TOP' : 'search hit TOP, continuing at BOTTOM');
      return { l: p.l, c: p.c };
    }

    // ---------- text objects ----------
    // Returns {s, e} (e exclusive) or {linewise, l1, l2}, or null.
    textObj(obj, n) {
      const inner = obj[0] === 'i';
      const ch = obj[1];
      switch (ch) {
        case 'w': case 'W': return this.objWord(inner, ch === 'W');
        case '"': case "'": case '`': return this.objQuote(inner, [ch]);
        case 'q': return this.objQuote(inner, QUOTES.split(''));
        case '(': case ')': return this.objBracket(inner, ['(']);
        case '[': case ']': return this.objBracket(inner, ['[']);
        case '{': case '}': case 'B': return this.objBracket(inner, ['{']);
        case '<': case '>': return this.objBracket(inner, ['<']);
        case 'b': return this.objBracket(inner, ['(', '[', '{']);
        case 'p': return this.objPara(inner);
        case 't': return this.objTag(inner);
        case 'a': return this.objArg(inner);
        case 'u': case 'U': return this.objCall(inner, ch === 'U');
        case 'f': return this.objBlock(inner, 'function');
        case 'c': return this.objBlock(inner, 'class');
        case 'g': {
          if (inner) {
            let a = 0;
            let b = this.last;
            while (a < b && isBlank(this.lines[a])) a++;
            while (b > a && isBlank(this.lines[b])) b--;
            return { linewise: true, l1: a, l2: b };
          }
          return { linewise: true, l1: 0, l2: this.last };
        }
        case 'd': {
          const line = this.lines[this.cur.l];
          const re = /\d+/g;
          let m;
          while ((m = re.exec(line))) {
            if (m.index + m[0].length > this.cur.c) return { s: { l: this.cur.l, c: m.index }, e: { l: this.cur.l, c: m.index + m[0].length } };
          }
          return null;
        }
        default: return null;
      }
    }
    objWord(inner, big) {
      const { l, c } = this.cur;
      const line = this.lines[l];
      if (!line.length) return null;
      const k = cls(line[c], big);
      let a = c;
      let b = c;
      while (a > 0 && cls(line[a - 1], big) === k) a--;
      while (b + 1 < line.length && cls(line[b + 1], big) === k) b++;
      let e = b + 1;
      if (!inner) {
        if (k !== 0) {
          if (e < line.length && isWs(line[e])) while (e < line.length && isWs(line[e])) e++;
          else while (a > 0 && isWs(line[a - 1])) a--;
        } else if (e < line.length) {
          const k2 = cls(line[e], big);
          while (e < line.length && cls(line[e], big) === k2) e++;
        }
      }
      return { s: { l, c: a }, e: { l, c: e } };
    }
    // mini.ai: the pair covering the cursor, else the next one on the line; "around" = with the quotes, no whitespace.
    objQuote(inner, chars) {
      const { l, c } = this.cur;
      const line = this.lines[l];
      let best = null;
      chars.forEach((q) => {
        const idx = [];
        for (let i = 0; i < line.length; i++) if (line[i] === q && line[i - 1] !== '\\') idx.push(i);
        for (let k = 0; k + 1 < idx.length; k += 2) {
          const a = idx[k];
          const b = idx[k + 1];
          const cover = a <= c && c <= b;
          if (!cover && a < c) continue;
          const score = cover ? b - a : 1e6 + a;
          if (!best || score < best.score) best = { a, b, score };
        }
      });
      if (!best) return null;
      return inner ? { s: { l, c: best.a + 1 }, e: { l, c: best.b } } : { s: { l, c: best.a }, e: { l, c: best.b + 1 } };
    }
    findBracket(opens) {
      const F = this.flat();
      const { T } = F;
      const o = F.off(this.cur);
      let best = null;
      opens.forEach((open) => {
        const close = OPEN[open];
        let a = -1;
        if (T[o] === open) a = o;
        else {
          let d = 0;
          for (let i = o - 1; i >= 0; i--) {
            if (T[i] === close) d++;
            else if (T[i] === open) { if (d === 0) { a = i; break; } d--; }
          }
        }
        let b = a >= 0 ? matchBracket(T, a) : -1;
        if (a >= 0 && b >= o) {
          if (!best || best.next || b - a < best.b - best.a) best = { a, b };
          return;
        }
        a = T.indexOf(open, o + 1);
        b = a >= 0 ? matchBracket(T, a) : -1;
        if (a >= 0 && b >= 0 && (!best || (best.next && a < best.a))) best = { a, b, next: true };
      });
      return best ? { ...best, F } : null;
    }
    objBracket(inner, opens) {
      const B = this.findBracket(opens);
      if (!B) return null;
      const { a, b, F } = B;
      if (!inner) return { s: F.pos(a), e: F.pos(b + 1) };
      const P = F.pos(a);
      const Q = F.pos(b);
      if (F.T[a + 1] === '\n' && isBlank(this.lines[Q.l].slice(0, Q.c)) && Q.l - P.l >= 2) return { linewise: true, l1: P.l + 1, l2: Q.l - 1 };
      return { s: F.pos(a + 1), e: Q };
    }
    objPara(inner) {
      const L = this.lines;
      const blank = isBlank(L[this.cur.l]);
      let a = this.cur.l;
      let b = this.cur.l;
      while (a > 0 && isBlank(L[a - 1]) === blank) a--;
      while (b < this.last && isBlank(L[b + 1]) === blank) b++;
      if (!inner) {
        if (b < this.last) { b++; const bl = isBlank(L[b]); while (b < this.last && isBlank(L[b + 1]) === bl) b++; }
        else if (a > 0 && !blank) { while (a > 0 && isBlank(L[a - 1])) a--; }
      }
      return { linewise: true, l1: a, l2: b };
    }
    objTag(inner) {
      const F = this.flat();
      const { T } = F;
      const o = F.off(this.cur);
      const re = /<(\/?)([A-Za-z][\w.-]*)[^>]*?(\/?)>/g;
      const stack = [];
      const pairs = [];
      let m;
      while ((m = re.exec(T))) {
        if (m[3]) continue;
        if (!m[1]) stack.push({ name: m[2], a: m.index, ia: m.index + m[0].length });
        else {
          for (let k = stack.length - 1; k >= 0; k--) {
            if (stack[k].name === m[2]) { const t = stack.splice(k)[0]; pairs.push({ ...t, ib: m.index, b: m.index + m[0].length }); break; }
          }
        }
      }
      const cover = pairs.filter((p) => p.a <= o && o < p.b).sort((x, y) => (x.b - x.a) - (y.b - y.a))[0];
      const pick = cover || pairs.filter((p) => p.a > o).sort((x, y) => x.a - y.a)[0];
      if (!pick) return null;
      return inner ? { s: F.pos(pick.ia), e: F.pos(pick.ib) } : { s: F.pos(pick.a), e: F.pos(pick.b) };
    }
    // mini.ai argument: comma-separated part inside the nearest bracket; "around" adds one separating comma.
    objArg(inner) {
      const B = this.findBracket(['(', '[', '{']);
      if (!B) return null;
      const { a, b, F } = B;
      const { T } = F;
      const o = F.off(this.cur);
      const cuts = [a];
      let d = 0;
      let q = null;
      for (let i = a + 1; i < b; i++) {
        const ch = T[i];
        if (q) { if (ch === q && T[i - 1] !== '\\') q = null; continue; }
        if (QUOTES.includes(ch)) q = ch;
        else if (OPEN[ch] && ch !== '<') d++;
        else if (CLOSE[ch] && ch !== '>') d--;
        else if (ch === ',' && d === 0) cuts.push(i);
      }
      cuts.push(b);
      let k = 0;
      while (k < cuts.length - 2 && o > cuts[k + 1]) k++;
      let s = cuts[k] + 1;
      let e = cuts[k + 1];
      while (s < e && /\s/.test(T[s])) s++;
      while (e > s && /\s/.test(T[e - 1])) e--;
      if (s >= e && cuts.length === 2) return null;
      if (inner) return { s: F.pos(s), e: F.pos(e) };
      if (k + 1 < cuts.length - 1) { let x = cuts[k + 1] + 1; while (x < b && /[ \t]/.test(T[x])) x++; return { s: F.pos(s), e: F.pos(x) }; }
      if (k > 0) { let x = cuts[k]; while (x > a + 1 && /[ \t]/.test(T[x - 1])) x--; return { s: F.pos(x), e: F.pos(e) }; }
      return { s: F.pos(s), e: F.pos(e) };
    }
    objCall(inner, noDots) {
      const F = this.flat();
      const { T } = F;
      const o = F.off(this.cur);
      const nameRe = noDots ? /[\w]/ : /[\w.]/;
      const ok = (a) => a > 0 && /\w/.test(T[a - 1]);
      let best = null;
      for (let a = T.lastIndexOf('(', o); a >= 0; a = T.lastIndexOf('(', a - 1)) {
        const b = matchBracket(T, a);
        if (b >= o && ok(a)) { best = { a, b }; break; }
        if (a === 0) break;
      }
      if (!best) {
        for (let a = T.indexOf('(', o); a >= 0; a = T.indexOf('(', a + 1)) {
          if (ok(a)) { const b = matchBracket(T, a); if (b >= 0) { best = { a, b }; break; } }
        }
      }
      if (!best) return null;
      let s = best.a;
      while (s > 0 && nameRe.test(T[s - 1])) s--;
      return inner ? { s: F.pos(best.a + 1), e: F.pos(best.b) } : { s: F.pos(s), e: F.pos(best.b + 1) };
    }
    // Treesitter @function / @class approximation: python def / class blocks by indent; lua function … end; JS-like { } blocks.
    objBlock(inner, what) {
      const L = this.lines;
      const l0 = this.cur.l;
      const charRange = (l1, c1, l2) => ({ s: { l: l1, c: c1 }, e: { l: l2, c: L[l2].replace(/\s+$/, '').length } });
      if (this.ft === 'python') {
        const head = what === 'class' ? /^\s*class\s/ : /^\s*(async\s+)?def\s/;
        for (let l = l0; l >= 0; l--) {
          if (!head.test(L[l])) continue;
          const ind = indentOf(L[l]).length;
          let end = l;
          for (let k = l + 1; k <= this.last; k++) {
            if (isBlank(L[k])) continue;
            if (indentOf(L[k]).length <= ind) break;
            end = k;
          }
          if (end < l0 && l !== l0) continue;
          if (!inner) return charRange(l, ind, end);
          if (end === l) return null;
          let b = l + 1;
          while (b < end && isBlank(L[b])) b++;
          return charRange(b, nbIndex(L[b]), end);
        }
        return null;
      }
      if (this.ft === 'lua' && what === 'function') {
        for (let l = l0; l >= 0; l--) {
          if (!/\bfunction\b/.test(L[l])) continue;
          const ind = indentOf(L[l]).length;
          let end = -1;
          for (let k = l + 1; k <= this.last; k++) if (indentOf(L[k]).length === ind && /^\s*end\b/.test(L[k])) { end = k; break; }
          if (end < 0 || end < l0) continue;
          if (!inner) return charRange(l, ind, end);
          if (end - l < 2) return null;
          return charRange(l + 1, nbIndex(L[l + 1]), end - 1);
        }
        return null;
      }
      const F = this.flat();
      const { T } = F;
      const o = F.off(this.cur);
      const isHead = (h) => (what === 'class' ? /\bclass\b/.test(h) : (/\bfunction\b|=>\s*$|\)\s*(:\s*[\w<>[\]|, ]+)?\s*$/.test(h) && !/^\s*(\}\s*)?(if|for|while|switch|catch|else)\b/.test(h)));
      let a = o + 1;
      for (;;) {
        let d = 0;
        let found = -1;
        for (let i = a - 1; i >= 0; i--) {
          if (T[i] === '}') d++;
          else if (T[i] === '{') { if (d === 0) { found = i; break; } d--; }
        }
        if (found < 0) break;
        const P = F.pos(found);
        const b = matchBracket(T, found);
        const header = L[P.l].slice(0, P.c);
        if (b >= o && isHead(header)) {
          const Q = F.pos(b);
          if (!inner) return { s: { l: P.l, c: nbIndex(L[P.l]) }, e: { l: Q.l, c: Q.c + 1 } };
          let s = found + 1;
          let e = b;
          while (s < e && /\s/.test(T[s])) s++;
          while (e > s && /\s/.test(T[e - 1])) e--;
          return s < e ? { s: F.pos(s), e: F.pos(e) } : null;
        }
        a = found;
      }
      return null;
    }

    // ---------- actions ----------
    action(r, toks) {
      const n = r.count || 1;
      const L = this.lines;
      const { l, c } = this.cur;
      const dot = this.dot(r, toks);
      const change = (ok) => { if (ok !== false) { if (this.mode === 'insert') this.ins.dot = dot; else this.lastChange = dot; } return ok; };
      switch (r.action) {
        case 'x': return change(this.opMotion('d', { key: 'l' }, n, r.reg));
        case 'X': return change(this.opMotion('d', { key: 'h' }, n, r.reg));
        case 'D': return change(this.opMotion('d', { key: '$' }, n, r.reg));
        case 'C': return change(this.opMotion('c', { key: '$' }, n, r.reg));
        case 'Y': return this.opMotion('y', { key: '$' }, n, r.reg);
        case 'p': case 'P': return change(this.put(r.reg, n, r.action === 'P'));
        case 'r': {
          if (r.arg === '<Esc>') return true;
          const line = L[l];
          if (c + n > line.length) return false;
          if (r.arg === '<CR>') {
            this.replaceRange({ l, c }, { l, c: c + n }, '\n');
            this.cur = { l: l + 1, c: 0 };
            return change(true);
          }
          if (r.arg.length !== 1) return false;
          this.replaceRange({ l, c }, { l, c: c + n }, r.arg.repeat(n));
          this.cur = { l, c: c + n - 1 };
          return change(true);
        }
        case '~': {
          const line = L[l];
          if (!line.length) return false;
          const e = Math.min(line.length, c + n);
          this.replaceRange({ l, c }, { l, c: e }, caseOp('g~', line.slice(c, e)));
          this.cur = { l, c: e };
          this.clamp();
          return change(true);
        }
        case 'J': case 'gJ': return change(this.join(l, Math.max(2, n), r.action === 'J'));
        case 'u': return this.undo(n);
        case '<C-r>': return this.redo(n);
        case '.': {
          if (!this.lastChange) return false;
          const { reg, count, body } = this.lastChange;
          const t = [...(reg ? ['"', reg] : []), ...(r.count || count ? String(r.count || count).split('') : []), ...body];
          return this.run(t, false);
        }
        case 'i': this.startInsert('i', n, dot); return true;
        case 'a': if (L[l].length) this.cur.c = c + 1; this.startInsert('a', n, dot); return true;
        case 'I': this.cur.c = nbIndex(L[l]); this.startInsert('I', n, dot); return true;
        case 'gI': this.cur.c = 0; this.startInsert('I', n, dot); return true;
        case 'A': this.cur.c = L[l].length; this.startInsert('A', n, dot); return true;
        case 'o': case 'O':
          this.startInsert(r.action, n, dot);
          this.openLine(r.action === 'o');
          return true;
        case 'v': case 'V': case '<C-v>':
          this.vis = { anchor: { ...this.cur }, kind: r.action };
          this.mode = 'visual';
          return true;
        case 'gv': {
          if (!this.lastVis) return false;
          const a = this.markPos('<');
          const b = this.markPos('>');
          if (!a || !b) return false;
          this.mode = 'visual';
          this.vis = { anchor: a, kind: this.lastVis };
          this.cur = b;
          return true;
        }
        case 'q':
          if (!/^[a-zA-Z0-9"]$/.test(r.arg)) return false;
          this.rec = r.arg;
          this.recBuf = [];
          return true;
        case '@': {
          let reg = r.arg;
          if (reg === '@') reg = this.lastMacro;
          if (!reg) return false;
          if (reg === ':') { if (!this.lastEx) return false; for (let k = 0; k < n; k++) if (!this.runEx(this.lastEx, true)) return false; return true; }
          const val = this.getReg(reg);
          if (!val) return false;
          this.lastMacro = reg;
          const toks2 = parseKeys((val.text + (val.linewise ? '\n' : '')).replace(/\n/g, '<CR>'));
          for (let k = 0; k < n; k++) if (!this.run(toks2, false)) return false;
          return true;
        }
        case 'Q': {
          if (!this.lastRec) return false;
          const val = this.getReg(this.lastRec);
          if (!val) return false;
          for (let k = 0; k < n; k++) if (!this.run(parseKeys(val.text), false)) return false;
          return true;
        }
        case 'm':
          if (!/^[a-zA-Z]$/.test(r.arg)) return false;
          this.setMark(r.arg, this.cur);
          return true;
        case ':': this.openCmd(':', { text: r.count ? (r.count === 1 ? '.' : `.,.+${r.count - 1}`) : '' }); return true;
        case '&': return change(this.runEx('s', true));
        case '<C-a>': case '<C-x>': return change(this.increment(r.action === '<C-a>' ? n : -n));
        case 's': this.startFlash(); return true;
        case 'S': return this.notSimulated('Flash Treesitter', 'Labels every treesitter node around the cursor; pick one to select it');
        case 'gco': case 'gcO': {
          this.startInsert(r.action === 'gco' ? 'o' : 'O', 1, dot);
          this.openLine(r.action === 'gco');
          const [left] = this.cs.split('%s');
          const line = this.lines[this.cur.l];
          this.replaceLines(this.cur.l, 1, [line + left]);
          this.cur.c = (line + left).length;
          this.ins.autoL = null;
          return true;
        }
        case '<A-j>': case '<A-k>': return this.moveLines(l, Math.min(this.last, l + n - 1), r.action === '<A-j>' ? 1 : -1);
        case '<C-s>': this.write(); return true;
        case 'ZZ': this.write(); return this.notSimulated('ZZ', 'Saved; Neovim would quit now');
        case 'ZQ': return this.notSimulated('ZQ', 'Neovim would quit without saving');
        case 'zz': case 'zt': case 'zb': return true;
        case 'za': case 'zc': case 'zo': case 'zR': case 'zM': return this.notSimulated('Folds', 'Folding is not simulated here (LazyVim folds with treesitter)');
        case 'R':
          this.startInsert('R', n, dot);
          this.ins.replace = {};
          return true;
        case 'U': case 'M': return this.err(`${r.action}: not simulated in this trainer`);
        default: {
          const d = ACTDOCS[r.action];
          return d ? this.notSimulated(r.action, d) : false;
        }
      }
    }

    opMotion(op, m, n, reg) {
      const p = this.motion(m, n, true);
      if (!p || p.fail) return false;
      return this.applyOp(op, this.rangeOf(p), reg, n);
    }

    put(reg, n, beforeCur) {
      const r = this.getReg(reg);
      if (!r) return this.err(`E353: Nothing in register ${reg || '"'}`);
      const { l, c } = this.cur;
      if (r.block) {
        const col = beforeCur || !this.lines[l].length ? c : c + 1;
        r.rows.forEach((row, k) => {
          const t = l + k;
          if (t > this.last) this.replaceLines(this.last + 1, 0, ['']);
          const line = this.lines[t].padEnd(col);
          this.replaceLines(t, 1, [line.slice(0, col) + row.repeat(n) + line.slice(col)]);
        });
        this.cur = { l, c: col };
        return true;
      }
      if (r.linewise) {
        const add = [];
        for (let k = 0; k < n; k++) add.push(...r.text.split('\n'));
        const at = beforeCur ? l : l + 1;
        this.replaceLines(at, 0, add);
        this.cur = { l: at, c: firstNb(add[0]) };
        if (add.length > 2) this.say(`${add.length} more lines`);
        return true;
      }
      const text = r.text.repeat(n);
      const col = beforeCur || !this.lines[l].length ? c : c + 1;
      const end = this.replaceRange({ l, c: col }, { l, c: col }, text);
      this.cur = text.includes('\n') ? { l, c: col } : { l: end.l, c: Math.max(0, end.c - 1) };
      return true;
    }

    join(l, n, spaces) {
      if (l + 1 > this.last) return false;
      const l2 = Math.min(this.last, l + n - 1);
      let out = this.lines[l];
      let col = 0;
      for (let k = l + 1; k <= l2; k++) {
        const next = spaces ? this.lines[k].replace(/^\s+/, '') : this.lines[k];
        if (spaces && !next.length) { col = Math.max(0, out.length - 1); continue; }
        col = out.length;
        if (spaces && out.length && !/\s$/.test(out) && next[0] !== ')') out += ' ';
        out += next;
      }
      this.replaceLines(l, l2 - l + 1, [out]);
      this.cur = { l, c: col };
      this.clamp();
      return true;
    }

    increment(d) {
      const { l, c } = this.cur;
      const line = this.lines[l];
      const re = /\d+/g;
      let m;
      while ((m = re.exec(line))) {
        const end = m.index + m[0].length;
        if (end <= c) continue;
        let s = m.index;
        let v = parseInt(m[0], 10);
        if (s > 0 && line[s - 1] === '-' && !(s > 1 && /\w/.test(line[s - 2]))) { s--; v = -v; }
        const nv = String(v + d);
        this.replaceRange({ l, c: s }, { l, c: end }, nv);
        this.cur = { l, c: s + nv.length - 1 };
        return true;
      }
      return false;
    }

    moveLines(l1, l2, dir) {
      if ((dir > 0 && l2 >= this.last) || (dir < 0 && l1 <= 0)) return false;
      this.snap();
      const lines = this.lines.splice(l1, l2 - l1 + 1);
      const ids = this.ids.splice(l1, l2 - l1 + 1);
      const at = l1 + dir;
      this.lines.splice(at, 0, ...lines);
      this.ids.splice(at, 0, ...ids);
      this.modified = true;
      this.cur = { l: this.cur.l + dir, c: this.cur.c };
      this.clamp();
      return true;
    }

    undo(n) {
      for (let k = 0; k < n; k++) {
        const s = this.undos.pop();
        if (!s) { this.say('Already at oldest change'); return k > 0; }
        this.redos.push({ lines: this.lines.slice(), ids: this.ids.slice(), cur: { ...s.cur } });
        this.lines = s.lines;
        this.ids = s.ids;
        this.cur = { ...s.cur };
      }
      this.modified = this.text() !== this.saved;
      this.mode = 'normal';
      this.clamp();
      this.say(`${n} change${n === 1 ? '' : 's'}; before #${this.undos.length + 1}`);
      return true;
    }
    redo(n) {
      for (let k = 0; k < n; k++) {
        const s = this.redos.pop();
        if (!s) { this.say('Already at newest change'); return k > 0; }
        this.undos.push({ lines: this.lines.slice(), ids: this.ids.slice(), cur: { ...this.cur } });
        this.lines = s.lines;
        this.ids = s.ids;
        this.cur = { ...s.cur };
      }
      this.modified = this.text() !== this.saved;
      this.clamp();
      return true;
    }

    write() {
      this.saved = this.text();
      this.modified = false;
      const bytes = new TextEncoder().encode(this.saved + '\n').length;
      this.say(`"${this.file}" ${this.lines.length}L, ${bytes}B written`);
    }

    leaderKey(k) {
      const desc = LEADER[k];
      const shown = '<leader>' + k.replace(/^ $/, '<Space>');
      if (k === 'ul') { this.opts.number = !this.opts.number; this.notify('Toggle', `Line numbers ${this.opts.number ? 'enabled' : 'disabled'}`); return true; }
      if (k === 'uL') { this.opts.relativenumber = !this.opts.relativenumber; this.notify('Toggle', `Relative numbers ${this.opts.relativenumber ? 'enabled' : 'disabled'}`); return true; }
      if (k === 'ur') { this.hls = false; return true; }
      if (k === 'qq') return this.notSimulated(shown + ' Quit All', 'Neovim would quit now');
      return this.notSimulated(`${shown} · ${desc}`);
    }

    // ---------- visual ----------
    visRange() {
      const a = this.vis.anchor;
      const b = this.cur;
      const [s, e] = before(b, a) ? [b, a] : [a, b];
      if (this.vis.kind === 'V') return { linewise: true, l1: s.l, l2: e.l };
      if (this.vis.kind === '<C-v>') return { block: true, l1: s.l, l2: e.l, c1: Math.min(a.c, b.c), c2: Math.max(a.c, b.c), toEnd: this.want === Infinity };
      const len = this.lines[e.l].length;
      const eol = e.c >= len || (this.want === Infinity && e === b);
      const end = eol ? (e.l < this.last ? { l: e.l + 1, c: 0 } : { l: e.l, c: len }) : { l: e.l, c: e.c + 1 };
      return { s: { ...s }, e: end };
    }
    exitVisual() {
      if (!this.vis) return;
      const a = this.vis.anchor;
      const b = this.cur;
      const [s, e] = before(b, a) ? [b, a] : [a, b];
      this.setMark('<', this.vis.kind === 'V' ? { l: s.l, c: 0 } : s);
      this.setMark('>', this.vis.kind === 'V' ? { l: e.l, c: Math.max(0, this.lines[e.l].length - 1) } : e);
      this.lastVis = this.vis.kind;
      this.vis = null;
      this.mode = 'normal';
      this.clamp();
    }
    visExec(r) {
      const n = r.count || 1;
      if (r.motion) {
        const k = r.motion.key;
        if (k === '/' || k === '?') { this.openCmd(k, { count: r.count, visual: true }); return true; }
        const p = this.motion(r.motion, r.count, false);
        if (!p || p.fail) return false;
        this.cur = { l: p.l, c: p.c };
        if (p.want !== undefined) this.want = p.want; else this.want = p.c;
        if (this.want !== Infinity) this.clamp();
        return true;
      }
      if (r.obj) {
        const R = this.textObj(r.obj, n);
        if (!R) return false;
        if (R.linewise) {
          if (this.vis.kind === 'v') this.vis.kind = 'V';
          this.vis.anchor = { l: R.l1, c: 0 };
          this.cur = { l: R.l2, c: Math.max(0, this.lines[R.l2].length - 1) };
        } else {
          this.vis.anchor = { ...R.s };
          const e = R.e.c > 0 ? { l: R.e.l, c: R.e.c - 1 } : { l: R.e.l - 1, c: this.lines[R.e.l - 1].length };
          this.cur = e;
        }
        return true;
      }
      const R = this.visRange();
      const key = r.action;
      switch (key) {
        case 'o': { const a = this.vis.anchor; this.vis.anchor = { ...this.cur }; this.cur = { ...a }; return true; }
        case 'O': if (this.vis.kind === '<C-v>') { const a = this.vis.anchor; const c = this.cur.c; this.cur.c = a.c; this.vis.anchor = { l: a.l, c }; } else { const a = this.vis.anchor; this.vis.anchor = { ...this.cur }; this.cur = { ...a }; } return true;
        case 'v': case 'V': case '<C-v>':
          if (this.vis.kind === key) this.exitVisual(); else this.vis.kind = key;
          return true;
        case ':': this.exitVisual(); this.openCmd(':', { text: "'<,'>" }); return true;
        case '*': case '#': {
          if (R.block || R.linewise) return false;
          const t = this.getRange(R.s, R.e);
          this.exitVisual();
          const pat = '\\V' + t.replace(/\\/g, '\\\\').replace(/\n/g, '\\n');
          this.lastSearch = { pat };
          this.hls = true;
          const p = this.searchFrom(pat, key === '*' ? 1 : -1, n);
          if (p) this.moveTo(p);
          return !!p;
        }
        case '<C-s>': this.exitVisual(); this.write(); return true;
        case '<A-j>': case '<A-k>': {
          const l1 = R.l1 != null ? R.l1 : R.s.l;
          const l2 = R.l2 != null ? R.l2 : R.e.l - (R.e.c === 0 && R.e.l > R.s.l ? 1 : 0);
          const d = key === '<A-j>' ? 1 : -1;
          if (!this.moveLines(l1, l2, d)) return false;
          this.vis.anchor.l += d;
          return true;
        }
        case '<C-a>': case '<C-x>': return false;
        case '=': this.exitVisual(); return this.notSimulated('= (reindent)', 'Not simulated. In LazyVim, format with <leader>cf');
        case 's': this.startFlash(); return true;
        case 'S': return this.notSimulated('Flash Treesitter', 'Select a treesitter node with labels');
        default:
      }
      if (R.block) return this.blockOp(key, R, r);
      const lw = key === 'X' || key === 'D' || key === 'Y' || key === 'R' || key === 'C' ? { linewise: true, l1: R.l1 != null ? R.l1 : R.s.l, l2: R.l2 != null ? R.l2 : R.e.l - (R.e.c === 0 && R.e.l > R.s.l ? 1 : 0) } : R;
      const kind = this.vis.kind;
      this.exitVisual();
      switch (key) {
        case 'd': case 'x': case '<Del>': case 'X': case 'D': return this.applyOp('d', lw, r.reg, 1);
        case 'c': case 'C': case 'R': return this.applyOp('c', lw, r.reg, 1);
        case 'y': case 'Y': {
          const ok = this.applyOp('y', lw, r.reg, 1);
          return ok;
        }
        case '>': case '<': {
          const l1 = lw.linewise ? lw.l1 : lw.s.l;
          const l2 = lw.linewise ? lw.l2 : lw.e.l;
          this.shift(l1, l2, key, n);
          // LazyVim: < and > keep the selection
          this.mode = 'visual';
          this.vis = { anchor: this.markPos('<'), kind };
          this.cur = this.markPos('>');
          return true;
        }
        case '~': case 'u': case 'U': case 'g~': case 'gu': case 'gU':
          return this.applyOp({ '~': 'g~', u: 'gu', U: 'gU' }[key] || key, lw, r.reg, 1);
        case 'gc': return this.applyOp('gc', lw.linewise ? lw : { linewise: true, l1: lw.s.l, l2: lw.e.l - (lw.e.c === 0 && lw.e.l > lw.s.l ? 1 : 0) }, null, 1);
        case 'J': case 'gJ': {
          const l1 = lw.linewise ? lw.l1 : lw.s.l;
          const l2 = lw.linewise ? lw.l2 : lw.e.l;
          return this.join(l1, Math.max(2, l2 - l1 + 1), key === 'J');
        }
        case 'r': {
          if (!r.arg || r.arg.length !== 1) return false;
          if (lw.linewise) { const t = this.lines.slice(lw.l1, lw.l2 + 1).map((x) => x.replace(/./g, r.arg)); this.replaceLines(lw.l1, t.length, t); this.cur = { l: lw.l1, c: 0 }; return true; }
          const t = this.getRange(lw.s, lw.e).replace(/[^\n]/g, r.arg);
          this.replaceRange(lw.s, lw.e, t);
          this.cur = { ...lw.s };
          return true;
        }
        case 'p': case 'P': {
          const val = this.getReg(r.reg);
          if (!val) return this.err(`E353: Nothing in register ${r.reg || '"'}`);
          const keep = { ...val };
          if (lw.linewise) {
            const old = this.lines.slice(lw.l1, lw.l2 + 1).join('\n');
            this.replaceLines(lw.l1, lw.l2 - lw.l1 + 1, keep.text.split('\n'));
            this.cur = { l: lw.l1, c: firstNb(this.lines[lw.l1]) };
            if (key === 'p') this.setReg(null, old, true, 'd');
            return true;
          }
          const old = this.getRange(lw.s, lw.e);
          const text = keep.linewise ? '\n' + keep.text + '\n' : keep.text;
          const end = this.replaceRange(lw.s, lw.e, text);
          this.cur = keep.linewise ? { l: lw.s.l + 1, c: 0 } : { l: end.l, c: Math.max(0, end.c - 1) };
          if (key === 'p') this.setReg(null, old, false, 'd');
          return true;
        }
        case 'I': case 'A': {
          const p = key === 'I' ? (lw.linewise ? { l: lw.l1, c: nbIndex(this.lines[lw.l1]) } : lw.s) : (lw.linewise ? { l: lw.l2, c: this.lines[lw.l2].length } : lw.e);
          this.cur = { ...p };
          this.startInsert('i', 1, null);
          return true;
        }
        default: return false;
      }
    }

    blockOp(key, R, r) {
      const { l1, l2, c1, toEnd } = R;
      const c2 = toEnd ? Infinity : R.c2;
      const rows = [];
      for (let l = l1; l <= l2; l++) rows.push(this.lines[l].slice(c1, c2 === Infinity ? undefined : c2 + 1));
      const each = (fn) => { const out = []; for (let l = l1; l <= l2; l++) out.push(fn(this.lines[l], l)); this.replaceLines(l1, out.length, out); };
      const cut = (x) => x.slice(0, c1) + (c2 === Infinity ? '' : x.slice(c2 + 1));
      this.exitVisual();
      switch (key) {
        case 'd': case 'x': case '<Del>':
          this.setReg(r.reg, rows.join('\n'), false, 'd', { block: true, rows });
          each(cut);
          this.cur = { l: l1, c: c1 };
          this.clamp();
          return true;
        case 'y':
          this.setReg(r.reg, rows.join('\n'), false, 'y', { block: true, rows });
          this.yanked = { block: true, l1, l2, c1, c2, t: Date.now() };
          this.cur = { l: l1, c: c1 };
          return true;
        case 'c': case 's':
          this.setReg(r.reg, rows.join('\n'), false, 'd', { block: true, rows });
          each(cut);
          this.cur = { l: l1, c: c1 };
          this.startInsert('i', 1, null);
          this.ins.block = { l1, l2, col: c1, append: false };
          return true;
        case 'I': case 'A': {
          const append = key === 'A';
          const col = append ? (toEnd ? this.lines[l1].length : R.c2 + 1) : c1;
          if (append && !toEnd && this.lines[l1].length < col) this.replaceLines(l1, 1, [this.lines[l1].padEnd(col)]);
          this.cur = { l: l1, c: col };
          this.startInsert('i', 1, null);
          this.ins.block = { l1, l2, col, append, toEnd };
          return true;
        }
        case 'r':
          if (!r.arg || r.arg.length !== 1) return false;
          each((x) => x.slice(0, c1) + x.slice(c1, c2 === Infinity ? undefined : c2 + 1).replace(/./g, r.arg) + (c2 === Infinity ? '' : x.slice(c2 + 1)));
          this.cur = { l: l1, c: c1 };
          return true;
        case '~': case 'u': case 'U': {
          const op = { '~': 'g~', u: 'gu', U: 'gU' }[key];
          each((x) => x.slice(0, c1) + caseOp(op, x.slice(c1, c2 === Infinity ? undefined : c2 + 1)) + (c2 === Infinity ? '' : x.slice(c2 + 1)));
          this.cur = { l: l1, c: c1 };
          return true;
        }
        case '>': case '<': this.shift(l1, l2, key, r.count || 1); this.cur = { l: l1, c: firstNb(this.lines[l1]) }; return true;
        case 'gc': this.toggleComment(l1, l2); return true;
        case 'J': return this.join(l1, Math.max(2, l2 - l1 + 1), true);
        default: return false;
      }
    }

    // ---------- insert ----------
    startInsert(kind, count, dot) {
      this.mode = 'insert';
      this.ins = { kind, count: count || 1, keys: [], dot: dot || null, autoL: null, startL: this.cur.l, startC: this.cur.c };
      this.clamp();
    }
    opensBlock(s) {
      if (this.ft === 'python') return /:\s*(#.*)?$/.test(s);
      if (this.ft === 'lua') return /(\bthen|\bdo|\bfunction\b.*\)|[{(])\s*$/.test(s);
      if (this.ft === 'html') return /<([a-z][\w-]*)(\s[^>]*)?>\s*$/i.test(s) && !/<\/|\/>\s*$/.test(s);
      return /[{[(]\s*$/.test(s);
    }
    openLine(below) {
      const l = this.cur.l;
      const line = this.lines[l];
      let ind = indentOf(line);
      if (below && this.opensBlock(line)) ind += ' '.repeat(this.sw);
      const at = below ? l + 1 : l;
      this.replaceLines(at, 0, [ind]);
      this.cur = { l: at, c: ind.length };
      if (this.ins) this.ins.autoL = ind ? at : null;
    }
    insText(s) {
      const { l, c } = this.cur;
      const end = this.replaceRange({ l, c }, { l, c }, s);
      this.cur = { ...end };
      if (this.ins) this.ins.autoL = null;
    }
    insKey(t, quiet) {
      const I = this.ins;
      if (t === '<Esc>' || t === '<C-c>') return this.endInsert();
      if (!quiet) I.keys.push(t);
      if (I.regWait) {
        I.regWait = false;
        const v = this.getReg(t);
        if (v) this.insText(v.text + (v.linewise ? '\n' : ''));
        return true;
      }
      const { l, c } = this.cur;
      const line = this.lines[l];
      switch (t) {
        case '<CR>': return this.insNewline();
        case '<BS>': return I.replace ? this.replaceBackspace() : this.insBackspace();
        case '<Del>':
          if (c < line.length) this.replaceRange({ l, c }, { l, c: c + 1 }, '');
          else if (l < this.last) this.replaceRange({ l, c }, { l: l + 1, c: 0 }, '');
          return true;
        case '<Tab>': { const w = this.sw - (c % this.sw); this.insText(' '.repeat(w)); return true; }
        case '<C-w>': {
          let a = c;
          while (a > 0 && isWs(line[a - 1])) a--;
          if (a > 0) { const k = cls(line[a - 1]); while (a > 0 && cls(line[a - 1]) === k) a--; }
          if (a < c) this.replaceRange({ l, c: a }, { l, c }, '');
          this.cur = { l, c: a };
          return true;
        }
        case '<C-u>': { const a = Math.min(c, nbIndex(line)) < c ? nbIndex(line) : 0; this.replaceRange({ l, c: a }, { l, c }, ''); this.cur = { l, c: a }; return true; }
        case '<C-r>': I.regWait = true; return true;
        // One Normal-mode command, then back to Insert.
        case '<C-o>':
          if (I.replace) return true;
          this.oneShot = I;
          this.mode = 'normal';
          return true;
        case '<Left>': if (c > 0) this.cur.c--; return true;
        case '<Right>': if (c < line.length) this.cur.c++; return true;
        case '<Up>': if (l > 0) { this.cur.l--; this.cur.c = Math.min(c, this.lines[l - 1].length); } return true;
        case '<Down>': if (l < this.last) { this.cur.l++; this.cur.c = Math.min(c, this.lines[l + 1].length); } return true;
        case '<Home>': this.cur.c = 0; return true;
        case '<End>': this.cur.c = line.length; return true;
        case '<A-j>': case '<A-k>': return this.moveLines(l, l, t === '<A-j>' ? 1 : -1);
        case '<C-s>': this.endInsert(); this.write(); return true;
        default:
      }
      if (t.length !== 1) return true;
      if (I.replace) { this.replaceChar(t); return true; }
      this.insChar(t);
      // LazyVim: undo break points after , . ;
      if (',.;'.includes(t) && !this.group) { this.changed = false; this.startCur = { ...this.cur }; }
      return true;
    }
    // mini.pairs with LazyVim's options: skip_next [%w%%%'%[%"%.%`%$], skip_ts string, skip_unbalanced.
    insChar(ch) {
      const { l, c } = this.cur;
      const line = this.lines[l];
      const prev = line[c - 1];
      const next = line[c];
      const inString = () => { let q = null; for (let i = 0; i < c; i++) { const x = line[i]; if (q) { if (x === q && line[i - 1] !== '\\') q = null; } else if (QUOTES.includes(x)) q = x; } return !!q; };
      const skipNext = next !== undefined && /[\w%'["`.$]/.test(next);
      if ((ch === ')' || ch === ']' || ch === '}') && next === ch) { this.cur.c++; return; }
      if (OPEN[ch] && ch !== '<') {
        const close = OPEN[ch];
        const count = (x) => line.split(x).length - 1;
        const unbalanced = next === close && count(close) > count(ch);
        if (prev !== '\\' && !skipNext && !unbalanced && !inString()) { this.insText(ch + close); this.cur.c = c + 1; return; }
        this.insText(ch);
        return;
      }
      if (QUOTES.includes(ch)) {
        if (next === ch) { this.cur.c++; return; }
        const odd = (line.split(ch).length - 1) % 2 === 1;
        const ok = prev !== '\\' && !(ch === "'" && /[A-Za-z]/.test(prev || '')) && !skipNext && !odd && !inString()
          && !(this.ft === 'markdown' && ch === '`' && /`/.test(line));
        if (ok) { this.insText(ch + ch); this.cur.c = c + 1; return; }
      }
      this.insText(ch);
    }
    // Replace mode: overwrite the character under the cursor (append at line end); remember it for <BS>.
    replaceChar(ch) {
      const { l, c } = this.cur;
      const line = this.lines[l];
      if (c < line.length) {
        const k = `${this.ids[l]}:${c}`;
        if (!(k in this.ins.replace)) this.ins.replace[k] = line[c];
        this.replaceRange({ l, c }, { l, c: c + 1 }, ch);
      } else this.insText(ch);
      this.cur = { l, c: c + 1 };
    }
    // Replace-mode <BS>: step back and put the original character back (or drop an appended one).
    replaceBackspace() {
      const { l, c } = this.cur;
      if (c === 0) return true;
      const k = `${this.ids[l]}:${c - 1}`;
      const orig = this.ins.replace[k];
      if (orig !== undefined) { this.replaceRange({ l, c: c - 1 }, { l, c }, orig); delete this.ins.replace[k]; }
      else if (c - 1 >= this.ins.startC || l !== this.ins.startL) this.replaceRange({ l, c: c - 1 }, { l, c }, '');
      this.cur = { l, c: c - 1 };
      return true;
    }
    insNewline() {
      const I = this.ins;
      const { l, c } = this.cur;
      const line = this.lines[l];
      const ind = indentOf(line);
      const beforeTxt = line.slice(0, c);
      const after = line.slice(c);
      // An untouched auto-indent is removed when you press Enter again.
      const head = I.autoL === l && isBlank(beforeTxt) ? '' : beforeTxt;
      const o = beforeTxt.slice(-1);
      if (OPEN[o] && o !== '<' && after[0] === OPEN[o]) {
        const inner = ind + ' '.repeat(this.sw);
        this.replaceLines(l, 1, [beforeTxt, inner, ind + after]);
        this.cur = { l: l + 1, c: inner.length };
        I.autoL = l + 1;
        return true;
      }
      if (c < ind.length) {
        this.replaceLines(l, 1, [head, after]);
        this.cur = { l: l + 1, c: 0 };
        I.autoL = null;
        return true;
      }
      const nl = ind + (this.opensBlock(beforeTxt) ? ' '.repeat(this.sw) : '');
      this.replaceLines(l, 1, [head, nl + after.replace(/^[ \t]+/, '')]);
      this.cur = { l: l + 1, c: nl.length };
      I.autoL = nl && !after.trim() ? l + 1 : null;
      return true;
    }
    insBackspace() {
      const { l, c } = this.cur;
      const line = this.lines[l];
      if (c === 0) {
        if (l === 0) return true;
        const pl = this.lines[l - 1].length;
        this.replaceRange({ l: l - 1, c: pl }, { l, c: 0 }, '');
        this.cur = { l: l - 1, c: pl };
        return true;
      }
      const prev = line[c - 1];
      const next = line[c];
      if ((OPEN[prev] && prev !== '<' && OPEN[prev] === next) || (QUOTES.includes(prev) && prev === next)) {
        this.replaceRange({ l, c: c - 1 }, { l, c: c + 1 }, '');
        this.cur = { l, c: c - 1 };
        return true;
      }
      let a = c - 1;
      if (this.ft === 'python' && isBlank(line.slice(0, c))) a = Math.max(0, c - (((c - 1) % this.sw) + 1));
      this.replaceRange({ l, c: a }, { l, c }, '');
      this.cur = { l, c: a };
      return true;
    }
    endInsert() {
      const I = this.ins;
      if (I.count > 1 && !I.block && !I.replaying) {
        I.replaying = true;
        const keys = I.keys.slice();
        for (let k = 1; k < I.count; k++) {
          if (I.kind === 'o' || I.kind === 'O') this.openLine(true);
          keys.forEach((t) => this.insKey(t, true));
        }
      }
      if (I.block && this.cur.l === I.block.l1 && this.cur.c >= I.block.col) {
        const B = I.block;
        const text = this.lines[B.l1].slice(B.col, this.cur.c);
        if (text && !text.includes('\n')) {
          for (let l = B.l1 + 1; l <= B.l2; l++) {
            const x = this.lines[l];
            if (B.append) {
              const col = B.toEnd ? x.length : B.col;
              const padded = x.padEnd(col);
              this.replaceLines(l, 1, [padded.slice(0, col) + text + padded.slice(col)]);
            } else if (x.length >= B.col) this.replaceLines(l, 1, [x.slice(0, B.col) + text + x.slice(B.col)]);
          }
        }
      }
      if (I.autoL != null && I.autoL === this.cur.l && isBlank(this.lines[this.cur.l]) && this.lines[this.cur.l].length) {
        this.replaceLines(this.cur.l, 1, ['']);
        this.cur.c = 0;
      }
      this.mode = 'normal';
      this.ins = null;
      if (this.cur.c > 0) this.cur.c--;
      this.clamp();
      this.want = this.cur.c;
      if (I.dot) this.lastChange = { ...I.dot, body: I.dot.body.concat(I.keys, ['<Esc>']) };
      const typed = I.keys.map((t) => (t === '<CR>' ? '\n' : t.length === 1 ? t : '')).join('');
      if (typed) this.regs['.'] = { text: typed, linewise: false };
      this.endCommand();
      return true;
    }

    // ---------- flash ----------
    startFlash() { this.flash = { pat: '', back: this.mode, list: [] }; this.mode = 'flash'; }
    flashKey(t) {
      const F = this.flash;
      const exit = () => { this.mode = F.back; this.flash = null; };
      if (t === '<Esc>' || t === '<C-c>') { exit(); return true; }
      if (t === '<BS>') { F.pat = F.pat.slice(0, -1); if (!F.pat) { exit(); return true; } this.flashCompute(); return true; }
      if (t === '<CR>') { const m = F.list[0]; exit(); if (m) this.flashJump(m); return true; }
      if (t.length !== 1) { exit(); return false; }
      const hit = F.pat && F.list.find((m) => m.label === t);
      if (hit) { exit(); this.flashJump(hit); return true; }
      F.pat += t;
      this.flashCompute();
      if (!F.list.length) { exit(); return false; }
      return true;
    }
    flashCompute() {
      const F = this.flash;
      const ic = !/[A-Z]/.test(F.pat);
      const p = ic ? F.pat.toLowerCase() : F.pat;
      const list = [];
      this.lines.forEach((line, l) => {
        const s = ic ? line.toLowerCase() : line;
        for (let i = s.indexOf(p); i >= 0; i = s.indexOf(p, i + 1)) if (!(l === this.cur.l && i === this.cur.c)) list.push({ l, c: i, len: p.length });
      });
      const dist = (m) => Math.abs(m.l - this.cur.l) * 1000 + Math.abs(m.c - this.cur.c);
      list.sort((a, b) => dist(a) - dist(b));
      const nextChars = new Set(list.map((m) => (this.lines[m.l][m.c + m.len] || '').toLowerCase()));
      const labels = 'asdfghjklqwertyuiopzxcvbnm'.split('').filter((ch) => !nextChars.has(ch));
      list.forEach((m, i) => { m.label = labels[i] || null; });
      F.list = list;
    }
    flashJump(m) {
      this.setMark("'", this.cur);
      this.cur = { l: m.l, c: m.c };
      this.want = m.c;
      this.clamp();
      this.findStreak = false;
    }

    // ---------- command line ----------
    openCmd(type, extra) {
      this.cmd = { type, text: '', back: this.vis ? 'visual' : 'normal', ...extra };
      this.mode = 'cmdline';
    }
    cmdKey(t) {
      const C = this.cmd;
      const back = () => { this.cmd = null; this.mode = C.back === 'visual' && this.vis ? 'visual' : 'normal'; if (this.mode === 'normal') this.vis = null; };
      if (C.regWait) { C.regWait = false; const v = this.getReg(t); if (v) C.text += v.text.split('\n')[0]; return true; }
      if (t === '<Esc>' || t === '<C-c>') { back(); this.endCommand(); return true; }
      if (t === '<BS>') { if (!C.text) { back(); return true; } C.text = C.text.slice(0, -1); return true; }
      if (t === '<C-w>') { C.text = C.text.replace(/(\w+|\W)\s*$/, ''); return true; }
      if (t === '<C-u>') { C.text = ''; return true; }
      if (t === '<C-r>') { C.regWait = true; return true; }
      if (t === '<CR>') {
        this.cmd = null;
        this.mode = C.back === 'visual' && this.vis ? 'visual' : 'normal';
        if (C.type === ':') return this.runEx(C.text);
        return this.runSearch(C);
      }
      if (t.length === 1) C.text += t;
      return true;
    }
    runSearch(C) {
      let pat = C.text;
      const dir = C.type === '/' ? 1 : -1;
      const m = /^(.*?)(?:(?<!\\)\/(e)?([+-]\d+)?)?$/.exec(pat);
      if (C.type === '/' && m && m[0] !== m[1]) pat = m[1];
      if (!pat) { if (!this.lastSearch) { this.err('E35: No previous regular expression'); this.endCommand(); return false; } pat = this.lastSearch.pat; }
      this.lastSearch = { pat };
      this.hls = true;
      const p = this.searchFrom(pat, dir, C.count || 1);
      if (!p) { this.endCommand(); return false; }
      if (C.op) {
        const R = this.rangeOf(p);
        const ok = this.applyOp(C.op.op, R, C.op.reg, C.op.n);
        if (ok && C.op.dot) {
          C.op.dot.body = C.op.dot.body.concat(parseKeys(C.text), ['<CR>']);
          if (this.mode === 'insert') this.ins.dot = C.op.dot; else this.lastChange = C.op.dot;
        }
        if (this.mode !== 'insert') this.endCommand();
        return ok;
      }
      this.setMark("'", this.cur);
      if (this.vis) { this.cur = p; } else this.moveTo(p);
      this.endCommand();
      return true;
    }

    // ---------- ex commands ----------
    runEx(text, quiet) {
      if (!quiet) { this.lastEx = text; }
      if (!this.startCur) this.startCur = { ...this.cur };
      this.group++;
      let ok;
      try { ok = this.ex(text); } catch (e) { if (e && e.vim) ok = this.err(e.message); else throw e; } finally { this.group--; }
      if (this.mode === 'normal' && this.vis) this.vis = null;
      this.endCommand();
      return ok !== false;
    }

    // Address list parser over `s` from index i: returns {lines: [..], i}.
    parseRange(s, i) {
      const last = this.last;
      const fail = (m) => { const e = new Error(m); e.vim = true; throw e; };
      const num = () => { const m = /^\d+/.exec(s.slice(i)); if (!m) return null; i += m[0].length; return +m[0]; };
      const addr = () => {
        let base = null;
        const ch = s[i];
        if (ch === '.') { i++; base = this.cur.l; }
        else if (ch === '$') { i++; base = last; }
        else if (ch && /\d/.test(ch)) base = num() - 1;
        else if (ch === "'") { const p = this.markPos(s[i + 1]); i += 2; if (!p) fail('E20: Mark not set'); base = p.l; }
        else if (ch === '/' || ch === '?') {
          let j = i + 1;
          while (j < s.length && s[j] !== ch) { if (s[j] === '\\') j++; j++; }
          const pat = s.slice(i + 1, j);
          i = Math.min(s.length, j + 1);
          const save = this.cur;
          this.cur = { l: this.cur.l, c: ch === '/' ? this.lines[this.cur.l].length : 0 };
          const p = this.searchFrom(pat || (this.lastSearch && this.lastSearch.pat) || '', ch === '/' ? 1 : -1, 1);
          this.cur = save;
          if (!p) fail(`E486: Pattern not found: ${pat}`);
          base = p.l;
        }
        let off = 0;
        let any = base !== null;
        while (s[i] === '+' || s[i] === '-') { const sign = s[i++] === '+' ? 1 : -1; const n = num(); off += sign * (n == null ? 1 : n); any = true; }
        if (!any) return null;
        return (base === null ? this.cur.l : base) + off;
      };
      const lines = [];
      while (s[i] === ' ') i++;
      if (s[i] === '%') { i++; return { lines: [0, last], i }; }
      const a = addr();
      if (a === null && s[i] !== ',' && s[i] !== ';') return { lines, i };
      lines.push(a === null ? this.cur.l : a);
      while (s[i] === ',' || s[i] === ';') {
        if (s[i] === ';') this.cur = { l: Math.max(0, Math.min(last, lines[lines.length - 1])), c: 0 };
        i++;
        const b = addr();
        lines.push(b === null ? (s[i - 1] === ',' && lines.length ? last : this.cur.l) : b);
      }
      return { lines, i };
    }

    ex(src) {
      const s = src.replace(/^[\s:]+/, '');
      if (!s) return true;
      const fail = (m) => { const e = new Error(m); e.vim = true; throw e; };
      const { lines: addrs, i } = this.parseRange(s, 0);
      const hasRange = addrs.length > 0;
      let l1 = hasRange ? addrs[Math.max(0, addrs.length - 2)] : this.cur.l;
      let l2 = hasRange ? addrs[addrs.length - 1] : this.cur.l;
      if (l1 > l2) [l1, l2] = [l2, l1];
      const rest = s.slice(i).replace(/^\s+/, '');
      const m = /^([a-zA-Z]+|[&<>=!#~@*]+)(!?)/.exec(rest);
      const name0 = m ? m[1] : '';
      const bang = m ? !!m[2] : false;
      let args = m ? rest.slice(m[0].length) : rest;
      const name = resolveEx(name0);
      if (hasRange && (l1 < 0 || l2 > this.last) && name !== '') fail('E16: Invalid range');
      if (name !== 'substitute' && name !== 'global' && name !== 'vglobal' && name !== 'normal' && name !== '&') args = args.trim();
      const all = !hasRange;
      switch (name) {
        case '': {
          if (!hasRange) return true;
          const t = Math.max(0, Math.min(this.last, l2));
          this.setMark("'", this.cur);
          this.cur = { l: t, c: firstNb(this.lines[t]) };
          return true;
        }
        case 'substitute': return this.exSub(l1, l2, args);
        case '&': return this.exSub(l1, l2, '');
        case 'global': case 'vglobal': return this.exGlobal(all ? 0 : l1, all ? this.last : l2, args.replace(/^\s+/, ''), name === 'vglobal' || bang);
        case 'delete': case 'yank': {
          const am = /^([a-zA-Z"_])?\s*(\d+)?$/.exec(args);
          if (!am) fail(`E488: Trailing characters: ${args}`);
          if (am[2]) { l1 = l2; l2 = Math.min(this.last, l1 + +am[2] - 1); }
          return this.applyOp(name === 'delete' ? 'd' : 'y', { linewise: true, l1, l2 }, am[1] || null, 1);
        }
        case 'move': case 'copy': {
          const r = this.parseRange(args, 0);
          if (!r.lines.length) fail('E14: Invalid address');
          const t = r.lines[r.lines.length - 1];
          return name === 'move' ? this.exMove(l1, l2, t) : this.exCopy(l1, l2, t);
        }
        case 'join': return this.join(l1, l1 === l2 ? 2 : l2 - l1 + 1, !bang);
        case '>': case '<': this.shift(l1, l2, name0[0], name0.length); this.cur = { l: l2, c: firstNb(this.lines[l2]) }; return true;
        case 'normal': {
          const keys = [...args.replace(/^\s/, '')];
          const ids = this.ids.slice(l1, l2 + 1);
          for (const id of ids) {
            const l = this.ids.indexOf(id);
            if (l < 0) continue;
            if (hasRange) this.cur = { l, c: 0 };
            this.runNormal(keys);
          }
          return true;
        }
        case 'sort': return this.exSort(all ? 0 : l1, all ? this.last : l2, args, bang);
        case 'nohlsearch': this.hls = false; return true;
        case 'undo': return this.undo(1);
        case 'redo': return this.redo(1);
        case 'registers': {
          const names = ['"', '0', '1', '2', '3', '-', '.', ':', '/', ...'abcdefghijklmnopqrstuvwxyz'];
          const rows = ['Type Name Content'];
          names.forEach((k) => {
            const v = this.getReg(k);
            if (!v || (args && !args.includes(k))) return;
            rows.push(`  ${v.linewise ? 'l' : v.block ? 'b' : 'c'}  "${k}   ${v.text.replace(/\n/g, '^J')}`);
          });
          this.say(':registers', rows);
          return true;
        }
        case 'marks': {
          const rows = ['mark line  col file/text'];
          Object.keys(this.marks).sort().forEach((k) => { const p = this.markPos(k); if (p) rows.push(` ${k}   ${String(p.l + 1).padStart(4)} ${String(p.c).padStart(4)} ${this.lines[p.l].trim()}`); });
          this.say(':marks', rows);
          return true;
        }
        case 'write': case 'update': this.write(); return true;
        case 'wq': case 'xit': case 'exit': this.write(); return this.notSimulated(':' + name0, 'Saved; Neovim would quit now');
        case 'quit': case 'qall': case 'close':
          if (this.modified && !bang) return this.err('E37: No write since last change (add ! to override)');
          return this.notSimulated(':' + name0 + (bang ? '!' : ''), 'Neovim would quit now');
        case 'wall': this.write(); return true;
        case 'wqall': case 'xall': this.write(); return this.notSimulated(':' + name0, 'Saved; Neovim would quit now');
        case 'edit':
          if (bang && !args) { const cur = this.cur; this.replaceLines(0, this.lines.length, this.saved.split('\n')); this.modified = false; this.cur = cur; this.clamp(); this.say(`"${this.file}" reverted`); return true; }
          if (!args) return true;
          return this.notSimulated(`:e ${args}`, 'Opens that file in a new buffer');
        case 'set': return this.exSet(args);
        case 'help': return this.notSimulated(`:help ${args}`, 'Opens the built-in manual (try <leader>sh to search it)');
        case 'print': this.say(`:${l1 + 1},${l2 + 1}p`, this.lines.slice(l1, l2 + 1)); return true;
        case '=': this.say(String(hasRange ? l2 + 1 : this.lines.length)); return true;
        case 'put': {
          const v = this.getReg(args[0] || null);
          if (!v) return this.err(`E353: Nothing in register ${args[0] || '"'}`);
          const add = v.text.split('\n');
          const at = bang ? l2 : l2 + 1;
          this.replaceLines(at, 0, add);
          this.cur = { l: at + add.length - 1, c: firstNb(this.lines[at + add.length - 1]) };
          return true;
        }
        case 'mark': case 'k': if (!/^[a-zA-Z]$/.test(args)) return this.err('E191: Argument must be a letter'); this.setMark(args, { l: l2, c: 0 }); return true;
        case 'plugin': return this.notSimulated(':' + name0 + (args ? ' ' + args : ''), PLUGIN_CMDS[name0] || 'Plugin command');
        default: return this.err(`E492: Not an editor command: ${s}`);
      }
    }

    runNormal(keys) {
      const saveRec = this.rec;
      this.rec = null;
      this.depth++;
      this.pend = [];
      for (const t of keys) { if (!this.key(t)) break; }
      if (this.mode === 'insert') this.endInsert();
      if (this.mode === 'cmdline') { this.cmd = null; this.mode = 'normal'; }
      if (this.mode === 'flash') { this.flash = null; this.mode = 'normal'; }
      if (this.vis) this.exitVisual();
      this.pend = [];
      this.depth--;
      this.rec = saveRec;
    }

    exSub(l1, l2, arg) {
      let pat;
      let rep;
      let flags = '';
      let cnt = null;
      if (arg && /^[^\w\s"|]/.test(arg) && arg[0] !== '&') {
        const d = arg[0];
        const parts = splitDelim(arg.slice(1), d);
        pat = parts[0];
        rep = parts.length > 1 ? parts[1] : '';
        const tail = parts.length > 2 ? parts.slice(2).join(d) : '';
        const fm = /^\s*([&cegiInp#lr]*)\s*(\d*)\s*$/.exec(tail);
        if (!fm) return this.err(`E488: Trailing characters: ${tail}`);
        flags = fm[1];
        if (fm[2]) cnt = +fm[2];
      } else {
        if (!this.lastSub) return this.err('E35: No previous regular expression');
        ({ pat, rep } = this.lastSub);
        flags = (arg || '').replace(/^&/, this.lastSub.flags || '').trim();
      }
      if (pat === '') {
        if (!this.lastSearch) return this.err('E35: No previous regular expression');
        pat = this.lastSearch.pat;
      }
      if (flags.includes('c')) return this.err('The c (confirm) flag is not simulated here — leave it out');
      this.lastSub = { pat, rep, flags: flags.replace(/[&n]/g, '') };
      this.lastSearch = { pat };
      this.hls = true;
      if (cnt) { l1 = l2; l2 = Math.min(this.last, l1 + cnt - 1); }
      const re = this.re(pat, flags.includes('i') ? true : flags.includes('I') ? false : null);
      if (!re) return false;
      const global = flags.includes('g');
      const countOnly = flags.includes('n');
      let subs = 0;
      let changedLines = 0;
      let lastId = null;
      for (let l = l2; l >= l1; l--) {
        const line = this.lines[l];
        re.lastIndex = 0;
        let out = '';
        let pos = 0;
        let k = 0;
        let mm;
        while ((mm = re.exec(line))) {
          out += line.slice(pos, mm.index) + expandRep(rep, mm);
          pos = mm.index + mm[0].length;
          k++;
          if (!mm[0].length) {
            if (mm.index >= line.length) break;
            out += line[mm.index];
            pos = mm.index + 1;
            re.lastIndex = mm.index + 1;
          }
          if (!global) break;
        }
        if (!k) continue;
        out += line.slice(pos);
        subs += k;
        changedLines++;
        if (!countOnly) {
          const parts = out.split('\n');
          this.replaceLines(l, 1, parts);
          if (lastId === null) lastId = this.ids[l + parts.length - 1];
        }
      }
      if (!subs) return flags.includes('e') ? true : this.err(`E486: Pattern not found: ${pat}`);
      if (countOnly) { this.say(`${subs} match${subs === 1 ? '' : 'es'} on ${changedLines} line${changedLines === 1 ? '' : 's'}`); return true; }
      const l = this.ids.indexOf(lastId);
      this.cur = { l, c: firstNb(this.lines[l]) };
      if (subs > 2) this.say(`${subs} substitution${subs === 1 ? '' : 's'} on ${changedLines} line${changedLines === 1 ? '' : 's'}`);
      return true;
    }

    exGlobal(l1, l2, arg, invert) {
      if (!arg) return this.err('E35: No previous regular expression');
      const d = arg[0];
      const parts = splitDelim(arg.slice(1), d);
      let pat = parts[0];
      const cmd = parts.slice(1).join(d).replace(/^\s+/, '') || 'p';
      if (!pat) { if (!this.lastSearch) return this.err('E35: No previous regular expression'); pat = this.lastSearch.pat; }
      const re = this.re(pat);
      if (!re) return false;
      const ids = [];
      for (let l = l1; l <= l2; l++) { re.lastIndex = 0; if (re.test(this.lines[l]) !== invert) ids.push(this.ids[l]); }
      this.lastSearch = { pat };
      this.hls = true;
      if (!ids.length) return this.err(`E486: Pattern not found: ${pat}`);
      const printed = [];
      for (const id of ids) {
        const l = this.ids.indexOf(id);
        if (l < 0) continue;
        this.cur = { l, c: 0 };
        if (cmd === 'p' || cmd === 'print') { printed.push(this.lines[l]); continue; }
        if (this.ex(cmd) === false) break;
      }
      if (printed.length) this.say(`:g/${pat}/p`, printed);
      else if (this.lines.length && this.cur.l > this.last) this.cur.l = this.last;
      this.clamp();
      return true;
    }

    exMove(l1, l2, t) {
      if (t >= l1 && t < l2) return this.err('E134: Cannot move a range of lines into itself');
      if (t === l2 || t === l1 - 1) { this.cur = { l: l2, c: firstNb(this.lines[l2]) }; return true; }
      this.snap();
      const n = l2 - l1 + 1;
      const lines = this.lines.splice(l1, n);
      const ids = this.ids.splice(l1, n);
      const at = t < l1 ? t + 1 : t - n + 1;
      this.lines.splice(at, 0, ...lines);
      this.ids.splice(at, 0, ...ids);
      this.modified = true;
      this.cur = { l: at + n - 1, c: firstNb(this.lines[at + n - 1]) };
      return true;
    }
    exCopy(l1, l2, t) {
      const lines = this.lines.slice(l1, l2 + 1);
      this.replaceLines(t + 1, 0, lines);
      this.cur = { l: t + lines.length, c: firstNb(this.lines[t + lines.length]) };
      return true;
    }
    exSort(l1, l2, args, reverse) {
      const o = args.replace(/\s/g, '');
      const num = o.includes('n');
      const ic = o.includes('i');
      const uniq = o.includes('u');
      let rows = this.lines.slice(l1, l2 + 1);
      const key = (x) => (ic ? x.toLowerCase() : x);
      if (num) {
        const n = (x) => { const m = /-?\d+/.exec(x); return m ? +m[0] : -Infinity; };
        rows = rows.map((x, i) => [x, i]).sort((a, b) => n(a[0]) - n(b[0]) || a[1] - b[1]).map((x) => x[0]);
      } else rows.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
      if (reverse) rows.reverse();
      if (uniq) rows = rows.filter((x, i) => i === 0 || key(x) !== key(rows[i - 1]));
      this.replaceLines(l1, l2 - l1 + 1, rows);
      this.cur = { l: l1, c: 0 };
      return true;
    }
    exSet(args) {
      const flags = { nu: 'number', number: 'number', rnu: 'relativenumber', relativenumber: 'relativenumber' };
      args.split(/\s+/).filter(Boolean).forEach((a) => {
        const m = /^(no)?(\w+)(!)?$/.exec(a);
        if (!m || !flags[m[2]]) return;
        const k = flags[m[2]];
        this.opts[k] = m[3] ? !this.opts[k] : !m[1];
      });
      if (!args) this.say('(set: only number / relativenumber change anything in this trainer)');
      return true;
    }
  }

  // Ex command names: [full name, shortest abbreviation].
  const EXCMDS = [
    ['substitute', 's'], ['set', 'se'], ['sort', 'sor'], ['global', 'g'], ['vglobal', 'v'], ['delete', 'd'], ['display', 'di'], ['yank', 'y'],
    ['move', 'm'], ['marks', 'marks'], ['mark', 'ma'], ['copy', 'co'], ['t', 't'], ['join', 'j'], ['normal', 'norm'], ['nohlsearch', 'noh'],
    ['undo', 'u'], ['redo', 'red'], ['registers', 'reg'], ['write', 'w'], ['wq', 'wq'], ['wall', 'wa'], ['wqall', 'wqa'], ['xit', 'x'],
    ['xall', 'xa'], ['exit', 'exi'], ['quit', 'q'], ['qall', 'qa'], ['close', 'clo'], ['edit', 'e'], ['help', 'h'], ['print', 'p'], ['put', 'pu'],
    ['update', 'up'], ['k', 'k'],
  ];
  const PLUGIN_CMDS = {
    Lazy: 'lazy.nvim: plugin manager window', Mason: 'mason.nvim: install language servers and tools', LazyExtras: 'LazyVim extras (enable / disable)',
    LazyGit: 'Your lazygit.nvim: lazygit in a floating window', Telescope: 'Telescope pickers', LspInfo: 'Language servers attached to this buffer',
    ConformInfo: 'Formatters for this buffer', Trouble: 'Trouble lists', GrugFar: 'grug-far: search and replace across files',
    checkhealth: 'Health check of Neovim and plugins', LazyHealth: 'Health check', VenvSelect: 'venv-selector: pick a Python virtualenv', TodoTelescope: 'TODO comments in Telescope',
  };
  function resolveEx(name) {
    if (!name) return '';
    if (/^[&<>=!#~@*]/.test(name)) return name[0] === '>' || name[0] === '<' ? name[0] : name;
    if (name === 'co' || name === 'copy' || name === 't') return 'copy';
    if (/^[A-Z]/.test(name) || name === 'checkhealth') return 'plugin';
    const hit = EXCMDS.find(([full, min]) => full.startsWith(name) && name.length >= min.length);
    return hit ? (hit[0] === 'display' ? 'registers' : hit[0] === 't' ? 'copy' : hit[0]) : name;
  }

  function caseOp(op, s) {
    if (op === 'gu') return s.toLowerCase();
    if (op === 'gU') return s.toUpperCase();
    return [...s].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join('');
  }

  function matchBracket(T, o) {
    const ch = T[o];
    if (OPEN[ch]) {
      const close = OPEN[ch];
      let d = 0;
      for (let i = o + 1; i < T.length; i++) {
        if (T[i] === ch) d++;
        else if (T[i] === close) { if (d === 0) return i; d--; }
      }
    } else if (CLOSE[ch]) {
      const open = CLOSE[ch];
      let d = 0;
      for (let i = o - 1; i >= 0; i--) {
        if (T[i] === ch) d++;
        else if (T[i] === open) { if (d === 0) return i; d--; }
      }
    }
    return -1;
  }

  // ---------- explanations ----------
  const showKey = (k) => (k === ' ' ? '<Space>' : k);
  function describe(r) {
    const cnt = r.count ? `${r.count}× ` : '';
    const reg = r.reg ? `register "${r.reg}: ` : '';
    if (r.leader != null) return `${reg}<leader>${r.leader === ' ' ? '<Space>' : r.leader}: ${LEADER[r.leader]}`;
    const mdesc = (m) => {
      if (m.key === ';;') return 'flash: next match of the last f / t';
      if (m.key === ',,') return 'flash: previous match of the last f / t';
      const d = MOTIONS[m.key] || m.key;
      return m.arg != null ? `${d.replace('CHAR', `"${m.arg}"`).replace('a mark', `mark ${m.arg}`)}${d.includes('CHAR') || m.key === "'" || m.key === '`' ? '' : ` "${m.arg}"`}` : d;
    };
    if (r.op) {
      const o = OPDOCS[r.op];
      const oc = r.ocount ? `${r.ocount}× ` : '';
      if (r.line) return `${reg}${cnt}${o} the whole line${(r.count || 1) * (r.ocount || 1) > 1 ? 's' : ''}`;
      if (r.obj) return `${reg}${cnt}${o} ${r.obj[0] === 'i' ? 'inside' : 'around'} ${OBJDOCS[r.obj[1]] || r.obj[1]}`;
      return `${reg}${cnt}${o} up to: ${oc}${mdesc(r.motion)}`;
    }
    if (r.obj) return `select ${r.obj[0] === 'i' ? 'inside' : 'around'} ${OBJDOCS[r.obj[1]] || r.obj[1]}`;
    if (r.motion) return `${cnt}move: ${mdesc(r.motion)}`;
    const d = ACTDOCS[r.action] || OPDOCS[r.action] || r.action;
    return `${reg}${cnt}${r.arg != null ? d.replace(/CHAR|REG/, `"${r.arg}"`) : d}`;
  }
  function describeEx(text) {
    const s = text.trim();
    const range = /^%/.test(s) ? 'whole file' : /^'<,'>/.test(s) ? 'the selected lines' : /^\d+,\d+/.test(s) ? `lines ${s.match(/^(\d+),(\d+)/).slice(1).join('–')}` : /^\d+$/.test(s) ? null : 'this line';
    if (/^\d+$/.test(s)) return `go to line ${s}`;
    const body = s.replace(/^(%|'<,'>|[\d.$,+-]+)/, '');
    const sub = /^s(.)(.*?)\1(.*?)(?:\1([a-zA-Z]*))?$/.exec(body);
    if (sub) return `substitute "${sub[2]}" → "${sub[3]}" on ${range}${sub[4] && sub[4].includes('g') ? ', every match per line' : ', first match per line'}${sub[4] && sub[4].includes('i') ? ', ignoring case' : ''}`;
    const g = /^(g!?|v)(.)(.*?)\2(.*)$/.exec(body);
    if (g) return `on every line ${g[1] === 'g' ? '' : 'NOT '}matching "${g[3]}": run :${g[4] || 'p'}`;
    if (/^norm(al)?!?\s/.test(body)) return `on ${range}: type "${body.replace(/^\S+\s/, '')}" in Normal mode`;
    if (/^d(elete)?$/.test(body)) return `delete ${range}`;
    if (/^m(ove)?\s*/.test(body)) return `move ${range} below line ${body.replace(/^m(ove)?\s*/, '')}`;
    if (/^(t|co(py)?)\s*/.test(body)) return `copy ${range} below line ${body.replace(/^(t|co(py)?)\s*/, '')}`;
    if (/^sor/.test(body)) return `sort ${range === 'this line' ? 'the whole file' : range}`;
    if (/^w$/.test(body)) return 'write (save) the file';
    if (/^wq$|^x$/.test(body)) return 'save and quit';
    if (/^q!?$/.test(body)) return 'quit';
    if (/^noh/.test(body)) return 'clear search highlight';
    if (/^reg/.test(body)) return 'show registers';
    return `command :${body}`;
  }
  // Split a key string into commands with descriptions: [{keys, desc}].
  function explain(str) {
    const toks = parseKeys(str);
    const rows = [];
    let i = 0;
    let mode = 'normal';
    const ctx = { rec: null };
    while (i < toks.length) {
      if (mode === 'insert') {
        let j = i;
        while (j < toks.length && toks[j] !== '<Esc>') j++;
        if (j > i) rows.push({ keys: keyStr(toks.slice(i, j)), desc: 'typed in Insert mode' });
        if (j < toks.length) rows.push({ keys: '<Esc>', desc: 'back to Normal mode' });
        i = j + 1;
        mode = 'normal';
        continue;
      }
      if (toks[i] === ':' || ((toks[i] === '/' || toks[i] === '?') && mode !== 'insert')) {
        let j = i + 1;
        while (j < toks.length && toks[j] !== '<CR>') j++;
        const text = keyStr(toks.slice(i + 1, j));
        rows.push({ keys: keyStr(toks.slice(i, Math.min(j + 1, toks.length))), desc: toks[i] === ':' ? describeEx(text) : `search ${toks[i] === '/' ? 'forward' : 'backward'} for "${text}"` });
        i = j + 1;
        if (mode === 'visual') mode = 'normal';
        continue;
      }
      if (toks[i] === '<Esc>') { rows.push({ keys: '<Esc>', desc: mode === 'visual' ? 'leave Visual mode' : 'cancel / clear search highlight' }); mode = 'normal'; i++; continue; }
      let j = i + 1;
      let r = NEED;
      for (; j <= toks.length; j++) { r = parseCmd(toks.slice(i, j), mode === 'visual', ctx); if (!r.need) break; }
      if (r.need) { rows.push({ keys: keyStr(toks.slice(i)), desc: 'incomplete command — waiting for more keys' }); break; }
      if (r.bad) { rows.push({ keys: showKey(toks[i]), desc: 'not a command here' }); i++; continue; }
      rows.push({ keys: keyStr(toks.slice(i, j)).replace(/^ /, '<Space>'), desc: describe(r) });
      const a = r.action;
      if (r.op === 'c' || ['i', 'a', 'I', 'A', 'gI', 'o', 'O', 'C', 'R', 'gco', 'gcO'].includes(a) || (mode === 'visual' && (a === 'c' || a === 'I' || a === 'A'))) mode = 'insert';
      else if (a === 'v' || a === 'V' || a === '<C-v>' || a === 'gv') mode = mode === 'visual' && !r.obj ? 'normal' : 'visual';
      else if (mode === 'visual' && a && !['o', 'O', '<A-j>', '<A-k>', '>', '<'].includes(a)) mode = 'normal';
      i = j;
    }
    return rows;
  }

  // which-key: what can follow the keys typed so far.
  function whichKey(ed) {
    const p = ed.pend;
    if (!p.length || ed.mode === 'insert' || ed.mode === 'cmdline' || ed.mode === 'flash') return null;
    const visual = !!ed.vis;
    let i = 0;
    if (p[0] === '"') { if (p.length === 1) return { title: 'Registers', rows: regRows(ed) }; i = 2; }
    while (i < p.length && /^\d$/.test(p[i])) i++;
    const rest = p.slice(i);
    if (!rest.length) return null;
    const k = rest[0];
    if (k === ' ') {
      const pre = keyStr(rest.slice(1));
      const rows = [];
      const seen = new Set();
      Object.keys(LEADER).filter((x) => x.startsWith(pre) && x !== pre).forEach((x) => {
        const tail = x.slice(pre.length);
        const nextKey = tail.startsWith('<Tab>') ? '<Tab>' : tail[0];
        const grp = pre + nextKey;
        if (LEADER_GROUPS[grp] && !LEADER[grp]) { if (!seen.has(grp)) { seen.add(grp); rows.push([showKey(nextKey), '+' + LEADER_GROUPS[grp], true]); } return; }
        if (tail === nextKey) rows.push([showKey(nextKey), LEADER[x]]);
      });
      return { title: pre ? `<leader>${pre}` : '<leader>', rows };
    }
    const lastTok = rest[rest.length - 1];
    const head = rest.slice(0, -1).join('').replace(/\d+$/, '');
    if ((lastTok === 'i' || lastTok === 'a') && ((visual && rest.length === 1) || OPS.has(head))) {
      return { title: lastTok === 'i' ? 'inside' : 'around', rows: Object.entries(OBJDOCS).filter(([x]) => !')]}>'.includes(x)).map(([x, d]) => [x, d]) };
    }
    const opKey = OPS.has(k) ? k : rest.length >= 2 && OPS.has(k + rest[1]) ? k + rest[1] : null;
    if (opKey && !visual && rest.length === opKey.length) {
      const rows = [[opKey[opKey.length - 1], `${OPDOCS[opKey]} whole line`], ['i', '+inside (text object)', true], ['a', '+around (text object)', true]];
      ['w', 'b', 'e', '$', '0', '^', 'j', 'k', 'G', 'gg', 'f', 't', '}', '%', '/'].forEach((x) => rows.push([x, MOTIONS[x]]));
      return { title: `${OPDOCS[opKey]} — operator pending`, rows };
    }
    if (rest.length === 1 && 'gz[]'.includes(k)) {
      const all = { ...MOTIONS, ...ACTDOCS, ...OPDOCS };
      return { title: k, rows: Object.keys(all).filter((x) => x.length === 2 && x[0] === k).map((x) => [x[1], all[x]]) };
    }
    if (rest.length === 1 && (k === '@' || k === 'q')) return { title: k === '@' ? 'play macro' : 'record macro into', rows: regRows(ed) };
    if (rest.length === 1 && (k === "'" || k === '`')) return { title: 'marks', rows: Object.keys(ed.marks).sort().map((x) => { const pos = ed.markPos(x); return [x, pos ? `line ${pos.l + 1}: ${ed.lines[pos.l].trim()}` : '(gone)']; }) };
    return null;
  }
  function regRows(ed) {
    return ['"', '0', '1', '-', ...'abcdefghijklmnopqrstuvwxyz'].map((k) => [k, ed.getReg(k)]).filter(([, v]) => v).map(([k, v]) => [k, v.text.replace(/\n/g, '⏎').slice(0, 40)]);
  }

  window.Vim = {
    create: (o) => new Editor(o),
    parseKeys, keyStr, explain, whichKey, describeEx,
    keyCount: (s) => parseKeys(s).length,
    MOTIONS, OPDOCS, OBJDOCS, ACTDOCS, INSDOCS, LIMITS, LEADER, LEADER_GROUPS,
  };
})();
