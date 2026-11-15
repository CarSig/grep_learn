// Tiny shell over window.MOCK_FILES: tokenizer, quotes, pipes, globs, brace expansion, mutable files.
// Commands live in js/commands/ and register themselves. Exposes window.Shell.
(function () {
  'use strict';

  const { globToRe } = window.Regex;

  // FILES is mutable (git restore, checkout, …); FILE_LIST and DIRS are updated in place.
  const FILES = window.MOCK_FILES;
  const FILES_ORIG = { ...FILES };
  const FILE_LIST = [];
  const DIRS = [];
  let fsVersion = 0;
  function refreshFs() {
    FILE_LIST.splice(0, FILE_LIST.length, ...Object.keys(FILES).sort());
    const s = new Set();
    FILE_LIST.forEach((f) => {
      const p = f.split('/');
      for (let i = 1; i < p.length; i++) s.add(p.slice(0, i).join('/'));
    });
    DIRS.splice(0, DIRS.length, ...[...s].sort());
    fsVersion++;
  }
  refreshFs();

  // ---------- virtual filesystem ----------
  function norm(p) {
    let s = p.replace(/\/+/g, '/').replace(/^(\.\/)+/, '');
    if (s === '.' || s === '') return '';
    s = s.replace(/\/$/, '');
    return s === '.' ? '' : s;
  }
  const isFile = (p) => Object.prototype.hasOwnProperty.call(FILES, norm(p));
  const isDir = (p) => { const n = norm(p); return n === '' || DIRS.includes(n); };
  const filesUnder = (p) => { const n = norm(p); return FILE_LIST.filter((f) => n === '' || f.startsWith(n + '/')); };
  const toLines = (c) => { const l = c.split('\n'); if (l[l.length - 1] === '') l.pop(); return l; };
  const basename = (p) => p.slice(p.lastIndexOf('/') + 1);
  const readFile = (p) => toLines(FILES[norm(p)]);
  const fileText = (p) => (isFile(p) ? FILES[norm(p)] : null);
  const writeFile = (p, content) => { FILES[norm(p)] = content; refreshFs(); };
  const removeFile = (p) => { delete FILES[norm(p)]; refreshFs(); };
  const resetFiles = () => {
    Object.keys(FILES).forEach((k) => { delete FILES[k]; });
    Object.assign(FILES, FILES_ORIG);
    refreshFs();
  };

  function children(p) {
    const n = norm(p);
    const pre = n ? n + '/' : '';
    const seen = new Map();
    FILE_LIST.forEach((f) => {
      if (!f.startsWith(pre)) return;
      const rest = f.slice(pre.length);
      const first = rest.split('/')[0];
      seen.set(first, rest.includes('/'));
    });
    return [...seen.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([name, dir]) => ({ name, dir }));
  }

  // ---------- shell tokenizer ----------
  class ShellError extends Error {}

  // Returns tokens {text, glob, quoted} and {op:'|'}.
  function tokenize(line) {
    const tokens = [];
    let cur = null;
    let i = 0;
    const push = () => { if (cur) { tokens.push(cur); cur = null; } };
    while (i < line.length) {
      const c = line[i];
      if (c === ' ' || c === '\t') { push(); i++; continue; }
      if (c === '#' && !cur) break; // shell comment
      if (c === '|') { push(); tokens.push({ op: '|' }); i++; continue; }
      if ('><;&'.includes(c)) throw new ShellError(`sh: '${c}' is not supported in this trainer — only pipes (|) work`);
      if (!cur) cur = { text: '', glob: false, quoted: false };
      if (c === "'") {
        const j = line.indexOf("'", i + 1);
        if (j < 0) throw new ShellError("sh: unterminated single quote (')");
        cur.text += line.slice(i + 1, j);
        cur.quoted = true;
        i = j + 1;
        continue;
      }
      if (c === '"') {
        let j = i + 1;
        while (j < line.length && line[j] !== '"') {
          if (line[j] === '\\' && j + 1 < line.length && '"\\$`'.includes(line[j + 1])) { cur.text += line[j + 1]; j += 2; }
          else { cur.text += line[j]; j++; }
        }
        if (j >= line.length) throw new ShellError('sh: unterminated double quote (")');
        cur.quoted = true;
        i = j + 1;
        continue;
      }
      if (c === '\\') {
        if (i + 1 < line.length) cur.text += line[i + 1];
        i += 2;
        continue;
      }
      if ('*?['.includes(c)) cur.glob = true;
      if (c === '{') cur.brace = true;
      cur.text += c;
      i++;
    }
    push();
    return tokens;
  }

  function splitPipes(tokens) {
    const segs = [[]];
    tokens.forEach((t) => { if (t.op) segs.push([]); else segs[segs.length - 1].push(t); });
    if (segs.some((s) => s.length === 0)) {
      if (segs.length === 1) return [];
      throw new ShellError("sh: syntax error near '|' — a command is missing on one side of the pipe");
    }
    return segs;
  }


  // A name starting with '.' only matches a pattern segment that starts with '.' too.
  function dotOk(pattern, path) {
    const ps = pattern.split('/');
    return path.split('/').every((seg, i) => !seg.startsWith('.') || (ps[i] || '').startsWith('.'));
  }

  function globWord(text) {
    if (!/[*?[]/.test(text)) return [text];
    const prefix = text.startsWith('./') ? './' : '';
    const body = text.slice(prefix.length);
    const re = globToRe(body, false);
    const hits = [...FILE_LIST, ...DIRS].filter((p) => re.test(p) && dotOk(body, p)).sort();
    return hits.length ? hits.map((p) => prefix + p) : [text];
  }

  // Brace expansion: a{b,c}d -> abd acd; {1..3} -> 1 2 3; {08..10} keeps zero padding.
  function expandBraces(text) {
    let depth = 0;
    let start = -1;
    for (let i = 0; i < text.length; i++) {
      if (text[i] === '{') { if (depth++ === 0) start = i; }
      else if (text[i] === '}' && depth > 0 && --depth === 0) {
        const inner = text.slice(start + 1, i);
        const pre = text.slice(0, start);
        const post = text.slice(i + 1);
        let alts = null;
        const seq = inner.match(/^(-?\d+)\.\.(-?\d+)$/) || inner.match(/^([a-zA-Z])\.\.([a-zA-Z])$/);
        if (seq) {
          const [a, b] = [seq[1], seq[2]];
          const isNum = /\d/.test(a);
          const from = isNum ? +a : a.charCodeAt(0);
          const to = isNum ? +b : b.charCodeAt(0);
          const width = isNum && (/^-?0\d/.test(a) || /^-?0\d/.test(b)) ? Math.max(a.length, b.length) : 0;
          alts = [];
          for (let n = from; from <= to ? n <= to : n >= to; n += from <= to ? 1 : -1) {
            alts.push(isNum ? String(n).padStart(width, '0') : String.fromCharCode(n));
          }
        } else {
          const parts = [];
          let d = 0;
          let last = 0;
          for (let j = 0; j < inner.length; j++) {
            if (inner[j] === '{') d++;
            else if (inner[j] === '}') d--;
            else if (inner[j] === ',' && d === 0) { parts.push(inner.slice(last, j)); last = j + 1; }
          }
          parts.push(inner.slice(last));
          if (parts.length > 1) alts = parts;
        }
        if (alts) return alts.flatMap((a) => expandBraces(pre + a + post));
        start = -1;
      }
    }
    return [text];
  }

  // Shell word expansion: braces first, then globs (only for unquoted special characters).
  function expandGlob(tok) {
    const words = tok.brace ? expandBraces(tok.text) : [tok.text];
    return tok.glob ? words.flatMap(globWord) : words;
  }

  // ---------- helpers for commands ----------
  const txt = (lines) => lines.map((t) => ({ text: t }));

  // valued: {letter: 'num' | 'key' | 'str'} options that take a value (-n 5, -n5, -t, ...).
  // A bare -NUM sets valued.n when present (head -3).
  const VALUE_RE = { num: /^\+?\d+$/, key: /^\d+(,\d+)?$/, str: /^[\s\S]+$/ };
  function parseFlags(args, cmd, allowed, valued = {}) {
    const flags = {};
    const files = [];
    const supported = () => allowed.split('').map((x) => '-' + x)
      .concat(Object.keys(valued).map((k) => `-${k} ${valued[k] === 'str' ? 'X' : 'N'}`)).join(' ');
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-' || !a.startsWith('-')) { files.push(a); continue; }
      if (/^-\d+$/.test(a) && valued.n) { flags.n = a.slice(1); continue; }
      for (let j = 1; j < a.length; j++) {
        const ch = a[j];
        if (valued[ch]) {
          const v = a.slice(j + 1) || args[++i];
          if (v == null || !VALUE_RE[valued[ch]].test(v)) {
            throw new ShellError(`${cmd}: option -${ch} needs ${valued[ch] === 'str' ? 'a value' : 'a number'}`);
          }
          flags[ch] = v;
          break;
        }
        if (!allowed.includes(ch)) throw new ShellError(`${cmd}: invalid option -- '${ch}' (supported here: ${supported()})`);
        flags[ch] = true;
      }
    }
    return { flags, files };
  }

  function readInputs(cmd, files, stdin, err) {
    if (!files.length) {
      if (stdin == null) throw new ShellError(`${cmd}: give a file name or pipe input into it, e.g. grep ERROR logs/server.log | ${cmd}`);
      return stdin;
    }
    const lines = [];
    files.forEach((f) => {
      if (isFile(f)) lines.push(...readFile(f));
      else if (isDir(f)) err.push(`${cmd}: ${f}: Is a directory`);
      else err.push(`${cmd}: ${f}: No such file or directory`);
    });
    return lines;
  }


  const COMMANDS = {};
  // Reference data per command (js/commands/*.js): read by the Help explainer and the Reference pages.
  // {group, synopsis, summary, flags: [{f, long?, arg?, name?, d, ex?, key?, real?}], subcommands?, recipes: [[cmd, desc, real?]], seeAlso: [], notes?: [html]}
  // real: true = exists in real life, not in this trainer.
  const DOCS = {};

  // ---------- pipeline ----------
  function str(l) {
    if (l.sep) return l.text;
    return (l.file != null ? l.file + l.sc : '') + (l.num != null ? l.num + l.sc : '') + l.text;
  }

  function run(line) {
    try {
      const segs = splitPipes(tokenize(line));
      if (!segs.length) return { out: [], err: [], status: 0 };
      let stdin = null;
      let res = null;
      const err = [];
      const pipeline = segs.map((seg) => seg.map((t) => t.text).join(' '));
      for (const [index, seg] of segs.entries()) {
        const name = seg[0].text;
        const fn = COMMANDS[name];
        if (!fn) {
          return { out: [], err: [...err, `sh: ${name}: command not found (available: ${Object.keys(COMMANDS).join(', ')}, clear, help)`], status: 127 };
        }
        const args = [];
        seg.slice(1).forEach((t) => args.push(...expandGlob(t)));
        res = fn(args, stdin, { pipeline, index });
        err.push(...res.err);
        stdin = res.out.map(str);
      }
      return { out: res.out, err, status: res.status };
    } catch (e) {
      if (e instanceof ShellError) return { out: [], err: [e.message], status: 2 };
      throw e;
    }
  }


  // reset(): files and every registered state (processes, git) back to the start.
  const resetHooks = [];
  const reset = () => { resetFiles(); resetHooks.forEach((fn) => fn()); };

  window.Shell = {
    run, str, tokenize, splitPipes, expandGlob, expandBraces, reset,
    isFile, isDir, readFile, children, filesUnder, basename, norm, fileText, writeFile, removeFile,
    ShellError, parseFlags, txt, readInputs,
    originalText: (p) => FILES_ORIG[p],
    fsVersion: () => fsVersion,
    onReset: (fn) => resetHooks.push(fn),
    register: (name, fn) => { COMMANDS[name] = fn; },
    has: (name) => Object.prototype.hasOwnProperty.call(COMMANDS, name),
    exec: (name, args, stdin, ctx) => COMMANDS[name](args, stdin, ctx),
    commands: () => Object.keys(COMMANDS),
    doc: (name, d) => { DOCS[name] = { name, ...d }; },
    docs: () => DOCS,
    FILE_LIST, DIRS,
  };
})();
