// git emulator over the mock files (working tree) and data/repo.js (history).
// Registers the `git` command in Shell. Exposes window.Git.
(function () {
  'use strict';

  const D = window.MOCK_REPO;
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // ---------- hashing ----------
  function cyrb53(str, seed) {
    let h1 = 0xdeadbeef ^ seed;
    let h2 = 0x41c6ce57 ^ seed;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
  }
  const sha = (s) => [1, 2, 3].map((k) => cyrb53(s, k)).join('').slice(0, 40);
  const blobId = (c) => (c == null ? '0000000' : sha('blob ' + c).slice(0, 7));
  const treeId = (t) => sha(JSON.stringify(Object.keys(t).sort().map((p) => [p, t[p]])));
  const short = (h) => h.slice(0, 7);

  // ---------- text helpers ----------
  const toLines = (c) => { if (c == null || c === '') return []; const l = c.split('\n'); if (l[l.length - 1] === '') l.pop(); return l; };
  const fromLines = (l) => (l.length ? l.join('\n') + '\n' : '');
  const T = (lines, cls) => lines.map((text) => ({ text, cls }));
  const ok = (out, status = 0) => ({ out, err: [], status });
  const fatal = (msg, status = 128) => ({ out: [], err: msg.split('\n'), status });
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  // ---------- dates ----------
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const ts = (d) => { const [y, m, dd, hh, mm] = d.split(/[- :]/).map(Number); return Date.UTC(y, m - 1, dd, hh, mm); };
  function fmtDate(d, mode) {
    const t = new Date(ts(d));
    if (mode === 'short') return d.slice(0, 10);
    if (mode === 'iso') return `${d}:00 +0200`;
    if (mode === 'relative') {
      const days = Math.round((ts(D.now) - ts(d)) / 864e5);
      return days <= 0 ? 'today' : days < 14 ? `${plural(days, 'day')} ago` : `${plural(Math.round(days / 7), 'week')} ago`;
    }
    return `${DAYS[t.getUTCDay()]} ${MONTHS[t.getUTCMonth()]} ${t.getUTCDate()} ${d.slice(11)}:00 ${t.getUTCFullYear()} +0200`;
  }

  // ---------- line diff ----------
  // ops: [['=', line], ['-', line], ['+', line]] turning a into b (LCS).
  function diffOps(a, b) {
    let pre = 0;
    while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
    let suf = 0;
    while (suf < a.length - pre && suf < b.length - pre && a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++;
    const A = a.slice(pre, a.length - suf);
    const B = b.slice(pre, b.length - suf);
    const n = A.length;
    const m = B.length;
    const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const ops = a.slice(0, pre).map((x) => ['=', x]);
    let i = 0;
    let j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && A[i] === B[j]) { ops.push(['=', A[i]]); i++; j++; }
      else if (i < n && (j >= m || L[i + 1][j] >= L[i][j + 1])) { ops.push(['-', A[i]]); i++; }
      else { ops.push(['+', B[j]]); j++; }
    }
    return ops.concat(a.slice(a.length - suf).map((x) => ['=', x]));
  }

  // Changes a -> b as base ranges: {s, e, lines}: a[s..e) is replaced by lines.
  function chunks(a, b) {
    const out = [];
    let i = 0;
    let cur = null;
    diffOps(a, b).forEach(([op, line]) => {
      if (op === '=') { if (cur) { out.push(cur); cur = null; } i++; return; }
      if (!cur) cur = { s: i, e: i, lines: [] };
      if (op === '-') { i++; cur.e = i; } else cur.lines.push(line);
    });
    if (cur) out.push(cur);
    return out;
  }

  // Three-way merge of file contents (null = file absent). Returns {content} or {conflict: true}.
  function merge3(base, ours, theirs) {
    if (ours === theirs) return { content: ours };
    if (base === ours) return { content: theirs };
    if (base === theirs) return { content: ours };
    if (base == null || ours == null || theirs == null) return { conflict: true };
    const b = toLines(base);
    const all = [...chunks(b, toLines(ours)), ...chunks(b, toLines(theirs))].sort((x, y) => x.s - y.s || x.e - y.e);
    const res = [];
    let pos = 0;
    for (let k = 0; k < all.length; k++) {
      const c = all[k];
      const n = all[k + 1];
      if (n && n.s <= c.e) {
        if (n.s === c.s && n.e === c.e && n.lines.join('\n') === c.lines.join('\n')) { k++; } else return { conflict: true };
      }
      res.push(...b.slice(pos, c.s), ...c.lines);
      pos = c.e;
    }
    res.push(...b.slice(pos));
    return { content: fromLines(res) };
  }

  // Unified diff of one file, as output lines.
  function fileDiff(path, a, b) {
    const out = [{ text: `diff --git a/${path} b/${path}`, cls: 'g-meta' }];
    if (a == null) out.push({ text: 'new file mode 100644', cls: 'g-meta' });
    if (b == null) out.push({ text: 'deleted file mode 100644', cls: 'g-meta' });
    out.push({ text: `index ${blobId(a)}..${blobId(b)}${a != null && b != null ? ' 100644' : ''}`, cls: 'g-meta' });
    out.push({ text: a == null ? '--- /dev/null' : `--- a/${path}`, cls: 'g-meta' });
    out.push({ text: b == null ? '+++ /dev/null' : `+++ b/${path}`, cls: 'g-meta' });
    const ops = diffOps(toLines(a), toLines(b));
    const changed = ops.map((o, i) => (o[0] !== '=' ? i : -1)).filter((i) => i >= 0);
    let k = 0;
    while (k < changed.length) {
      let end = k;
      while (end + 1 < changed.length && changed[end + 1] - changed[end] <= 7) end++;
      const from = Math.max(0, changed[k] - 3);
      const to = Math.min(ops.length, changed[end] + 4);
      let oldStart = 1;
      let newStart = 1;
      for (let i = 0; i < from; i++) { if (ops[i][0] !== '+') oldStart++; if (ops[i][0] !== '-') newStart++; }
      const part = ops.slice(from, to);
      const oldLen = part.filter((o) => o[0] !== '+').length;
      const newLen = part.filter((o) => o[0] !== '-').length;
      const range = (s, l) => (l === 0 ? `${s - 1},0` : l === 1 ? `${s}` : `${s},${l}`);
      out.push({ text: `@@ -${range(oldStart, oldLen)} +${range(newStart, newLen)} @@`, cls: 'g-hunk' });
      part.forEach(([op, line]) => out.push({ text: (op === '=' ? ' ' : op) + line, cls: op === '+' ? 'g-add' : op === '-' ? 'g-del' : undefined }));
      k = end + 1;
    }
    return out;
  }

  const countChanges = (a, b) => {
    const ops = diffOps(toLines(a), toLines(b));
    return { ins: ops.filter((o) => o[0] === '+').length, del: ops.filter((o) => o[0] === '-').length };
  };

  // [{path, kind: 'A'|'M'|'D', a, b}] between two trees.
  function treeChanges(t1, t2, paths) {
    const all = [...new Set([...Object.keys(t1), ...Object.keys(t2)])].sort();
    return all.filter((p) => (!paths || paths(p)) && t1[p] !== t2[p])
      .map((p) => ({ path: p, kind: t1[p] == null ? 'A' : t2[p] == null ? 'D' : 'M', a: t1[p], b: t2[p] }));
  }

  function statLines(changes) {
    if (!changes.length) return [];
    const rows = changes.map((c) => ({ path: c.path, ...countChanges(c.a, c.b) }));
    const w = Math.max(...rows.map((r) => r.path.length));
    const nw = Math.max(...rows.map((r) => String(r.ins + r.del).length));
    const out = rows.map((r) => {
      const scale = r.ins + r.del > 50 ? 50 / (r.ins + r.del) : 1;
      const parts = [[` ${r.path.padEnd(w)} | ${String(r.ins + r.del).padStart(nw)} `], ['+'.repeat(Math.round(r.ins * scale)), 'g-add'], ['-'.repeat(Math.round(r.del * scale)), 'g-del']];
      return { text: parts.map((p) => p[0]).join(''), parts };
    });
    const ins = rows.reduce((n, r) => n + r.ins, 0);
    const del = rows.reduce((n, r) => n + r.del, 0);
    let sum = ` ${plural(rows.length, 'file')} changed`;
    if (ins || !del) sum += `, ${ins} insertion${ins === 1 ? '' : 's'}(+)`;
    if (del) sum += `, ${del} deletion${del === 1 ? '' : 's'}(-)`;
    out.push({ text: sum });
    return out;
  }

  const diffOutput = (changes, o) => {
    if (o.nameOnly) return T(changes.map((c) => c.path));
    if (o.nameStatus) return T(changes.map((c) => `${c.kind}\t${c.path}`));
    if (o.stat) return statLines(changes);
    return changes.flatMap((c) => fileDiff(c.path, c.a, c.b));
  };

  // ---------- base history ----------
  const COMMITS = new Map(); // hash -> {hash, tree, parents, who, date, msg, seq}
  const BASE = (() => {
    const ignoreRules = parseIgnore(Shell.originalText('.gitignore'));
    const orig = Shell.FILE_LIST.slice();
    const apply = (tree, c, forward) => {
      const t = { ...tree };
      (c.edit || []).forEach(([p, before, after]) => {
        const [from, to] = forward ? [before, after] : [after, before];
        if (t[p] == null || t[p].split(from).length !== 2) console.error('repo.js: edit does not apply once:', c.id, p, JSON.stringify(from));
        else t[p] = t[p].replace(from, () => to);
      });
      (c.add || []).forEach((p) => { if (forward) t[p] = Shell.originalText(p); else delete t[p]; });
      return t;
    };
    const raw = {};
    let tip = {};
    orig.forEach((p) => { if (!isIgnored(p, ignoreRules) && !D.untracked.includes(p)) tip[p] = Shell.originalText(p); });
    tip = apply(tip, D.worktree, false);
    D.main.forEach((c, i) => {
      raw[c.id] = { ...c, tree: tip, parents: [] };
      if (i > 0) raw[D.main[i - 1].id].parents.unshift(c.id);
      tip = apply(tip, c, false);
    });
    D.main.forEach((c) => { if (c.merge) raw[c.id].parents.push(c.merge); });
    D.side.forEach((s) => {
      let parent = s.from;
      s.commits.forEach((c) => {
        raw[c.id] = { ...c, tree: apply(raw[parent].tree, c, true), parents: [parent] };
        parent = c.id;
      });
    });
    const ids = {};
    let seq = 0;
    const hashOf = (id) => {
      if (ids[id]) return ids[id];
      const c = raw[id];
      const parents = c.parents.map(hashOf);
      const h = makeCommit(c.tree, parents, c.who, c.date, c.msg, ++seq);
      ids[id] = h;
      return h;
    };
    Object.keys(raw).forEach(hashOf);
    const map = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, ids[v]]));
    return { branches: map(D.branches), tags: map(D.tags), remotes: map(D.remotes) };
  })();

  function makeCommit(tree, parents, who, date, msg, seq) {
    const hash = sha(JSON.stringify([treeId(tree), parents, who, date, msg]));
    if (!COMMITS.has(hash)) COMMITS.set(hash, { hash, tree, parents, who, date, msg, seq });
    return hash;
  }
  const author = (c) => D.people[c.who];
  const subject = (c) => c.msg.split('\n')[0];

  // ---------- .gitignore ----------
  function parseIgnore(text) {
    return toLines(text || '').map((l, i) => ({ line: i + 1, pat: l.trim() })).filter((r) => r.pat && !r.pat.startsWith('#'));
  }
  // Returns the matching rule or null. 'dir/' matches that directory anywhere; a name without '/' matches any path segment.
  function isIgnored(path, rules) {
    const segs = path.split('/');
    for (const r of rules) {
      const dir = r.pat.endsWith('/');
      const p = r.pat.replace(/\/$/, '').replace(/^\//, '');
      const re = window.Regex.globToRe(p, false);
      if (p.includes('/')) {
        if (re.test(path) || (dir && path.startsWith(p + '/'))) return r;
      } else if (segs.some((s, i) => re.test(s) && (!dir || i < segs.length - 1))) return r;
    }
    return null;
  }

  // ---------- state ----------
  let S;
  function fresh() {
    S = {
      branches: { ...BASE.branches }, tags: { ...BASE.tags }, remotes: { ...BASE.remotes },
      head: { branch: D.head }, prev: null, stash: [], seq: 1000,
    };
    S.index = { ...COMMITS.get(S.branches[D.head]).tree };
  }
  fresh();
  Shell.onReset(fresh);

  const headHash = () => (S.head.branch ? S.branches[S.head.branch] : S.head.hash);
  const headCommit = () => COMMITS.get(headHash());
  const headTree = () => headCommit().tree;
  const rules = () => parseIgnore(Shell.fileText('.gitignore'));
  const wtText = (p) => Shell.fileText(p);
  // Tracked view of the worktree: every index path, with its current content (null = deleted).
  function trackedWorktree() {
    const t = {};
    Object.keys(S.index).forEach((p) => { const c = wtText(p); if (c != null) t[p] = c; });
    return t;
  }
  const untracked = () => { const r = rules(); return Shell.FILE_LIST.filter((p) => !own(S.index, p) && !isIgnored(p, r)); };
  const dirtyPaths = () => new Set([...treeChanges(headTree(), S.index), ...treeChanges(S.index, trackedWorktree())].map((c) => c.path));
  const setWt = (p, c) => { if (c == null) { if (Shell.isFile(p)) Shell.removeFile(p); } else if (wtText(p) !== c) Shell.writeFile(p, c); };

  // ---------- revisions ----------
  function resolveBase(name) {
    if (name === 'HEAD' || name === '@') return headHash();
    if (own(S.branches, name)) return S.branches[name];
    if (own(S.tags, name)) return S.tags[name];
    if (own(S.remotes, name)) return S.remotes[name];
    if (name === 'origin' || name === 'origin/HEAD') return S.remotes['origin/main'];
    if (name.startsWith('remotes/') && own(S.remotes, name.slice(8))) return S.remotes[name.slice(8)];
    if (/^stash(@\{\d+\})?$/.test(name)) return null;
    if (/^[0-9a-f]{4,40}$/.test(name)) {
      const hits = [...COMMITS.keys()].filter((h) => h.startsWith(name));
      if (hits.length === 1) return hits[0];
    }
    return null;
  }
  function resolve(rev) {
    const m = rev.match(/^(.*?)((?:[~^]\d*)*)$/);
    let h = m[1] === '' && m[2] ? null : resolveBase(m[1]);
    if (!h) return null;
    const re = /([~^])(\d*)/g;
    let s;
    while ((s = re.exec(m[2])) !== null) {
      const n = s[2] === '' ? 1 : +s[2];
      if (s[1] === '~') { for (let i = 0; i < n && h; i++) h = COMMITS.get(h).parents[0] || null; }
      else if (n > 0) h = COMMITS.get(h).parents[n - 1] || null;
      if (!h) return null;
    }
    return h;
  }
  const mustResolve = (rev) => {
    const h = resolve(rev);
    if (!h) throw new GitFatal(`fatal: ambiguous argument '${rev}': unknown revision or path not in the working tree.\nUse '--' to separate paths from revisions, like this:\n'git <command> [<revision>...] -- [<file>...]'`);
    return h;
  };
  class GitFatal extends Error {}

  function ancestors(hashes) {
    const seen = new Set();
    const stack = [...hashes];
    while (stack.length) {
      const h = stack.pop();
      if (!h || seen.has(h)) continue;
      seen.add(h);
      stack.push(...COMMITS.get(h).parents);
    }
    return seen;
  }
  const isAncestor = (a, b) => ancestors([b]).has(a);
  function mergeBase(a, b) {
    const A = ancestors([a]);
    const common = [...ancestors([b])].filter((h) => A.has(h));
    return common.find((h) => !common.some((x) => x !== h && isAncestor(h, x))) || null;
  }
  const byDate = (x, y) => ts(COMMITS.get(y).date) - ts(COMMITS.get(x).date) || COMMITS.get(y).seq - COMMITS.get(x).seq;

  // Pathspec: exact file, directory prefix, '.' = all, glob (* also crosses '/').
  function pathMatcher(specs) {
    if (!specs.length) return null;
    const tests = specs.map((raw) => {
      const s = Shell.norm(raw);
      if (s === '') return () => true;
      if (/[*?[]/.test(s)) { const re = window.Regex.globToRe(s, true); return (p) => re.test(p); }
      return (p) => p === s || p.startsWith(s + '/');
    });
    return (p) => tests.some((t) => t(p));
  }
  // A word that names a file in the worktree, the index or any commit.
  function isKnownPath(w) {
    const m = pathMatcher([w]);
    if (/[*?[]/.test(w)) return true;
    if (Shell.isFile(w) || Shell.isDir(w)) return true;
    if (Object.keys(S.index).some(m)) return true;
    return [...COMMITS.values()].some((c) => Object.keys(c.tree).some(m));
  }

  // Splits words into revisions and paths ('--' separates; otherwise revision if it resolves).
  function revsAndPaths(words) {
    const dd = words.indexOf('--');
    if (dd >= 0) return { revs: words.slice(0, dd), paths: words.slice(dd + 1) };
    const revs = [];
    const paths = [];
    words.forEach((w) => {
      const r = w.split(/\.{2,3}/);
      const isRev = w.startsWith('^') ? !!resolve(w.slice(1)) : r.every((x) => x === '' || resolve(x)) && r.some((x) => x !== '');
      if (isRev && !paths.length) revs.push(w);
      else if (isKnownPath(w)) paths.push(w);
      else mustResolve(w);
    });
    return { revs, paths };
  }

  // ---------- refs display ----------
  function decorations(h) {
    const d = [];
    if (S.head.branch && S.branches[S.head.branch] === h) d.push({ t: `HEAD -> ${S.head.branch}`, cls: 'g-head' });
    else if (!S.head.branch && S.head.hash === h) d.push({ t: 'HEAD', cls: 'g-head' });
    Object.keys(S.tags).sort().forEach((t) => { if (S.tags[t] === h) d.push({ t: `tag: ${t}`, cls: 'g-tag' }); });
    Object.keys(S.remotes).sort().forEach((r) => { if (S.remotes[r] === h) d.push({ t: r, cls: 'g-remote' }); });
    Object.keys(S.branches).sort().forEach((b) => { if (S.branches[b] === h && b !== S.head.branch) d.push({ t: b, cls: 'g-branch' }); });
    return d;
  }
  const decoText = (h) => { const d = decorations(h); return d.length ? ` (${d.map((x) => x.t).join(', ')})` : ''; };

  function placeholders(fmt, c, o) {
    const [name, email] = author(c);
    return fmt.replace(/%(H|h|an|ae|ad|ar|as|s|d|D|n|P|p|cn|ce|b|%)/g, (_, k) => ({
      H: c.hash, h: short(c.hash), an: name, ae: email, cn: name, ce: email, ad: fmtDate(c.date, o.date), ar: fmtDate(c.date, 'relative'),
      as: fmtDate(c.date, 'short'), s: subject(c), d: decoText(c.hash), D: decoText(c.hash).slice(2, -1), n: '\n',
      P: c.parents.join(' '), p: c.parents.map(short).join(' '), b: c.msg.split('\n').slice(2).join('\n'), '%': '%',
    }[k]));
  }

  // Header lines of one commit in log/show format.
  function commitHeader(c, o) {
    const deco = o.decorate ? decoText(c.hash) : '';
    if (o.format) return T(placeholders(o.format, c, o).split('\n'));
    if (o.oneline) return [{ text: `${short(c.hash)}${deco} ${subject(c)}`, parts: [[short(c.hash), 'g-hash'], [deco, 'g-deco'], [' ' + subject(c)]] }];
    const [name, email] = author(c);
    const out = [{ text: `commit ${c.hash}${deco}`, parts: [[`commit ${c.hash}`, 'g-hash'], [deco, 'g-deco']] }];
    if (c.parents.length > 1) out.push({ text: `Merge: ${c.parents.map(short).join(' ')}` });
    out.push({ text: `Author: ${name} <${email}>` }, { text: `Date:   ${fmtDate(c.date, o.date)}` }, { text: '' });
    c.msg.split('\n').forEach((l) => out.push({ text: l ? '    ' + l : '' }));
    return out;
  }

  // Diff a commit introduced (vs first parent; none for merges).
  const commitChanges = (c, paths) => (c.parents.length > 1 ? [] : treeChanges(c.parents[0] ? COMMITS.get(c.parents[0]).tree : {}, c.tree, paths));

  // ---------- option parsing ----------
  // flags: {'-x': key} booleans. valued: {'-n': key} take a value ('-n 5', '-n5', '--max-count=5'); key 'k[]' collects a list.
  // Short options combine: -sn, -am "msg".
  function parseOpts(args, flags, valued, sub) {
    const o = {};
    const rest = [];
    const set = (k, v) => { if (k.endsWith('[]')) { const key = k.slice(0, -2); o[key] = [...(o[key] || []), v]; } else o[k] = v; };
    const unknown = (a) => new GitFatal(`error: unknown option '${a.replace(/^-+/, '')}' (not supported by git ${sub} in this trainer)`);
    const need = (name) => new GitFatal(`error: option '${name.replace(/^-+/, '')}' requires a value`);
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '--') { rest.push(...args.slice(i)); break; }
      if (!a.startsWith('-') || a === '-') { rest.push(a); continue; }
      if (own(flags, a)) { o[flags[a]] = true; continue; }
      const eq = a.indexOf('=');
      const name = eq > 0 ? a.slice(0, eq) : a;
      if (own(valued, name)) {
        const v = eq > 0 ? a.slice(eq + 1) : args[++i];
        if (v == null) throw need(name);
        set(valued[name], v);
        continue;
      }
      if (/^-\d+$/.test(a) && valued['-n']) { set(valued['-n'], a.slice(1)); continue; }
      if (a.startsWith('--')) throw unknown(a);
      for (let j = 1; j < a.length; j++) {
        const f = '-' + a[j];
        if (own(flags, f)) { o[flags[f]] = true; continue; }
        if (!own(valued, f)) throw unknown(f);
        const v = a.slice(j + 1) || args[++i];
        if (v == null) throw need(f);
        set(valued[f], v);
        break;
      }
    }
    return { o, rest };
  }

  const LOG_FLAGS = {
    '--oneline': 'oneline', '--stat': 'stat', '--name-only': 'nameOnly', '--name-status': 'nameStatus', '-p': 'patch', '-u': 'patch',
    '--patch': 'patch', '--all': 'all', '--merges': 'merges', '--no-merges': 'noMerges', '--reverse': 'reverse',
    '--first-parent': 'firstParent', '-i': 'icase', '--regexp-ignore-case': 'icase', '-E': 'ere', '--extended-regexp': 'ere',
    '--decorate': 'deco', '--no-decorate': 'noDeco', '-s': 'noPatch', '--no-patch': 'noPatch', '--graph': 'graph',
  };
  const LOG_VALUED = {
    '-n': 'max', '--max-count': 'max', '--author': 'author[]', '--grep': 'grep[]', '-S': 'pickaxe', '-G': 'pickaxeRe',
    '--since': 'since', '--after': 'since', '--until': 'until', '--before': 'until', '--format': 'format', '--pretty': 'format', '--date': 'date',
  };

  function fmtOpts(o, ctx) {
    let format = o.format;
    if (format === 'oneline') { format = null; o.oneline = true; o.fullHash = true; }
    else if (format === 'short' || format === 'medium' || format === 'full') format = null;
    else if (format) format = format.replace(/^(format|tformat):/, '');
    const piped = ctx && ctx.pipeline && ctx.index < ctx.pipeline.length - 1;
    return { ...o, format, decorate: o.deco || (!o.noDeco && !piped && !format) };
  }

  function selectCommits(o, revs, paths) {
    let include = [];
    const exclude = [];
    if (o.all) include.push(...Object.values(S.branches), ...Object.values(S.remotes), ...Object.values(S.tags), headHash());
    revs.forEach((r) => {
      if (r.startsWith('^')) { exclude.push(mustResolve(r.slice(1))); return; }
      const sym = r.split('...');
      if (sym.length === 2) {
        const a = mustResolve(sym[0] || 'HEAD');
        const b = mustResolve(sym[1] || 'HEAD');
        include.push(a, b);
        const base = mergeBase(a, b);
        if (base) exclude.push(base);
        return;
      }
      const rng = r.split('..');
      if (rng.length === 2) { exclude.push(mustResolve(rng[0] || 'HEAD')); include.push(mustResolve(rng[1] || 'HEAD')); return; }
      include.push(mustResolve(r));
    });
    if (!include.length) include = [headHash()];
    const ex = ancestors(exclude);
    let list;
    if (o.firstParent) {
      list = [];
      include.forEach((h) => { for (let x = h; x && !ex.has(x); x = COMMITS.get(x).parents[0]) if (!list.includes(x)) list.push(x); });
      list.sort(byDate);
    } else list = [...ancestors(include)].filter((h) => !ex.has(h)).sort(byDate);
    let cs = list.map((h) => COMMITS.get(h));
    const pm = pathMatcher(paths);
    const re = (src) => {
      try { return new RegExp(window.Regex.posixToJs(src, !!o.ere), o.icase ? 'i' : ''); } catch (e) { throw new GitFatal(`fatal: invalid regular expression: ${src}`); }
    };
    if (pm) {
      cs = cs.filter((c) => {
        if (!c.parents.length) return Object.keys(c.tree).some(pm);
        return c.parents.every((p) => treeChanges(COMMITS.get(p).tree, c.tree, pm).length);
      });
    }
    if (o.merges) cs = cs.filter((c) => c.parents.length > 1);
    if (o.noMerges) cs = cs.filter((c) => c.parents.length < 2);
    if (o.author) { const rs = o.author.map(re); cs = cs.filter((c) => rs.some((r) => r.test(`${author(c)[0]} <${author(c)[1]}>`))); }
    if (o.grep) { const rs = o.grep.map(re); cs = cs.filter((c) => rs.some((r) => r.test(c.msg))); }
    if (o.since) cs = cs.filter((c) => c.date.slice(0, 10) >= o.since.slice(0, 10));
    if (o.until) cs = cs.filter((c) => c.date.slice(0, 10) <= o.until.slice(0, 10));
    if (o.pickaxe != null) {
      const count = (s) => (s == null ? 0 : s.split(o.pickaxe).length - 1);
      cs = cs.filter((c) => commitChanges(c, pm).some((ch) => count(ch.a) !== count(ch.b)));
    }
    if (o.pickaxeRe != null) {
      const r = re(o.pickaxeRe);
      cs = cs.filter((c) => commitChanges(c, pm).some((ch) => diffOps(toLines(ch.a), toLines(ch.b)).some(([op, l]) => op !== '=' && r.test(l))));
    }
    if (o.max != null) {
      if (!/^\d+$/.test(o.max)) throw new GitFatal(`fatal: '${o.max}': not an integer`);
      cs = cs.slice(0, +o.max);
    }
    if (o.reverse) cs.reverse();
    return { cs, pm };
  }

  // ---------- subcommands ----------
  const CMDS = {};

  CMDS.log = (args, stdin, ctx) => {
    const { o: raw, rest } = parseOpts(args, LOG_FLAGS, LOG_VALUED, 'log');
    if (raw.graph) throw new GitFatal('git log --graph is not drawn in this trainer: try git log --oneline --all');
    const o = fmtOpts(raw, ctx);
    const { revs, paths } = revsAndPaths(rest);
    const { cs, pm } = selectCommits(o, revs, paths);
    const out = [];
    cs.forEach((c, i) => {
      const head = commitHeader(c, o);
      if (o.fullHash && o.oneline) head[0] = { text: `${c.hash}${o.decorate ? decoText(c.hash) : ''} ${subject(c)}` };
      if (i > 0 && !o.oneline && !o.format) out.push({ text: '' });
      out.push(...head);
      if (o.patch || o.stat || o.nameOnly || o.nameStatus) {
        const ch = commitChanges(c, pm);
        if (ch.length) {
          if (!o.oneline && !o.format) out.push({ text: '' });
          out.push(...diffOutput(ch, o));
          if (o.oneline || o.format) out.push({ text: '' });
        }
      }
    });
    return ok(out);
  };

  CMDS.show = (args, stdin, ctx) => {
    const { o: raw, rest } = parseOpts(args, LOG_FLAGS, LOG_VALUED, 'show');
    const o = fmtOpts(raw, ctx);
    const words = rest.length && rest[0] !== '--' ? rest : ['HEAD', ...rest];
    const out = [];
    const objs = [];
    const dd = words.indexOf('--');
    const paths = dd >= 0 ? words.slice(dd + 1) : [];
    (dd >= 0 ? words.slice(0, dd) : words).forEach((w) => {
      const colon = w.indexOf(':');
      if (colon > 0 || (colon === 0 && w.length > 1)) {
        const rev = w.slice(0, colon) || null;
        const path = Shell.norm(w.slice(colon + 1));
        const tree = rev ? COMMITS.get(mustResolve(rev)).tree : S.index;
        if (!own(tree, path)) throw new GitFatal(`fatal: path '${path}' does not exist in '${rev || 'the index'}'`);
        objs.push({ text: tree[path] });
      } else objs.push({ commit: COMMITS.get(mustResolve(w)) });
    });
    const pm = pathMatcher(paths);
    objs.forEach((x, i) => {
      if (x.text != null) { out.push(...T(toLines(x.text))); return; }
      const c = x.commit;
      if (i > 0) out.push({ text: '' });
      out.push(...commitHeader(c, o));
      if (o.noPatch) return;
      const ch = commitChanges(c, pm);
      if (ch.length) { if (!o.oneline && !o.format) out.push({ text: '' }); out.push(...diffOutput(ch, o)); }
    });
    return ok(out);
  };

  CMDS.diff = (args) => {
    const { o, rest } = parseOpts(args, {
      '--staged': 'cached', '--cached': 'cached', '--stat': 'stat', '--name-only': 'nameOnly', '--name-status': 'nameStatus',
    }, {}, 'diff');
    const { revs, paths } = revsAndPaths(rest);
    const pm = pathMatcher(paths);
    let a;
    let b;
    const tree = (h) => COMMITS.get(h).tree;
    if (revs.length === 1 && revs[0].includes('..')) {
      const sym = revs[0].split('...');
      if (sym.length === 2) {
        const x = mustResolve(sym[0] || 'HEAD');
        const y = mustResolve(sym[1] || 'HEAD');
        a = tree(mergeBase(x, y));
        b = tree(y);
      } else {
        const [x, y] = revs[0].split('..');
        a = tree(mustResolve(x || 'HEAD'));
        b = tree(mustResolve(y || 'HEAD'));
      }
    } else if (revs.length === 2) {
      a = tree(mustResolve(revs[0]));
      b = tree(mustResolve(revs[1]));
    } else if (revs.length > 2) {
      throw new GitFatal('fatal: git diff takes at most two revisions in this trainer');
    } else if (o.cached) {
      a = revs.length ? tree(mustResolve(revs[0])) : headTree();
      b = S.index;
    } else if (revs.length === 1) {
      a = tree(mustResolve(revs[0]));
      b = trackedWorktree();
      Object.keys(a).forEach((p) => { if (!own(S.index, p) && wtText(p) != null) b[p] = wtText(p); });
    } else {
      a = S.index;
      b = trackedWorktree();
    }
    return ok(diffOutput(treeChanges(a, b, pm), o));
  };

  function trackingInfo(branch) {
    const up = `origin/${branch}`;
    if (!branch || !own(S.remotes, up)) return [];
    const mine = ancestors([S.branches[branch]]);
    const theirs = ancestors([S.remotes[up]]);
    const ahead = [...mine].filter((h) => !theirs.has(h)).length;
    const behind = [...theirs].filter((h) => !mine.has(h)).length;
    if (!ahead && !behind) return [`Your branch is up to date with '${up}'.`];
    if (ahead && !behind) return [`Your branch is ahead of '${up}' by ${plural(ahead, 'commit')}.`, '  (use "git push" to publish your local commits)'];
    if (!ahead) return [`Your branch is behind '${up}' by ${plural(behind, 'commit')}, and can be fast-forwarded.`, '  (use "git pull" to update your local branch)'];
    return [`Your branch and '${up}' have diverged,`, `and have ${ahead} and ${behind} different commits each, respectively.`];
  }

  const LABEL = { A: 'new file:   ', M: 'modified:   ', D: 'deleted:    ' };
  function statusLong() {
    const staged = treeChanges(headTree(), S.index);
    const unstaged = treeChanges(S.index, trackedWorktree());
    const un = untracked();
    const out = [];
    out.push(S.head.branch ? `On branch ${S.head.branch}` : `HEAD detached at ${short(S.head.hash)}`);
    const tr = trackingInfo(S.head.branch);
    out.push(...tr);
    const L = out.map((t) => ({ text: t }));
    const section = (title, hints, items, cls) => {
      L.push({ text: '' }, { text: title }, ...T(hints), ...items.map((t) => ({ text: '\t' + t, cls })));
    };
    if (staged.length) section('Changes to be committed:', ['  (use "git restore --staged <file>..." to unstage)'], staged.map((c) => LABEL[c.kind] + c.path), 'g-add');
    if (unstaged.length) section('Changes not staged for commit:', ['  (use "git add <file>..." to update what will be committed)', '  (use "git restore <file>..." to discard changes in working directory)'], unstaged.map((c) => LABEL[c.kind] + c.path), 'g-del');
    if (un.length) section('Untracked files:', ['  (use "git add <file>..." to include in what will be committed)'], un, 'g-del');
    L.push({ text: '' });
    if (!staged.length) {
      if (unstaged.length) L.push({ text: 'no changes added to commit (use "git add" and/or "git commit -a")' });
      else if (un.length) L.push({ text: 'nothing added to commit but untracked files present (use "git add" to track)' });
      else L.push({ text: 'nothing to commit, working tree clean' });
    } else L.pop();
    return L;
  }

  CMDS.status = (args) => {
    const { o, rest } = parseOpts(args, { '-s': 'short', '--short': 'short', '-b': 'branch', '--branch': 'branch', '--porcelain': 'short' }, {}, 'status');
    if (!o.short) return ok(statusLong());
    const pm = pathMatcher(rest.filter((x) => x !== '--'));
    const st = Object.fromEntries(treeChanges(headTree(), S.index).map((c) => [c.path, c.kind]));
    const un = Object.fromEntries(treeChanges(S.index, trackedWorktree()).map((c) => [c.path, c.kind]));
    const out = [];
    if (o.branch) out.push({ text: `## ${S.head.branch || 'HEAD (no branch)'}${S.head.branch && own(S.remotes, 'origin/' + S.head.branch) ? `...origin/${S.head.branch}` : ''}` });
    [...new Set([...Object.keys(st), ...Object.keys(un)])].sort().filter((p) => !pm || pm(p))
      .forEach((p) => out.push({ text: `${st[p] || ' '}${un[p] || ' '} ${p}`, parts: [[st[p] || ' ', 'g-add'], [un[p] || ' ', 'g-del'], [' ' + p]] }));
    untracked().filter((p) => !pm || pm(p)).forEach((p) => out.push({ text: `?? ${p}`, parts: [['??', 'g-del'], [' ' + p]] }));
    return ok(out);
  };

  CMDS.add = (args) => {
    const { o, rest } = parseOpts(args, { '-A': 'all', '--all': 'all', '-u': 'update', '--update': 'update', '-f': 'force', '--force': 'force', '-v': 'verbose' }, {}, 'add');
    const specs = rest.filter((x) => x !== '--');
    if (!specs.length && !o.all && !o.update) return fatal('Nothing specified, nothing added.\nhint: Maybe you wanted to say \'git add .\'?', 0);
    const r = rules();
    const cands = [...new Set([...Shell.FILE_LIST, ...Object.keys(S.index)])].sort();
    const chosen = new Set();
    const ignoredHits = [];
    for (const spec of specs.length ? specs : ['.']) {
      const m = pathMatcher([spec]);
      const hits = cands.filter(m);
      const usable = hits.filter((p) => own(S.index, p) || o.force || !isIgnored(p, r));
      if (!hits.length) return fatal(`fatal: pathspec '${spec}' did not match any files`);
      if (!usable.length) { ignoredHits.push(spec); continue; }
      usable.forEach((p) => { if (!o.update || own(S.index, p)) chosen.add(p); });
    }
    if (ignoredHits.length) {
      return { out: [], err: ['The following paths are ignored by one of your .gitignore files:', ...ignoredHits, 'hint: Use -f if you really want to add them.'], status: 1 };
    }
    chosen.forEach((p) => { const c = wtText(p); if (c == null) delete S.index[p]; else S.index[p] = c; });
    return ok(o.verbose ? T([...chosen].map((p) => `add '${p}'`)) : []);
  };

  function newCommit(tree, parents, msg) {
    return makeCommit(tree, parents, D.user, D.now, msg, ++S.seq);
  }
  function moveHead(h) { if (S.head.branch) S.branches[S.head.branch] = h; else S.head.hash = h; }
  const where = () => (S.head.branch || 'detached HEAD');

  CMDS.commit = (args) => {
    const { o } = parseOpts(args, {
      '-a': 'all', '--all': 'all', '--amend': 'amend', '--no-edit': 'noEdit', '--allow-empty': 'empty', '-q': 'quiet',
    }, { '-m': 'msg[]', '--message': 'msg[]' }, 'commit');
    if (o.all) Object.keys(S.index).forEach((p) => { const c = wtText(p); if (c == null) delete S.index[p]; else S.index[p] = c; });
    const head = headCommit();
    let msg = o.msg ? o.msg.join('\n\n') : null;
    if (o.amend && !msg) msg = head.msg;
    if (!msg) return fatal('error: no editor in this trainer. Give the message with -m: git commit -m "Describe the change"', 1);
    const parents = o.amend ? head.parents : [head.hash];
    const base = o.amend ? (head.parents[0] ? COMMITS.get(head.parents[0]).tree : {}) : head.tree;
    const changes = treeChanges(base, S.index);
    if (!o.amend && !changes.length && !o.empty) {
      return { out: statusLong(), err: [], status: 1 };
    }
    const h = newCommit({ ...S.index }, parents, msg);
    moveHead(h);
    if (o.quiet) return ok([]);
    const out = [{ text: `[${where()} ${short(h)}] ${msg.split('\n')[0]}` }];
    if (o.amend) out.push({ text: ` Date: ${fmtDate(D.now)}` });
    out.push(...statLines(changes).slice(-1));
    changes.forEach((c) => { if (c.kind !== 'M') out.push({ text: ` ${c.kind === 'A' ? 'create' : 'delete'} mode 100644 ${c.path}` }); });
    return ok(out);
  };

  CMDS.restore = (args) => {
    const { o, rest } = parseOpts(args, { '--staged': 'staged', '-S': 'staged', '--worktree': 'worktree', '-W': 'worktree' }, { '--source': 'source', '-s': 'source' }, 'restore');
    const specs = rest.filter((x) => x !== '--');
    if (!specs.length) return fatal('fatal: you must specify path(s) to restore');
    const wt = o.worktree || !o.staged;
    const src = o.source ? COMMITS.get(mustResolve(o.source)).tree : o.staged ? headTree() : S.index;
    for (const spec of specs) {
      const m = pathMatcher([spec]);
      const known = [...new Set([...Object.keys(src), ...Object.keys(S.index)])].filter(m);
      if (!known.length) return fatal(`error: pathspec '${spec}' did not match any file(s) known to git`, 1);
      known.forEach((p) => {
        if (o.staged) { if (own(src, p)) S.index[p] = src[p]; else delete S.index[p]; }
        if (wt) { const c = own(src, p) ? src[p] : o.staged || o.source ? null : undefined; if (c !== undefined) setWt(p, c); }
      });
    }
    return ok([]);
  };

  // Moves HEAD to commit `h` (branch name or detached), updating index and worktree. Returns error result or null.
  function checkoutTree(h, verb) {
    const from = headTree();
    const to = COMMITS.get(h).tree;
    const dirty = dirtyPaths();
    const changing = treeChanges(from, to).map((c) => c.path);
    const blocked = changing.filter((p) => dirty.has(p));
    if (blocked.length) {
      return fatal(`error: Your local changes to the following files would be overwritten by ${verb}:\n${blocked.map((p) => '\t' + p).join('\n')}\nPlease commit your changes or stash them before you ${verb === 'checkout' ? 'switch branches' : verb}.\nAborting`, 1);
    }
    const un = new Set(untracked());
    const clobber = changing.filter((p) => un.has(p) && to[p] !== wtText(p));
    if (clobber.length) {
      return fatal(`error: The following untracked working tree files would be overwritten by ${verb}:\n${clobber.map((p) => '\t' + p).join('\n')}\nPlease move or remove them before you ${verb === 'checkout' ? 'switch branches' : verb}.\nAborting`, 1);
    }
    changing.forEach((p) => {
      if (own(to, p)) S.index[p] = to[p]; else delete S.index[p];
      setWt(p, own(to, p) ? to[p] : null);
    });
    return null;
  }

  function switchTo(target, opts = {}) {
    const out = [];
    let h;
    let branch = null;
    if (opts.create) {
      if (own(S.branches, opts.create) && !opts.force) return fatal(`fatal: a branch named '${opts.create}' already exists`);
      const bad = validBranch(opts.create);
      if (bad) return bad;
      h = target ? mustResolve(target) : headHash();
      branch = opts.create;
    } else if (own(S.branches, target) && !opts.detach) {
      h = S.branches[target];
      branch = target;
      if (S.head.branch === target) return ok(T([`Already on '${target}'`, ...trackingInfo(target)]));
    } else if (!opts.detach && own(S.remotes, 'origin/' + target)) {
      // git switch feature/x with only origin/feature/x: create a tracking branch.
      h = S.remotes['origin/' + target];
      branch = target;
      opts.create = target;
      out.push({ text: `branch '${target}' set up to track 'origin/${target}'.` });
    } else {
      h = resolve(target);
      if (!h) return fatal(opts.cmd === 'switch' ? `fatal: invalid reference: ${target}` : `error: pathspec '${target}' did not match any file(s) known to git`, opts.cmd === 'switch' ? 128 : 1);
      if (opts.cmd === 'switch' && !opts.detach) return fatal(`fatal: a branch is expected, got '${target}'\nhint: If you want to detach HEAD at the commit, try again with the --detach option.`);
    }
    const e = checkoutTree(h, 'checkout');
    if (e) return e;
    const prev = S.head.branch || S.head.hash;
    if (opts.create) S.branches[branch] = h;
    S.head = branch ? { branch } : { hash: h };
    S.prev = prev;
    const dirty = [...dirtyPaths()].map((p) => `M\t${p}`);
    out.push(...T(dirty));
    if (branch) {
      out.push({ text: opts.create ? `Switched to a new branch '${branch}'` : `Switched to branch '${branch}'` });
      if (!opts.create || own(S.remotes, 'origin/' + branch)) out.push(...T(trackingInfo(branch)));
    } else {
      out.push(...T([`Note: switching to '${target}'.`, '', "You are in 'detached HEAD' state. You can look around and make experimental",
        'commits; switch back to a branch with: git switch -', '', `HEAD is now at ${short(h)} ${subject(COMMITS.get(h))}`]));
    }
    return ok(out);
  }

  function validBranch(name) {
    if (!name || /\s|\.\.|^-|[~^:?*[\\]|\/$|^\/|\.lock$/.test(name)) return fatal(`fatal: '${name}' is not a valid branch name`);
    if (name === 'HEAD') return fatal("fatal: 'HEAD' is not a valid branch name");
    return null;
  }

  CMDS.switch = (args) => {
    const { o, rest } = parseOpts(args, { '--detach': 'detach', '-d': 'detach' }, { '-c': 'create', '--create': 'create', '-C': 'forceCreate' }, 'switch');
    if (o.forceCreate) { o.create = o.forceCreate; o.force = true; }
    if (!o.create && !rest.length) return fatal('fatal: missing branch or commit argument');
    let target = rest[0];
    if (target === '-') { if (!S.prev) return fatal("fatal: no previous branch to switch to"); target = S.prev; }
    return switchTo(target, { ...o, cmd: 'switch' });
  };

  CMDS.checkout = (args) => {
    const { o, rest } = parseOpts(args, { '--detach': 'detach' }, { '-b': 'create', '-B': 'forceCreate' }, 'checkout');
    if (o.forceCreate) { o.create = o.forceCreate; o.force = true; }
    const dd = rest.indexOf('--');
    // checkout [REV] -- paths, or checkout path: restore files.
    if (dd >= 0 || (!o.create && rest.length && !resolve(rest[0] === '-' ? 'HEAD' : rest[0]) && !own(S.remotes, 'origin/' + rest[0]) && isKnownPath(rest[0]))) {
      const rev = dd > 0 ? rest[0] : null;
      const specs = dd >= 0 ? rest.slice(dd + 1) : rest;
      const src = rev ? COMMITS.get(mustResolve(rev)).tree : S.index;
      for (const spec of specs) {
        const hits = Object.keys(src).filter(pathMatcher([spec]));
        if (!hits.length) return fatal(`error: pathspec '${spec}' did not match any file(s) known to git`, 1);
        hits.forEach((p) => { if (rev) S.index[p] = src[p]; setWt(p, src[p]); });
      }
      return ok([]);
    }
    if (!o.create && !rest.length) return ok(T(trackingInfo(S.head.branch)));
    let target = rest[0];
    if (target === '-') { if (!S.prev) return fatal("error: no previous branch to switch to", 1); target = S.prev; }
    return switchTo(target, { ...o, cmd: 'checkout' });
  };

  CMDS.branch = (argv) => {
    // --merged / --no-merged / --contains without a value mean HEAD.
    const args = argv.flatMap((x, i) => (/^--(no-)?merged$|^--contains$/.test(x) && (argv[i + 1] == null || argv[i + 1].startsWith('-')) ? [x, 'HEAD'] : [x]));
    const { o, rest } = parseOpts(args, {
      '-a': 'all', '--all': 'all', '-r': 'remotes', '--remotes': 'remotes', '-v': 'verbose', '-vv': 'verbose', '--verbose': 'verbose',
      '-d': 'del', '--delete': 'del', '-D': 'forceDel', '-m': 'move', '--move': 'move', '--show-current': 'current', '--list': 'list',
    }, { '--merged': 'merged', '--no-merged': 'noMerged', '--contains': 'contains' }, 'branch');
    if (o.current) return ok(S.head.branch ? T([S.head.branch]) : []);
    if (o.del || o.forceDel) {
      if (!rest.length) return fatal('fatal: branch name required');
      const out = [];
      for (const b of rest) {
        if (!own(S.branches, b)) return { out, err: [`error: branch '${b}' not found`], status: 1 };
        if (S.head.branch === b) return { out, err: [`error: cannot delete branch '${b}' used by worktree at '/home/lovro/shop'`], status: 1 };
        if (!o.forceDel && !isAncestor(S.branches[b], headHash())) {
          return { out, err: [`error: the branch '${b}' is not fully merged`, `hint: If you are sure you want to delete it, run 'git branch -D ${b}'`], status: 1 };
        }
        out.push({ text: `Deleted branch ${b} (was ${short(S.branches[b])}).` });
        delete S.branches[b];
      }
      return ok(out);
    }
    if (o.move) {
      const [a, b] = rest.length === 1 ? [S.head.branch, rest[0]] : rest;
      if (!own(S.branches, a)) return fatal(`error: refname refs/heads/${a} not found`);
      const bad = validBranch(b);
      if (bad) return bad;
      if (own(S.branches, b)) return fatal(`fatal: a branch named '${b}' already exists`);
      S.branches[b] = S.branches[a];
      delete S.branches[a];
      if (S.head.branch === a) S.head.branch = b;
      return ok([]);
    }
    const names = rest.filter((x) => x !== '--');
    if (names.length && !o.list) {
      const [name, start] = names;
      if (own(S.branches, name)) return fatal(`fatal: a branch named '${name}' already exists`);
      const bad = validBranch(name);
      if (bad) return bad;
      S.branches[name] = start ? mustResolve(start) : headHash();
      return ok([]);
    }
    const filter = (h) => (!o.merged || isAncestor(h, mustResolve(o.merged))) && (!o.noMerged || !isAncestor(h, mustResolve(o.noMerged)))
      && (!o.contains || isAncestor(mustResolve(o.contains), h));
    const rows = [];
    if (!S.head.branch && !o.remotes) rows.push({ name: `(HEAD detached at ${short(S.head.hash)})`, h: S.head.hash, cur: true });
    if (!o.remotes) Object.keys(S.branches).sort().forEach((b) => rows.push({ name: b, h: S.branches[b], cur: S.head.branch === b, b }));
    if (o.all || o.remotes) Object.keys(S.remotes).sort().forEach((r) => rows.push({ name: o.all ? `remotes/${r}` : r, h: S.remotes[r], remote: true }));
    const shown = rows.filter((r) => filter(r.h));
    const w = Math.max(0, ...shown.map((r) => r.name.length));
    return ok(shown.map((r) => {
      let text = `${r.cur ? '*' : ' '} ${o.verbose ? r.name.padEnd(w) : r.name}`;
      if (o.verbose) {
        const info = r.b && own(S.remotes, 'origin/' + r.b) ? trackingInfo(r.b)[0] : '';
        const m = info.match(/ahead of '[^']+' by (\d+)|behind '[^']+' by (\d+)/);
        text += ` ${short(r.h)}${m ? ` [${m[1] ? 'ahead ' + m[1] : 'behind ' + m[2]}]` : ''} ${subject(COMMITS.get(r.h))}`;
      }
      return { text, cls: r.cur ? 'g-add' : r.remote ? 'g-del' : undefined };
    }));
  };

  // Three-way merge of whole trees. Returns {tree} or {conflicts: [path]}.
  function mergeTrees(base, ours, theirs) {
    const tree = {};
    const conflicts = [];
    [...new Set([...Object.keys(base), ...Object.keys(ours), ...Object.keys(theirs)])].sort().forEach((p) => {
      const r = merge3(own(base, p) ? base[p] : null, own(ours, p) ? ours[p] : null, own(theirs, p) ? theirs[p] : null);
      if (r.conflict) conflicts.push(p); else if (r.content != null) tree[p] = r.content;
    });
    return conflicts.length ? { conflicts } : { tree };
  }
  const conflictResult = (paths, what) => ({
    out: T(paths.map((p) => `CONFLICT (content): Merge conflict in ${p}`)),
    err: [`Automatic ${what} failed. (This trainer does not simulate conflict resolution: nothing was changed.)`],
    status: 1,
  });

  // Applies tree `to` (computed from HEAD) as the new HEAD content; checks dirty files first.
  function applyResult(to, verb) {
    const dirty = dirtyPaths();
    const changing = treeChanges(headTree(), to).map((c) => c.path);
    const blocked = changing.filter((p) => dirty.has(p));
    if (blocked.length) {
      return fatal(`error: Your local changes to the following files would be overwritten by ${verb}:\n${blocked.map((p) => '\t' + p).join('\n')}\nPlease commit your changes or stash them before you ${verb}.\nAborting`, 1);
    }
    changing.forEach((p) => { if (own(to, p)) S.index[p] = to[p]; else delete S.index[p]; setWt(p, own(to, p) ? to[p] : null); });
    return null;
  }

  CMDS.merge = (args) => {
    const { o, rest } = parseOpts(args, { '--no-ff': 'noFf', '--ff-only': 'ffOnly', '--abort': 'abort', '--no-edit': 'noEdit' }, { '-m': 'msg' }, 'merge');
    if (o.abort) return fatal('fatal: There is no merge to abort (MERGE_HEAD missing).');
    if (!rest.length) return fatal('fatal: No remote for the current branch.');
    const name = rest[0];
    const theirs = mustResolve(name);
    const ours = headHash();
    if (isAncestor(theirs, ours)) return ok(T(['Already up to date.']));
    const from = headTree();
    if (isAncestor(ours, theirs) && !o.noFf) {
      const e = checkoutTree(theirs, 'merge');
      if (e) return e;
      moveHead(theirs);
      return ok([{ text: `Updating ${short(ours)}..${short(theirs)}` }, { text: 'Fast-forward' }, ...statLines(treeChanges(from, COMMITS.get(theirs).tree))]);
    }
    if (o.ffOnly) return fatal('fatal: Not possible to fast-forward, aborting.');
    const base = mergeBase(ours, theirs);
    const r = mergeTrees(base ? COMMITS.get(base).tree : {}, from, COMMITS.get(theirs).tree);
    if (r.conflicts) return conflictResult(r.conflicts, 'merge');
    const e = applyResult(r.tree, 'merge');
    if (e) return e;
    const kind = own(S.branches, name) ? 'branch' : own(S.remotes, name) ? 'remote-tracking branch' : own(S.tags, name) ? 'tag' : 'commit';
    const into = S.head.branch && !['main', 'master'].includes(S.head.branch) ? ` into ${S.head.branch}` : '';
    const msg = o.msg || `Merge ${kind} '${name}'${into}`;
    moveHead(newCommit({ ...S.index }, [ours, theirs], msg));
    return ok([{ text: "Merge made by the 'ort' strategy." }, ...statLines(treeChanges(from, S.index))]);
  };

  CMDS.reset = (args) => {
    const { o, rest } = parseOpts(args, { '--soft': 'soft', '--mixed': 'mixed', '--hard': 'hard', '-q': 'quiet' }, {}, 'reset');
    const dd = rest.indexOf('--');
    let rev = 'HEAD';
    let paths = [];
    if (dd >= 0) { if (dd > 0) rev = rest[0]; paths = rest.slice(dd + 1); }
    else if (rest.length) {
      if (resolve(rest[0])) { rev = rest[0]; paths = rest.slice(1); } else paths = rest;
    }
    const h = mustResolve(rev);
    const tree = COMMITS.get(h).tree;
    if (paths.length) {
      if (o.soft || o.hard) return fatal(`fatal: Cannot do ${o.soft ? 'soft' : 'hard'} reset with paths.`);
      const m = pathMatcher(paths);
      [...new Set([...Object.keys(tree), ...Object.keys(S.index)])].filter(m).forEach((p) => { if (own(tree, p)) S.index[p] = tree[p]; else delete S.index[p]; });
    } else {
      const oldIndex = { ...S.index };
      moveHead(h);
      if (!o.soft) S.index = { ...tree };
      if (o.hard) {
        [...new Set([...Object.keys(oldIndex), ...Object.keys(tree)])].forEach((p) => setWt(p, own(tree, p) ? tree[p] : null));
        return ok(T([`HEAD is now at ${short(h)} ${subject(COMMITS.get(h))}`]));
      }
      if (o.soft) return ok([]);
    }
    const un = treeChanges(S.index, trackedWorktree());
    return ok(un.length && !o.quiet ? T(['Unstaged changes after reset:', ...un.map((c) => `${c.kind === 'A' ? 'M' : c.kind}\t${c.path}`)]) : []);
  };

  function replay(name, mode) {
    const h = mustResolve(name);
    const c = COMMITS.get(h);
    if (c.parents.length > 1) return fatal(`error: commit ${c.hash} is a merge but no -m option was given.\nfatal: ${mode} failed`);
    const parent = c.parents[0] ? COMMITS.get(c.parents[0]).tree : {};
    const [base, theirs] = mode === 'revert' ? [c.tree, parent] : [parent, c.tree];
    const r = mergeTrees(base, headTree(), theirs);
    if (r.conflicts) return conflictResult(r.conflicts, mode);
    const from = headTree();
    const changes = treeChanges(from, r.tree);
    if (!changes.length) return fatal(`On branch ${where()}\nnothing to commit, working tree clean\nThe ${mode === 'revert' ? 'revert' : 'cherry-pick'} is now empty.`, 1);
    const e = applyResult(r.tree, mode);
    if (e) return e;
    const msg = mode === 'revert' ? `Revert "${subject(c)}"\n\nThis reverts commit ${c.hash}.` : c.msg;
    const nh = mode === 'revert' ? newCommit({ ...S.index }, [headHash()], msg) : makeCommit({ ...S.index }, [headHash()], c.who, c.date, msg, ++S.seq);
    moveHead(nh);
    return ok([{ text: `[${where()} ${short(nh)}] ${msg.split('\n')[0]}` }, ...statLines(changes).slice(-1)]);
  }
  CMDS.revert = (args) => {
    const { rest } = parseOpts(args, { '--no-edit': 'noEdit' }, {}, 'revert');
    if (!rest.length) return fatal('usage: git revert <commit>');
    return replay(rest[0], 'revert');
  };
  CMDS['cherry-pick'] = (args) => {
    const { rest } = parseOpts(args, {}, {}, 'cherry-pick');
    if (!rest.length) return fatal('usage: git cherry-pick <commit>');
    return replay(rest[0], 'cherry-pick');
  };

  const stashName = (i) => `stash@{${i}}`;
  CMDS.stash = (args) => {
    const sub = args[0] && !args[0].startsWith('-') ? args[0] : 'push';
    const { o, rest } = parseOpts(sub === args[0] ? args.slice(1) : args, { '-p': 'patch', '--patch': 'patch', '-u': 'untracked', '--include-untracked': 'untracked' }, { '-m': 'msg', '--message': 'msg' }, 'stash');
    const pick = () => {
      const ref = rest[0] || stashName(0);
      const m = ref.match(/^(?:stash@\{(\d+)\}|(\d+))$/);
      const i = m ? +(m[1] || m[2]) : -1;
      if (!S.stash[i]) throw new GitFatal(S.stash.length ? `error: ${ref} is not a valid reference` : 'No stash entries found.');
      return i;
    };
    if (sub === 'push' || sub === 'save') {
      if (!dirtyPaths().size && !(o.untracked && untracked().length)) return ok(T(['No local changes to save']));
      const head = headCommit();
      const wt = trackedWorktree();
      if (o.untracked) untracked().forEach((p) => { wt[p] = wtText(p); });
      const label = o.msg ? `On ${where()}: ${o.msg}` : `WIP on ${where()}: ${short(head.hash)} ${subject(head)}`;
      const entry = { base: head.hash, wt, label, id: sha(JSON.stringify([head.hash, treeId(wt), label])) };
      S.stash.unshift(entry);
      const t = head.tree;
      [...new Set([...Object.keys(S.index), ...Object.keys(t), ...(o.untracked ? untracked() : [])])].forEach((p) => setWt(p, own(t, p) ? t[p] : null));
      S.index = { ...t };
      return ok(T([`Saved working directory and index state ${label}`]));
    }
    if (sub === 'list') return ok(S.stash.map((s, i) => ({ text: `${stashName(i)}: ${s.label}` })));
    if (sub === 'show') {
      const s = S.stash[pick()];
      const ch = treeChanges(COMMITS.get(s.base).tree, s.wt).filter((c) => own(COMMITS.get(s.base).tree, c.path) || own(s.wt, c.path));
      return ok(o.patch ? diffOutput(ch, {}) : statLines(ch));
    }
    if (sub === 'drop') {
      const i = pick();
      const [s] = S.stash.splice(i, 1);
      return ok(T([`Dropped ${stashName(i)} (${s.id})`]));
    }
    if (sub === 'clear') { S.stash = []; return ok([]); }
    if (sub === 'pop' || sub === 'apply') {
      const i = pick();
      const s = S.stash[i];
      const base = COMMITS.get(s.base).tree;
      const dirty = dirtyPaths();
      const paths = treeChanges(base, s.wt).map((c) => c.path);
      const blocked = paths.filter((p) => dirty.has(p));
      if (blocked.length) return fatal(`error: Your local changes to the following files would be overwritten by merge:\n${blocked.map((p) => '\t' + p).join('\n')}\nPlease commit your changes or stash them before you merge.\nAborting`, 1);
      const results = paths.map((p) => [p, merge3(own(base, p) ? base[p] : null, own(headTree(), p) ? headTree()[p] : null, own(s.wt, p) ? s.wt[p] : null)]);
      const bad = results.filter(([, r]) => r.conflict).map(([p]) => p);
      if (bad.length) return conflictResult(bad, 'stash apply');
      results.forEach(([p, r]) => setWt(p, r.content));
      const out = statusLong();
      if (sub === 'pop') { S.stash.splice(i, 1); out.push({ text: `Dropped ${stashName(i)} (${s.id})` }); }
      return ok(out);
    }
    return fatal(`error: unknown subcommand: ${sub} (try push, list, show, pop, apply, drop)`, 1);
  };

  CMDS.tag = (args) => {
    const { o, rest } = parseOpts(args, { '-d': 'del', '--delete': 'del', '-a': 'annotate', '--list': 'list' }, { '-m': 'msg', '-l': 'pattern' }, 'tag');
    if (o.del) {
      const out = [];
      for (const t of rest) {
        if (!own(S.tags, t)) return { out, err: [`error: tag '${t}' not found.`], status: 1 };
        out.push({ text: `Deleted tag '${t}' (was ${short(S.tags[t])})` });
        delete S.tags[t];
      }
      return ok(out);
    }
    if (rest.length && !o.list && o.pattern == null) {
      const [name, rev] = rest;
      if (own(S.tags, name)) return fatal(`fatal: tag '${name}' already exists`);
      S.tags[name] = mustResolve(rev || 'HEAD');
      return ok([]);
    }
    const pat = o.pattern || rest[0];
    const re = pat ? window.Regex.globToRe(pat, true) : null;
    return ok(T(Object.keys(S.tags).sort().filter((t) => !re || re.test(t))));
  };

  CMDS.blame = (args) => {
    const { o, rest } = parseOpts(args, { '-s': 'noAuthor', '-e': 'email' }, { '-L': 'range' }, 'blame');
    const words = rest.filter((x) => x !== '--');
    if (!words.length) return fatal('usage: git blame [-L <start>,<end>] [<rev>] [--] <file>');
    const path = Shell.norm(words[words.length - 1]);
    const rev = words.length > 1 ? mustResolve(words[0]) : null;
    let start = rev || headHash();
    let lines;
    const owner = [];
    if (rev) {
      if (!own(COMMITS.get(rev).tree, path)) return fatal(`fatal: no such path ${path} in ${words[0]}`);
      lines = toLines(COMMITS.get(rev).tree[path]);
    } else {
      if (!own(S.index, path) && !own(headTree(), path)) {
        return fatal(wtText(path) != null ? `fatal: no such path '${path}' in HEAD` : `fatal: cannot stat path '${path}': No such file or directory`);
      }
      lines = toLines(wtText(path));
    }
    let map = lines.map((_, i) => i);
    let cur = lines;
    if (!rev) {
      const headLines = toLines(headTree()[path]);
      const m = matchLines(headLines, cur);
      map.forEach((fi, i) => { if (m[i] < 0) owner[fi] = null; });
      const nm = [];
      map.forEach((fi, i) => { if (m[i] >= 0) nm[m[i]] = fi; });
      map = headLines.map((_, j) => (nm[j] == null ? -1 : nm[j]));
      cur = headLines;
    }
    let c = COMMITS.get(start);
    while (c && map.some((x) => x >= 0)) {
      const pick = c.parents.map((p) => COMMITS.get(p)).find((p) => p.tree[path] === c.tree[path]) || COMMITS.get(c.parents[0]);
      if (pick && pick.tree[path] === c.tree[path]) { c = pick; continue; }
      const pLines = pick ? toLines(pick.tree[path]) : [];
      const m = matchLines(pLines, cur);
      const nm = new Array(pLines.length).fill(-1);
      map.forEach((fi, i) => {
        if (fi < 0) return;
        if (m[i] < 0) owner[fi] = { c, boundary: !pick };
        else nm[m[i]] = fi;
      });
      if (!pick) break;
      map = nm;
      cur = pLines;
      c = pick;
    }
    let [a, b] = [1, lines.length];
    if (o.range) {
      const r = o.range.match(/^(\d+)(?:,(\+?)(\d+))?$/);
      if (!r) return fatal(`fatal: invalid -L argument '${o.range}' (use -L 10,20 or -L 10,+5)`);
      a = +r[1];
      b = r[3] == null ? lines.length : r[2] ? a + +r[3] - 1 : +r[3];
      if (a < 1 || a > lines.length) return fatal(`fatal: file ${path} has only ${plural(lines.length, 'line')}`);
      b = Math.min(b, lines.length);
    }
    const rows = [];
    for (let i = a - 1; i < b; i++) {
      const w = owner[i];
      const who = w ? (o.email ? `<${author(w.c)[1]}>` : author(w.c)[0]) : (o.email ? '<not.committed.yet>' : 'Not Committed Yet');
      rows.push({ id: w ? (w.boundary ? '^' + w.c.hash.slice(0, 7) : w.c.hash.slice(0, 8)) : '00000000', who, date: w ? w.c.date : D.now, n: i + 1, text: lines[i] });
    }
    const ww = Math.max(...rows.map((r) => r.who.length));
    const nw = String(b).length;
    return ok(rows.map((r) => {
      const meta = o.noAuthor ? `${r.id} ${String(r.n).padStart(nw)})` : `${r.id} (${r.who.padEnd(ww)} ${r.date}:00 +0200 ${String(r.n).padStart(nw)})`;
      return { text: `${meta} ${r.text}`, parts: [[r.id, 'g-hash'], [meta.slice(r.id.length) + ' ' + r.text]] };
    }));
  };
  // For each line of b: index of the matched line in a, or -1.
  function matchLines(a, b) {
    const m = new Array(b.length).fill(-1);
    let i = 0;
    let j = 0;
    diffOps(a, b).forEach(([op]) => {
      if (op === '=') { m[j] = i; i++; j++; } else if (op === '-') i++; else j++;
    });
    return m;
  }

  CMDS.grep = (args, stdin, ctx) => {
    const dd = args.indexOf('--');
    let gargs = dd >= 0 ? args.slice(0, dd) : args;
    let specs = dd >= 0 ? args.slice(dd + 1) : [];
    const P = Shell.parseGrep(gargs, 'grep');
    if (P.error) return fatal(P.error.replace(/grep/g, 'git grep'));
    if (dd < 0) {
      const fileIdx = new Set(P.parts.filter((p) => p.kind === 'file').map((p) => p.idx));
      specs = gargs.filter((_, i) => fileIdx.has(i));
      gargs = gargs.filter((_, i) => !fileIdx.has(i));
    }
    const pm = pathMatcher(specs);
    const files = Object.keys(S.index).filter((p) => wtText(p) != null && (!pm || pm(p))).sort();
    if (!files.length) return { out: [], err: [], status: 1 };
    const r = Shell.exec('grep', [...gargs, '-H', ...files], null, ctx);
    if (P.opts.count) r.out = r.out.filter((l) => l.text !== '0');
    return r;
  };

  CMDS['ls-files'] = (args) => {
    const { rest } = parseOpts(args, {}, {}, 'ls-files');
    const pm = pathMatcher(rest.filter((x) => x !== '--'));
    return ok(T(Object.keys(S.index).sort().filter((p) => !pm || pm(p))));
  };

  CMDS['check-ignore'] = (args) => {
    const { o, rest } = parseOpts(args, { '-v': 'verbose', '--verbose': 'verbose' }, {}, 'check-ignore');
    if (!rest.length) return fatal('fatal: no path specified');
    const r = rules();
    const out = [];
    rest.forEach((p) => {
      const n = Shell.norm(p);
      const hit = own(S.index, n) ? null : isIgnored(n, r) || isIgnored(n + '/x', r);
      if (hit) out.push({ text: o.verbose ? `.gitignore:${hit.line}:${hit.pat}\t${p}` : p });
    });
    return ok(out, out.length ? 0 : 1);
  };

  CMDS.shortlog = (args) => {
    const { o, rest } = parseOpts(args, { '-s': 'summary', '--summary': 'summary', '-n': 'numbered', '--numbered': 'numbered', '-e': 'email', '--email': 'email', '--all': 'all', '--no-merges': 'noMerges' }, {}, 'shortlog');
    const { revs, paths } = revsAndPaths(rest);
    const { cs } = selectCommits(o, revs, paths);
    const groups = new Map();
    cs.forEach((c) => {
      const [name, email] = author(c);
      const k = o.email ? `${name} <${email}>` : name;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(c);
    });
    let names = [...groups.keys()].sort();
    if (o.numbered) names = names.sort((x, y) => groups.get(y).length - groups.get(x).length);
    if (o.summary) return ok(T(names.map((n) => `${String(groups.get(n).length).padStart(6)}\t${n}`)));
    const out = [];
    names.forEach((n) => {
      out.push({ text: `${n} (${groups.get(n).length}):` });
      groups.get(n).slice().reverse().forEach((c) => out.push({ text: `      ${subject(c)}` }));
      out.push({ text: '' });
    });
    return ok(out);
  };

  CMDS['rev-parse'] = (args) => {
    const { o, rest } = parseOpts(args, { '--short': 'short', '--abbrev-ref': 'abbrev', '--show-toplevel': 'top' }, {}, 'rev-parse');
    if (o.top) return ok(T(['/home/lovro/shop']));
    return ok(T(rest.map((r) => {
      if (o.abbrev && r === 'HEAD') return S.head.branch || 'HEAD';
      if (o.abbrev) return r;
      const h = mustResolve(r);
      return o.short ? short(h) : h;
    })));
  };

  CMDS.remote = (args) => {
    if (args.includes('-v')) return ok(T([`origin\t${D.remoteUrl} (fetch)`, `origin\t${D.remoteUrl} (push)`]));
    return ok(T(['origin']));
  };

  CMDS.push = (args) => {
    const { o, rest } = parseOpts(args, { '-u': 'upstream', '--set-upstream': 'upstream', '-f': 'force', '--force': 'force' }, {}, 'push');
    const branch = rest[1] || S.head.branch;
    if (!branch) return fatal('fatal: You are not currently on a branch.');
    if (rest[0] && rest[0] !== 'origin') return fatal(`fatal: '${rest[0]}' does not appear to be a git repository`);
    if (!own(S.branches, branch)) return fatal(`error: src refspec ${branch} does not match any`, 1);
    const ref = `origin/${branch}`;
    const h = S.branches[branch];
    if (!own(S.remotes, ref)) {
      if (!o.upstream && !rest[1]) return fatal(`fatal: The current branch ${branch} has no upstream branch.\nTo push the current branch and set the remote as upstream, use\n\n    git push --set-upstream origin ${branch}\n`);
      S.remotes[ref] = h;
      return ok(T([`To ${D.remoteUrl}`, ` * [new branch]      ${branch} -> ${branch}`, ...(o.upstream ? [`branch '${branch}' set up to track '${ref}'.`] : [])]));
    }
    const old = S.remotes[ref];
    if (old === h) return ok(T(['Everything up-to-date']));
    if (!isAncestor(old, h) && !o.force) {
      return { out: [], err: [`To ${D.remoteUrl}`, ` ! [rejected]        ${branch} -> ${branch} (non-fast-forward)`, `error: failed to push some refs to '${D.remoteUrl}'`, 'hint: Updates were rejected because the tip of your current branch is behind its remote counterpart.'], status: 1 };
    }
    S.remotes[ref] = h;
    return ok(T([`To ${D.remoteUrl}`, `   ${short(old)}${o.force ? '...' : '..'}${short(h)}  ${branch} -> ${branch}${o.force ? ' (forced update)' : ''}`]));
  };
  CMDS.fetch = () => ok([]);
  CMDS.pull = () => ok(T(['Already up to date.']));

  CMDS.config = (args) => {
    const key = args.filter((a) => !a.startsWith('-'))[0];
    const vals = { 'user.name': D.people[D.user][0], 'user.email': D.people[D.user][1], 'remote.origin.url': D.remoteUrl, 'init.defaultbranch': 'main' };
    if (!key) return fatal('usage: git config <name>   (read-only in this trainer, e.g. git config user.name)', 1);
    if (args.filter((a) => !a.startsWith('-')).length > 1) return fatal('error: this trainer\'s git config is read-only', 1);
    return own(vals, key.toLowerCase()) ? ok(T([vals[key.toLowerCase()]])) : { out: [], err: [], status: 1 };
  };
  CMDS.init = () => ok(T(['Reinitialized existing Git repository in /home/lovro/shop/.git/']));
  CMDS.clone = () => fatal("fatal: no network in this trainer. The project here is already a clone of origin (see 'git remote -v').");

  const SUMMARY = 'status add restore commit diff log show blame grep shortlog branch switch checkout merge reset revert cherry-pick stash tag ls-files check-ignore rev-parse remote push pull fetch config';

  function git(args, stdin, ctx) {
    const sub = args[0];
    if (!sub || sub === '--help' || sub === 'help') {
      return ok(T(['usage: git <command> [<args>]', '', `Commands in this trainer: ${SUMMARY}`, "Press Help (F1) to have any git command explained."]));
    }
    if (sub === '--version' || sub === 'version') return ok(T(['git version 2.47.0 (trainer)']));
    const fn = CMDS[sub];
    if (!fn) return fatal(`git: '${sub}' is not a git command in this trainer.\nAvailable: ${SUMMARY}`, 1);
    try {
      return fn(args.slice(1), stdin, ctx);
    } catch (e) {
      if (e instanceof GitFatal) return fatal(e.message);
      throw e;
    }
  }
  Shell.register('git', git);

  // State fingerprint for tasks checked by repository state.
  function snapshot() {
    const all = {};
    Shell.FILE_LIST.forEach((p) => { all[p] = wtText(p); });
    return JSON.stringify({
      head: S.head, branches: S.branches, tags: S.tags, remotes: S.remotes,
      index: treeId(S.index), wt: treeId(all), stash: S.stash.map((s) => s.id),
    });
  }

  window.Git = {
    snapshot,
    SUBCOMMANDS: Object.keys(CMDS),
    isRev: (w) => !!resolve(w) || w.split(/\.{2,3}/).every((x) => x === '' || resolve(x)),
    branches: () => Object.keys(S.branches),
  };

  // ---------- reference ----------
  // subcommands: {name, d, synopsis, flags: [{f, arg?, d, ex?, real?}], ex: [[cmd, desc]], real?}
  Shell.doc('git', {
    group: 'Version control', synopsis: 'git SUBCOMMAND [OPTIONS] [ARGS…]', summary: 'Version control: records snapshots (commits) of the project.',
    subcommands: [
      { name: 'status', d: 'Branch and which files are staged, modified or untracked.', flags: [{ f: '-s', d: 'Short format: <code>XY file</code>.', ex: 'git status -s' }, { f: '-b', d: 'With <code>-s</code>: show the branch line.' }], ex: [['git status', 'What is going on?']] },
      { name: 'add', d: 'Stage files: their current content goes into the next commit.', flags: [{ f: '.', d: 'Everything in this directory and below.', ex: 'git add .' }, { f: '-A', d: 'All changes, including deletions.' }, { f: '-u', d: 'Only already tracked files.' }, { f: '-p', d: 'Choose hunks interactively.', real: true }, { f: '-f', d: 'Add an ignored file anyway.' }], ex: [['git add reports/summary.txt', 'Stage one file.']] },
      { name: 'commit', d: 'Record the staged changes as a new commit.', flags: [{ f: '-m', arg: 'MSG', d: 'The message.', ex: 'git commit -m "Add monthly summary"' }, { f: '-a', d: 'Stage all tracked changes first.' }, { f: '--amend', d: 'Replace the last commit (message and/or staged files).' }, { f: '--no-edit', d: 'With <code>--amend</code>: keep the message.' }, { f: '--allow-empty', d: 'Commit without changes.' }], ex: [['git commit -am "Fix typo"', 'Stage tracked changes and commit.']] },
      { name: 'restore', d: 'Discard edits in files, or unstage them.', flags: [{ f: '--staged', d: 'Unstage, keep the edit.', ex: 'git restore --staged src/app.py' }, { f: '--source', arg: 'REV', d: 'Take the file from another commit.' }], ex: [['git restore src/app.py', 'Discard an unstaged edit.']] },
      { name: 'diff', d: 'Line changes: working tree vs staging area by default.', flags: [{ f: '--staged', d: 'Staging area vs last commit (what will be committed).', ex: 'git diff --staged' }, { f: '--stat', d: 'Files and counts only.' }, { f: '--name-only', d: 'Only file names.' }, { f: '--name-status', d: 'Names with A / M / D.' }, { f: 'A B', d: 'Between two commits or branches.', ex: 'git diff --stat main feature/csv-export' }, { f: '--word-diff', d: 'Changed words instead of lines.', real: true }], ex: [['git diff', 'Unstaged changes.']] },
      { name: 'log', d: 'List commits, newest first.', flags: [{ f: '--oneline', d: 'One line per commit.', ex: 'git log --oneline' }, { f: '-n', arg: 'N', d: 'Only N commits; <code>-5</code> works too.', ex: 'git log --oneline -3' }, { f: '--author', arg: 'RE', d: 'By author.', ex: 'git log --oneline --author=Mila' }, { f: '--grep', arg: 'RE', d: 'By message; <code>-i</code> any case.', ex: 'git log --oneline -i --grep=fix' }, { f: '-S', arg: 'TEXT', d: 'Commits that add or remove TEXT.', ex: 'git log --oneline -S s3cr3t' }, { f: '-G', arg: 'RE', d: 'Commits whose diff has a matching line.', ex: 'git log --oneline -G db_password' }, { f: '-- FILE', d: 'Commits touching FILE.', ex: 'git log --oneline -- config/app.conf' }, { f: '-p', d: 'With diffs.' }, { f: '--stat', d: 'With changed files.' }, { f: '--all', d: 'Every branch.', ex: 'git log --oneline --all' }, { f: '--format', arg: 'FMT', d: '<code>%h</code> hash · <code>%an</code> author · <code>%ad</code> date · <code>%s</code> subject.', ex: 'git log --format="%h %an %s"' }, { f: '--since / --until', arg: 'DATE', d: 'Date range.' }, { f: '--merges / --no-merges', d: 'Only / no merge commits.' }, { f: 'A..B', d: 'In B, not in A.', ex: 'git log --oneline origin/main..main' }, { f: '--graph', d: 'Draw branches as ASCII art.', real: true }], ex: [] },
      { name: 'show', d: 'One commit with its diff, or <code>REV:FILE</code> a file at that commit.', flags: [{ f: '--stat', d: 'Files only.', ex: 'git show --stat v1.0' }, { f: 'REV:FILE', d: 'File content at REV.', ex: 'git show v1.0:config/app.conf' }, { f: '-s', d: 'No diff.' }], ex: [['git show', 'The latest commit.']] },
      { name: 'blame', d: 'Who last changed each line.', flags: [{ f: '-L', arg: 'A,B', d: 'Only lines A to B.', ex: 'git blame -L 11,11 config/app.conf' }, { f: '-e', d: 'Emails instead of names.' }], ex: [['git blame config/app.conf | grep admin_port', 'One line\'s history.']] },
      { name: 'grep', d: 'grep over tracked files only.', flags: [{ f: '-n -i -w -c -l -E', d: 'Same as grep.' }, { f: '-- DIR', d: 'Only below DIR.', ex: 'git grep -n FIXME -- src' }], ex: [['git grep TODO', 'TODOs in tracked files.']] },
      { name: 'shortlog', d: 'Commits grouped by author.', flags: [{ f: '-s', d: 'Counts only.' }, { f: '-n', d: 'Sort by count.' }, { f: '-e', d: 'With emails.' }], ex: [['git shortlog -sn', 'Who commits most.']] },
      { name: 'branch', d: 'List, create or delete branches.', flags: [{ f: '-a', d: 'Include remote branches.', ex: 'git branch -a' }, { f: '-v', d: 'With last commit and ahead/behind.', ex: 'git branch -v' }, { f: 'NAME', d: 'Create.', ex: 'git branch hotfix' }, { f: '-d', d: 'Delete if merged.' }, { f: '-D', d: 'Delete even if not merged.' }, { f: '-m', d: 'Rename.' }, { f: '--merged', d: 'Branches already merged into HEAD.', ex: 'git branch --merged' }], ex: [] },
      { name: 'switch', d: 'Move to another branch.', flags: [{ f: '-c', arg: 'NAME', d: 'Create and switch.', ex: 'git switch -c docs/readme' }, { f: '-', d: 'Back to the previous branch.' }, { f: '--detach', arg: 'REV', d: 'Look at a commit, not a branch.' }], ex: [['git switch feature/csv-export', 'Switch branch.']] },
      { name: 'checkout', d: 'Older command: switch branch or restore files.', flags: [{ f: '-b', arg: 'NAME', d: 'Create and switch (= <code>switch -c</code>).' }, { f: '-- FILE', d: 'Restore a file (= <code>restore</code>).' }], ex: [['git checkout main', 'Switch branch.']] },
      { name: 'merge', d: 'Bring another branch\'s commits into the current branch.', flags: [{ f: '--no-ff', d: 'Always make a merge commit.' }, { f: '--ff-only', d: 'Refuse unless fast-forward.' }, { f: '-m', arg: 'MSG', d: 'Merge commit message.' }, { f: '--abort', d: 'Give up a conflicted merge.' }], ex: [['git merge feature/csv-export', 'Fast-forward.'], ['git merge fix/timeout', 'Merge commit.']] },
      { name: 'rebase', d: 'Replay your commits on top of another branch: linear history instead of a merge commit.', flags: [{ f: 'BRANCH', d: 'New base.' }, { f: '-i', arg: 'REV', d: 'Interactive: reorder, squash, edit commits.' }, { f: '--continue / --abort', d: 'After resolving conflicts / give up.' }], ex: [], real: true },
      { name: 'cherry-pick', d: 'Copy a commit from elsewhere onto the current branch.', flags: [{ f: 'REV', d: 'The commit to copy.' }, { f: '-x', d: 'Add "(cherry picked from …)" to the message.', real: true }], ex: [] },
      { name: 'reset', d: 'Move the current branch to another commit, or unstage files.', flags: [{ f: '--soft', d: 'Changes stay staged.', ex: 'git reset --soft HEAD~1' }, { f: '--mixed', d: 'Default: changes unstaged.' }, { f: '--hard', d: 'Discard all changes.' }, { f: 'FILE', d: 'Unstage FILE.' }], ex: [] },
      { name: 'revert', d: 'New commit that undoes a commit — safe after push.', flags: [{ f: 'REV', d: 'The commit to undo.', ex: 'git revert HEAD~6' }], ex: [] },
      { name: 'stash', d: 'Park uncommitted changes.', flags: [{ f: 'list', d: 'Show the stack.' }, { f: 'pop', d: 'Re-apply and remove.' }, { f: 'apply', d: 'Re-apply and keep.' }, { f: 'drop', d: 'Delete an entry.' }, { f: 'show -p', d: 'What is in it.' }, { f: '-u', d: 'Include untracked files.' }, { f: '-m', arg: 'MSG', d: 'Name the entry.' }], ex: [['git stash', 'Park changes.']] },
      { name: 'tag', d: 'Names for commits, e.g. releases.', flags: [{ f: 'NAME [REV]', d: 'Create.' }, { f: '-l', arg: 'PATTERN', d: 'List matching.' }, { f: '-d', d: 'Delete.' }, { f: '-a -m', d: 'Annotated tag with a message.' }], ex: [['git tag', 'List tags.']] },
      { name: 'push', d: 'Send commits to the remote.', flags: [{ f: '-u', arg: 'origin NAME', d: 'First push of a new branch: remember the upstream.' }, { f: '--force-with-lease', d: 'Overwrite the remote branch, but only if nobody pushed meanwhile.', real: true }], ex: [['git push', 'Publish.']] },
      { name: 'pull', d: 'Fetch remote commits and merge them.', flags: [{ f: '--rebase', d: 'Rebase instead of merge.', real: true }], ex: [] },
      { name: 'fetch', d: 'Download remote commits without merging.', flags: [{ f: '--prune', d: 'Drop deleted remote branches.', real: true }], ex: [] },
      { name: 'remote', d: 'List remotes.', flags: [{ f: '-v', d: 'With URLs.', ex: 'git remote -v' }], ex: [] },
      { name: 'check-ignore', d: 'Which <code>.gitignore</code> rule ignores a path.', flags: [{ f: '-v', d: 'Show the rule.', ex: 'git check-ignore -v .env' }], ex: [] },
      { name: 'ls-files', d: 'List tracked files.', flags: [], ex: [['git ls-files | grep py', 'Tracked Python files.']] },
      { name: 'rev-parse', d: 'Print the hash a name points to.', flags: [{ f: '--short', d: '7-character hash.', ex: 'git rev-parse --short HEAD' }, { f: '--abbrev-ref HEAD', d: 'Current branch name.' }], ex: [] },
      { name: 'config', d: 'Settings such as <code>user.name</code>.', flags: [{ f: '--global', d: 'For all repositories.', real: true }], ex: [['git config user.name', 'Who commits.']] },
      { name: 'reflog', d: 'Where HEAD has been — finds commits "lost" after reset or rebase.', flags: [], ex: [], real: true },
      { name: 'bisect', d: 'Binary search through history for the commit that broke something.', flags: [{ f: 'start / good / bad / reset', d: 'Steps of a bisect session.' }], ex: [], real: true },
    ],
    flags: [],
    recipes: [
      ['git log --oneline -- config/app.conf', 'History of one file.'],
      ['git log -p -G db_password | grep "^-db_password"', 'Find a removed line in history.'],
      ['git log --format=%an | sort | uniq -c | sort -rn', 'Commits per author with plain tools.'],
    ],
    seeAlso: ['gh'],
    notes: ['Names for commits: hash (first 7 characters), branch, tag, <code>HEAD</code>, <code>HEAD~N</code> (N back), <code>HEAD^</code> (parent).'],
  });
})();
