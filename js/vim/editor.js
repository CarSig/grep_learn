// Editor pane for js/vim/vim.js, drawn like a stock LazyVim (tokyonight moon): relative numbers, cursorline,
// indent guides, lualine (mode, pending keys, recording), noice cmdline popup and messages, which-key (helix preset),
// flash labels, yank highlight, notifications. Also registers `nvim` in the shell and its Reference page.
// Exposes window.EditorUI.
(function () {
  'use strict';

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ROWS = 18;
  const ROWS_BIG = 32;
  const SCROLLOFF = 4;

  let root = null;
  let E = null;
  let start = null; // options of the loaded buffer
  let listener = null; // (editor, {keys, typed}) after each key typed by hand
  let keys = 0;
  let typed = [];
  let playing = null;
  let wkTimer = null;
  let wkOpen = false;
  let top = 0;
  let big = false;
  let redrawTimer = null;

  // ---------- syntax (treesitter-ish colours, regex based) ----------
  const KW = {
    python: 'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield',
    js: 'as async await break case catch class const continue default delete do else export extends false finally for from function if import in instanceof interface let new null of return static super switch this throw true try type typeof undefined var void while yield',
    lua: 'and break do else elseif end false for function goto if in local nil not or repeat return then true until while',
    sh: 'if then else elif fi for while do done case esac in function return export local echo',
  };
  const KWSET = Object.fromEntries(Object.entries(KW).map(([k, v]) => [k, new Set(v.split(' '))]));
  const FAMILY = { python: 'python', javascript: 'js', typescript: 'js', typescriptreact: 'js', javascriptreact: 'js', lua: 'lua', sh: 'sh', yaml: 'sh', conf: 'sh' };
  const COMMENT_RE = { python: '#', sh: '#', yaml: '#', conf: '#', javascript: '\\/\\/', typescript: '\\/\\/', typescriptreact: '\\/\\/', javascriptreact: '\\/\\/', lua: '--', css: '\\/\\*', json: '\\/\\/' };

  function syntax(line, ft) {
    const out = new Array(line.length).fill('');
    const paint = (a, b, c) => { for (let i = a; i < b; i++) out[i] = c; };
    if (ft === 'markdown') {
      if (/^#{1,6}\s/.test(line)) paint(0, line.length, 'sy-title');
      else if (/^\s*([-*+]|\d+\.)\s/.test(line)) paint(0, /^\s*([-*+]|\d+\.)/.exec(line)[0].length, 'sy-punct');
      line.replace(/`[^`]*`/g, (m, i) => paint(i, i + m.length, 'sy-str'));
      return out;
    }
    if (ft === 'text' || ft === 'csv') return out;
    const fam = FAMILY[ft];
    const cm = COMMENT_RE[ft];
    const parts = [cm ? `(${cm}.*$)` : '(?!)', '("(?:\\\\.|[^"\\\\])*"?|\'(?:\\\\.|[^\'\\\\])*\'?|`(?:\\\\.|[^`\\\\])*`?)', '(\\b\\d+(?:\\.\\d+)?\\b)', '(@[\\w.]+)', '(<\\/?[A-Za-z][\\w-]*|\\/?>)', '([A-Za-z_$][\\w$]*)'];
    const re = new RegExp(parts.join('|'), 'g');
    let m;
    let prevWord = '';
    while ((m = re.exec(line))) {
      const a = m.index;
      const b = a + m[0].length;
      if (m[1]) { paint(a, b, /\b(TODO|FIXME|HACK|NOTE|BUG)\b/.test(m[1]) ? 'sy-todo' : 'sy-comment'); break; }
      if (m[2]) paint(a, b, 'sy-str');
      else if (m[3]) paint(a, b, 'sy-num');
      else if (m[4]) paint(a, b, fam === 'python' ? 'sy-deco' : '');
      else if (m[5]) paint(a, b, ft === 'html' || /react/.test(ft) ? 'sy-tag' : '');
      else if (m[6]) {
        const w = m[6];
        const set = KWSET[fam];
        if (set && set.has(w)) paint(a, b, /^(True|False|None|true|false|null|nil|undefined)$/.test(w) ? 'sy-const' : 'sy-kw');
        else if (/^(def|function|class)$/.test(prevWord)) paint(a, b, prevWord === 'class' ? 'sy-type' : 'sy-fn');
        else if (line[b] === '(') paint(a, b, 'sy-fn');
        else if (/^[A-Z][a-z]/.test(w)) paint(a, b, 'sy-type');
        else if (/^(self|this)$/.test(w)) paint(a, b, 'sy-self');
        else if (ft === 'html' && line[b] === '=') paint(a, b, 'sy-attr');
        prevWord = w;
        continue;
      }
      prevWord = '';
    }
    if (ft === 'css') line.replace(/^\s*([\w-]+)\s*:/, (x, p) => { const i = line.indexOf(p); paint(i, i + p.length, 'sy-attr'); return x; });
    return out;
  }

  // ---------- keys ----------
  const NAMED = {
    Escape: '<Esc>', Enter: '<CR>', Backspace: '<BS>', Tab: '<Tab>', Delete: '<Del>', ArrowLeft: '<Left>', ArrowRight: '<Right>',
    ArrowUp: '<Up>', ArrowDown: '<Down>', Home: '<Home>', End: '<End>',
  };
  function tokenOf(e) {
    if (e.metaKey || e.isComposing || e.key === 'F1') return null;
    const k = e.key;
    if (NAMED[k]) return NAMED[k];
    if (e.ctrlKey && !e.altKey) {
      if (k === '[') return '<Esc>';
      if (/^[a-z]$/i.test(k)) return `<C-${k.toLowerCase()}>`;
      if (k === '/') return '<C-/>';
      return null;
    }
    // Alt types [ ] { } | @ … on many layouts: only Alt-j / Alt-k are LazyVim keys.
    if (e.altKey && (e.code === 'KeyJ' || e.code === 'KeyK')) return `<A-${e.code === 'KeyJ' ? 'j' : 'k'}>`;
    if (k.length === 1) return k;
    return null;
  }

  // ---------- rendering ----------
  const MODE = { normal: 'NORMAL', insert: 'INSERT', visual: 'VISUAL', cmdline: 'COMMAND', flash: 'NORMAL' };
  const modeName = () => {
    if (E.mode === 'visual') return { v: 'VISUAL', V: 'V-LINE', '<C-v>': 'V-BLOCK' }[E.vis.kind];
    if (E.mode === 'insert' && E.ins && E.ins.replace) return 'REPLACE';
    if (E.mode === 'normal' && E.oneShot) return '(INSERT)';
    if (E.mode === 'normal' && E.pend.length && /^(\d*)(d|c|y|>|<|g[~uUc]|=)\d*$/.test(E.pend.join(''))) return 'O-PENDING';
    return MODE[E.mode];
  };
  const modeClass = () => ({ REPLACE: 'replace', '(INSERT)': 'insert', INSERT: 'insert', VISUAL: 'visual', 'V-LINE': 'visual', 'V-BLOCK': 'visual', COMMAND: 'command', 'O-PENDING': 'normal' }[modeName()] || 'normal');

  function visSpan(l, n) {
    if (!E.vis) return null;
    const a = E.vis.anchor;
    const b = E.cur;
    const [s, e] = a.l < b.l || (a.l === b.l && a.c <= b.c) ? [a, b] : [b, a];
    if (l < s.l || l > e.l) return null;
    if (E.vis.kind === 'V') return [0, n, true];
    if (E.vis.kind === '<C-v>') {
      const c1 = Math.min(a.c, b.c);
      const c2 = E.want === Infinity ? n - 1 : Math.max(a.c, b.c);
      return [c1, c2 + 1, false];
    }
    const from = l === s.l ? s.c : 0;
    const to = l === e.l ? e.c + 1 : n;
    return [from, to, l < e.l || (l === e.l && E.want === Infinity)];
  }

  function guides(l) {
    const L = E.lines;
    let ind;
    if (/\S/.test(L[l])) ind = /^ */.exec(L[l])[0].length;
    else {
      let p = l - 1;
      let q = l + 1;
      while (p >= 0 && !/\S/.test(L[p])) p--;
      while (q < L.length && !/\S/.test(L[q])) q++;
      const ip = p >= 0 ? /^ */.exec(L[p])[0].length : 0;
      const iq = q < L.length ? /^ */.exec(L[q])[0].length : 0;
      ind = Math.min(ip, iq);
    }
    const cols = [];
    for (let c = E.sw; c < ind; c += E.sw) cols.push(c);
    return cols;
  }

  function lineHtml(l, hl) {
    const text = E.lines[l];
    const n = text.length;
    const fg = syntax(text, E.ft);
    const bg = new Array(n + 1).fill('');
    const chars = [...text, ' '];
    const label = {};
    guides(l).forEach((c) => { if (c < n ? text[c] === ' ' : true) { if (c >= n) { while (chars.length <= c) chars.splice(chars.length - 1, 0, ' '); } chars[c] = '│'; fg[c] = 'ig'; } });
    hl.filter((m) => m.l === l).forEach((m) => { for (let i = m.c; i < m.c + Math.max(1, m.len); i++) bg[i] = m.cur ? 'cursearch' : 'srch'; });
    const vs = visSpan(l, n);
    if (vs) { for (let i = vs[0]; i < Math.min(vs[1], n); i++) bg[i] = 'vis'; if (vs[2]) bg[n] = 'vis'; }
    const y = E.yanked;
    if (y && Date.now() - y.t < 300) {
      if (y.l1 != null && !y.block && l >= y.l1 && l <= y.l2) for (let i = 0; i < n; i++) bg[i] = 'yank';
      if (y.block && l >= y.l1 && l <= y.l2) for (let i = y.c1; i <= Math.min(n - 1, y.c2); i++) bg[i] = 'yank';
      if (y.s) {
        const a = l === y.s.l ? y.s.c : l > y.s.l ? 0 : Infinity;
        const b = l === y.e.l ? y.e.c : l < y.e.l ? n : -1;
        for (let i = a; i < b; i++) bg[i] = 'yank';
      }
    }
    if (E.mode === 'flash' && E.flash.pat) {
      for (let i = 0; i < n; i++) if (fg[i] !== 'ig') fg[i] = 'fl-dim';
      E.flash.list.filter((m) => m.l === l).forEach((m) => {
        for (let i = m.c; i < m.c + m.len; i++) bg[i] = 'fl-match';
        if (m.label) label[m.c + m.len] = m.label;
      });
    }
    const curHere = E.cur.l === l && E.mode !== 'cmdline';
    const cc = E.cur.c;
    let html = '';
    const max = Math.max(chars.length, ...Object.keys(label).map((k) => +k + 1));
    while (chars.length < max) chars.push(' ');
    for (let i = 0; i < chars.length; i++) {
      if (i === chars.length - 1 && i >= n && !(curHere && cc >= n) && !label[i] && bg[i] !== 'vis') break;
      const cl = [];
      if (fg[i]) cl.push(fg[i]);
      if (bg[i]) cl.push(bg[i]);
      let ch = chars[i];
      if (label[i]) { cl.push('fl-label'); ch = label[i]; }
      if (curHere && i === cc) cl.push(E.mode !== 'insert' ? 'cur' : E.ins && E.ins.replace ? 'cur-under' : 'cur-bar');
      html += cl.length ? `<span class="${cl.join(' ')}">${esc(ch)}</span>` : esc(ch);
    }
    return html;
  }

  function scroll() {
    const rows = big ? ROWS_BIG : ROWS;
    const l = E.cur.l;
    if (l < top + SCROLLOFF) top = Math.max(0, l - SCROLLOFF);
    if (l > top + rows - 1 - SCROLLOFF) top = Math.min(Math.max(0, E.lines.length - rows), l - rows + 1 + SCROLLOFF);
    top = Math.max(0, Math.min(top, Math.max(0, E.lines.length - rows)));
    return rows;
  }

  function searchHl() {
    let pat = null;
    let ic = null;
    if (E.mode === 'cmdline' && (E.cmd.type === '/' || E.cmd.type === '?') && E.cmd.text) pat = E.cmd.text;
    else if (E.hls && E.lastSearch) { pat = E.lastSearch.pat; ic = E.lastSearch.ic; }
    if (!pat) return [];
    const saved = [E.msg, E.msgErr, E.msgLines];
    const ms = E.matches(pat, ic) || [];
    [E.msg, E.msgErr, E.msgLines] = saved;
    const at = E.mode === 'cmdline' ? null : ms.find((m) => m.l === E.cur.l && m.c === E.cur.c);
    if (at) at.cur = true;
    if (E.mode === 'cmdline' && ms.length) {
      const fwd = E.cmd.type === '/';
      const p = E.cur;
      const after = (m) => m.l > p.l || (m.l === p.l && m.c > p.c);
      const hit = fwd ? ms.find(after) || ms[0] : [...ms].reverse().find((m) => !after(m) && !(m.l === p.l && m.c === p.c)) || ms[ms.length - 1];
      hit.cur = true;
    }
    return ms;
  }

  function render() {
    if (!root || !E) return;
    const rows = scroll();
    const hl = searchHl();
    const width = Math.max(3, String(E.lines.length).length + 1);
    let buf = '';
    for (let l = top; l < Math.min(E.lines.length, top + rows); l++) {
      const cur = l === E.cur.l;
      const num = !E.opts.number && !E.opts.relativenumber ? '' : E.opts.relativenumber && !cur ? String(Math.abs(l - E.cur.l)) : String(l + 1);
      buf += `<div class="nv-row${cur ? ' cl' : ''}"><span class="nv-ln${cur ? ' cur' : ''}" style="width:${width + 1}ch">${num}</span><span class="nv-txt">${lineHtml(l, hl)}</span></div>`;
    }
    for (let k = Math.min(E.lines.length, top + rows) - top; k < rows; k++) buf += '<div class="nv-row"><span class="nv-ln"></span><span class="nv-txt"> </span></div>';
    root.querySelector('.nv-buf').innerHTML = buf;
    root.querySelector('.nv-buf').classList.toggle('dimmed', E.mode === 'flash' && !!E.flash.pat);

    const mn = modeName();
    const pct = E.lines.length <= rows ? 'All' : top === 0 ? 'Top' : top + rows >= E.lines.length ? 'Bot' : `${Math.round((100 * top) / (E.lines.length - rows))}%`;
    const pending = E.pend.length ? Vim.keyStr(E.pend).replace(/ /g, '<Space>') : '';
    const now = new Date();
    root.querySelector('.nv-status').innerHTML = `
      <span class="ll-a m-${modeClass()}">${mn}</span>
      <span class="ll-b"> main</span>
      <span class="ll-c">${esc(E.file)}${E.modified ? ' <span class="mod">●</span>' : ''}</span>
      <span class="ll-x">${E.rec ? `<span class="rec">recording @${esc(E.rec)}</span>` : ''}${pending ? `<span class="showcmd">${esc(pending)}</span>` : ''}${E.mode === 'flash' ? '<span class="showcmd">⚡ flash</span>' : ''}</span>
      <span class="ll-ft">${esc(E.ft)}</span>
      <span class="ll-y">${pct} ${E.cur.l + 1}:${E.cur.c + 1}</span>
      <span class="ll-z m-${modeClass()}"> ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}</span>`;

    const cmdEl = root.querySelector('.nv-cmd');
    if (E.mode === 'cmdline') {
      const C = E.cmd;
      const title = C.type === ':' ? ' Cmdline' : C.type === '/' ? ' Search ↓' : ' Search ↑';
      cmdEl.innerHTML = `<div class="nv-cmd-title">${title}</div><div class="nv-cmd-line"><span class="nv-cmd-icon">${C.type === ':' ? '' : ''}</span>${C.type === ':' ? '' : esc(C.type)}${esc(C.text)}<span class="cur"> </span></div>`;
      cmdEl.hidden = false;
    } else cmdEl.hidden = true;

    const msgEl = root.querySelector('.nv-msg');
    const listEl = root.querySelector('.nv-msglist');
    if (E.msgLines) {
      listEl.innerHTML = `<div class="nv-cmd-title">${esc(E.msg)}</div><pre>${esc(E.msgLines.join('\n'))}</pre>`;
      listEl.hidden = false;
      msgEl.textContent = '';
    } else {
      listEl.hidden = true;
      msgEl.textContent = E.mode === 'insert' || E.msgErr ? '' : E.msg;
    }

    const notes = E.notes.filter((x) => Date.now() - x.t < 4000);
    if (E.msgErr && E.msg && !notes.some((x) => x.text === E.msg)) { E.notes.push({ title: 'Error', text: E.msg, level: 'error', t: Date.now() }); notes.push(E.notes[E.notes.length - 1]); }
    root.querySelector('.nv-notes').innerHTML = notes.slice(-3).map((x) => `<div class="nv-note ${x.level}"><b>${esc(x.title)}</b><div>${esc(x.text)}</div></div>`).join('');
    if (notes.length || (E.yanked && Date.now() - E.yanked.t < 300)) { clearTimeout(redrawTimer); redrawTimer = setTimeout(render, notes.length ? 1000 : 320); }

    renderWhichKey();
    const kc = root.querySelector('.nv-keys');
    if (kc) kc.textContent = playing ? '▶ playing…' : `${keys} key${keys === 1 ? '' : 's'}`;
  }

  function renderWhichKey() {
    const el = root.querySelector('.nv-wk');
    clearTimeout(wkTimer);
    const wk = E && Vim.whichKey(E);
    if (!wk || !wk.rows.length) { el.hidden = true; wkOpen = false; return; }
    const draw = () => {
      el.innerHTML = `<div class="nv-cmd-title">${esc(wk.title)}</div>${wk.rows.slice(0, 22).map(([k, d, grp]) => `<div class="wk-row"><span class="wk-key">${esc(k)}</span><span class="wk-arrow">→</span><span class="${grp ? 'wk-grp' : ''}">${esc(d)}</span></div>`).join('')}${wk.rows.length > 22 ? `<div class="dim">… ${wk.rows.length - 22} more</div>` : ''}`;
      el.hidden = false;
      wkOpen = true;
    };
    if (wkOpen || playing) draw(); else wkTimer = setTimeout(draw, 300);
  }

  // ---------- control ----------
  function mount(el) {
    root = el;
    root.innerHTML = `
      <div class="nv-bar"><span class="nv-title">Neovim <span class="dim">· LazyVim</span></span><span class="nv-keys"></span>
        <button class="term-btn" data-nv="reset" type="button" title="Start this buffer over">Reset</button>
        <button class="term-btn" data-nv="big" type="button">Expand ⤢</button></div>
      <div class="nv-screen" tabindex="0" aria-label="Neovim editor: click and type">
        <div class="nv-buf"></div>
        <div class="nv-status"></div>
        <div class="nv-msg"></div>
        <div class="nv-cmd" hidden></div>
        <div class="nv-msglist" hidden></div>
        <div class="nv-wk" hidden></div>
        <div class="nv-notes"></div>
        <div class="nv-blur">Click here to type in Neovim</div>
      </div>`;
    const screen = root.querySelector('.nv-screen');
    screen.addEventListener('keydown', (e) => {
      const t = tokenOf(e);
      if (!t || !E) return;
      e.preventDefault();
      e.stopPropagation();
      if (playing) stop();
      E.key(t);
      keys++;
      typed.push(t);
      if (typed.length > 200) typed.shift();
      render();
      if (listener) listener(E, { keys, typed });
    });
    screen.addEventListener('mousedown', (e) => { e.preventDefault(); screen.focus({ preventScroll: true }); });
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-nv]');
      if (!b) return;
      if (b.dataset.nv === 'reset') { reset(); focus(); }
      if (b.dataset.nv === 'big') { big = !big; b.textContent = big ? 'Collapse ⤡' : 'Expand ⤢'; render(); focus(); }
    });
  }

  function load(o, onKey) {
    stop();
    start = o;
    listener = onKey || null;
    E = Vim.create(o);
    keys = 0;
    typed = [];
    top = 0;
    render();
  }
  function reset() { load(start, listener); }
  function stop() { if (playing) clearTimeout(playing); playing = null; }
  // Animate keys on the current buffer (not counted, not checked).
  function play(str, done, delay) {
    stop();
    const toks = Vim.parseKeys(str);
    let i = 0;
    const step = () => {
      if (i >= toks.length) { playing = null; render(); if (done) done(); return; }
      E.key(toks[i++]);
      render();
      playing = setTimeout(step, delay || 140);
    };
    playing = setTimeout(step, 0);
  }
  function focus() { if (root) root.querySelector('.nv-screen').focus({ preventScroll: true }); }

  window.EditorUI = { mount, load, reset, play, focus, editor: () => E, typed: () => typed.slice(), keys: () => keys };

  // ---------- shell + reference ----------
  Shell.register('nvim', (args) => ({ out: Shell.txt([`nvim${args.length ? ' ' + args.join(' ') : ''}: the editor lives in the Neovim tab of this trainer (top bar).`]), err: [], status: 0 }));
  const rows = (obj, filter) => Object.entries(obj).filter(([k]) => !filter || filter(k)).map(([f, d]) => ({ f: f === ' ' ? '<Space>' : f, d: esc(d) }));
  Shell.doc('nvim', {
    group: 'Editor', synopsis: 'nvim [FILE…]', summary: 'Neovim, here with your LazyVim defaults: modal editing — Normal mode for commands, Insert mode for typing.',
    flags: [],
    subcommands: [
      { name: 'motions', d: 'Move the cursor. After an operator, they say how far it reaches. A count repeats: <code>3w</code>.', flags: rows(Vim.MOTIONS) },
      { name: 'operators', d: 'Operator + motion or text object: <code>dw</code>, <code>ci"</code>, <code>yap</code>. Doubled = whole line: <code>dd</code>, <code>yy</code>, <code>gcc</code>.', flags: rows(Vim.OPDOCS) },
      { name: 'text-objects', d: '<code>i</code> = inside, <code>a</code> = around, after an operator or in Visual mode: <code>diw</code>, <code>ca(</code>, <code>vif</code>. LazyVim adds mini.ai objects.', flags: rows(Vim.OBJDOCS, (k) => !')]}>'.includes(k)) },
      { name: 'modes', d: 'Which mode you are in shows bottom left (lualine) and in the cursor shape.', flags: [
        { f: 'NORMAL', d: 'Commands. Blue. Reach it from anywhere with <code>&lt;Esc&gt;</code>.' },
        { f: 'INSERT', d: 'Typing text. Green, thin cursor. <code>i a I A o O c s</code>…' },
        { f: 'REPLACE', d: 'Typing overwrites; <code>&lt;BS&gt;</code> brings the old text back. Red, underline cursor. <code>R</code>.' },
        { f: 'VISUAL / V-LINE / V-BLOCK', d: 'Selecting. Purple. <code>v V &lt;C-v&gt;</code>.' },
        { f: 'O-PENDING', d: 'Operator-pending: after <code>d c y &gt; gc</code>…, waiting for a motion or text object.' },
        { f: 'COMMAND', d: 'Command line after <code>: / ?</code>. Yellow; noice shows it as a popup.' },
        { f: '(INSERT)', d: 'Insert-Normal: one command after <code>&lt;C-o&gt;</code> in Insert mode.' },
        { f: 'TERMINAL', d: 'Typing into a terminal buffer (<code>&lt;C-/&gt;</code> in LazyVim); <code>&lt;C-\\&gt;&lt;C-n&gt;</code> leaves it.', real: true },
      ] },
      { name: 'actions', d: 'Single commands in Normal mode.', flags: rows(Vim.ACTDOCS) },
      { name: 'insert-keys', d: 'Keys that work while typing, in Insert or Replace mode.', flags: rows(Vim.INSDOCS) },
      { name: 'command-line', d: '<code>:</code> commands. Ranges: <code>%</code> whole file, <code>5,9</code>, <code>.,+3</code>, <code>\'&lt;,\'&gt;</code> selection.', flags: [
        { f: ':w', d: 'Write (save). LazyVim: <code>&lt;C-s&gt;</code>.' }, { f: ':q / :q! / :wq', d: 'Quit / quit discarding changes / save and quit.' },
        { f: ':s/old/new/g', d: 'Substitute on this line; <code>%s</code> whole file; flags <code>g</code> all per line, <code>i</code> ignore case, <code>n</code> count only.' },
        { f: ':g/pat/d', d: 'Run a command on every matching line (<code>:v</code> = non-matching).' }, { f: ':g/pat/normal A;', d: 'Type Normal-mode keys on every matching line.' },
        { f: ':m N / :t N', d: 'Move / copy lines below line N (<code>0</code> = top).' }, { f: ':sort [u n i]', d: 'Sort lines: unique, numeric, ignore case; <code>:sort!</code> reverse.' },
        { f: ':N', d: 'Go to line N.' }, { f: ':noh', d: 'Clear search highlight (LazyVim: <code>&lt;Esc&gt;</code>).' }, { f: ':reg', d: 'Show registers.' }, { f: ':e!', d: 'Throw away unsaved changes.' },
      ] },
      { name: 'leader', d: 'LazyVim <code>&lt;leader&gt;</code> = <code>&lt;Space&gt;</code>. Press it and wait: which-key lists what follows. Opens pickers and tools (not simulated here).', flags: rows(Vim.LEADER) },
      { name: 'not-simulated', d: 'What this trainer\'s editor leaves out. All of it works in your real Neovim.', flags: Vim.LIMITS.map(([f, d]) => ({ f, d: esc(d), real: true })) },
    ],
    recipes: [],
    seeAlso: ['grep', 'git'],
    notes: [
      'Grammar: <code>[count] operator [count] motion</code> — <code>d2w</code> = "delete two words". Repeat the last change with <code>.</code>.',
      'Your config: LazyVim with the telescope, python and typescript extras, lazygit.nvim on <code>&lt;leader&gt;gg</code>, tokyonight.',
    ],
  });
})();
