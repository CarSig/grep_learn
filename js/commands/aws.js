// aws CLI emulator over window.MOCK_AWS: s3, s3api, ec2, sts, iam, logs, configure.
// --query = JMESPath subset; --output json | text | table. reset restores the account. Exposes window.Aws.
(function () {
  'use strict';

  const { ShellError, txt } = Shell;
  const clone = (o) => JSON.parse(JSON.stringify(o));
  let A = clone(window.MOCK_AWS);
  Shell.onReset(() => { A = clone(window.MOCK_AWS); });

  const NOW = '2026-10-31 08:30:00';
  const iso = (d) => d.replace(' ', 'T') + '+00:00';
  const usage = (msg) => new ShellError(`aws: error: ${msg}`);
  class AwsError extends Error {
    constructor(code, op, msg) { super(`An error occurred (${code}) when calling the ${op} operation: ${msg}`); }
  }
  const hex = (s, n) => {
    let out = '';
    for (let k = 1; out.length < n; k++) {
      let h = 5381 * k;
      for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0;
      out += h.toString(16).padStart(8, '0');
    }
    return out.slice(0, n);
  };

  // ---------- JMESPath subset ----------
  // fields a.b, index [0], flatten [], wildcard [*] / .*, filter [?cond], multiselect [a,b] / {K:a}, pipe |,
  // == != < <= > >= && || !, literals 'raw' and `json`, functions below.
  const jerr = (q, msg) => new ShellError(`aws: error: Bad value for --query ${q}: ${msg}`);

  function jlex(s) {
    const t = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[A-Za-z_]/.test(c)) { let j = i; while (j < s.length && /\w/.test(s[j])) j++; t.push({ k: 'id', v: s.slice(i, j) }); i = j; continue; }
      if (/\d/.test(c) || (c === '-' && /\d/.test(s[i + 1] || ''))) { let j = i + 1; while (/\d/.test(s[j] || '')) j++; t.push({ k: 'num', v: +s.slice(i, j) }); i = j; continue; }
      if (c === "'" || c === '`' || c === '"') {
        const j = s.indexOf(c, i + 1);
        if (j < 0) throw new Error(`unterminated ${c}`);
        const raw = s.slice(i + 1, j);
        if (c === "'") t.push({ k: 'lit', v: raw });
        else if (c === '"') t.push({ k: 'id', v: raw });
        else { let v; try { v = JSON.parse(raw); } catch (e) { v = raw; } t.push({ k: 'lit', v }); }
        i = j + 1;
        continue;
      }
      const two = s.slice(i, i + 2);
      if (['==', '!=', '<=', '>=', '||', '&&'].includes(two)) { t.push({ k: two }); i += 2; continue; }
      if ('.[]{}(),:|*@?!<>&'.includes(c)) { t.push({ k: c }); i++; continue; }
      throw new Error(`invalid character '${c}'`);
    }
    t.push({ k: 'eof' });
    return t;
  }

  function jparse(src) {
    const t = jlex(src);
    let p = 0;
    const peek = (o = 0) => t[p + o] || { k: 'eof' };
    const eat = (k) => { if (peek().k !== k) throw new Error(`expected '${k}'`); return t[p++]; };
    const expr = () => { let n = or(); while (peek().k === '|') { p++; n = { T: 'pipe', l: n, r: or() }; } return n; };
    const or = () => { let n = and(); while (peek().k === '||') { p++; n = { T: 'or', l: n, r: and() }; } return n; };
    const and = () => { let n = not(); while (peek().k === '&&') { p++; n = { T: 'and', l: n, r: not() }; } return n; };
    const not = () => { if (peek().k === '!') { p++; return { T: 'not', e: not() }; } return cmp(); };
    function cmp() {
      const l = chain(primary(), false);
      const k = peek().k;
      if (['==', '!=', '<', '>', '<=', '>='].includes(k)) { p++; return { T: 'cmp', op: k, l, r: chain(primary(), false) }; }
      return l;
    }
    function list() {
      eat('[');
      const es = [expr()];
      while (peek().k === ',') { p++; es.push(expr()); }
      eat(']');
      return { T: 'mlist', es };
    }
    function hash() {
      eat('{');
      const ps = [];
      do {
        if (ps.length) p++;
        const k = eat('id').v;
        eat(':');
        ps.push([k, expr()]);
      } while (peek().k === ',');
      eat('}');
      return { T: 'mhash', ps };
    }
    function primary() {
      const x = peek();
      if (x.k === 'id') {
        p++;
        if (peek().k !== '(') return { T: 'field', name: x.v };
        p++;
        const args = [];
        while (peek().k !== ')') { if (args.length) eat(','); args.push(expr()); }
        p++;
        if (!FN[x.v]) throw new Error(`unknown function: ${x.v}()`);
        return { T: 'call', name: x.v, args };
      }
      if (x.k === 'lit' || x.k === 'num') { p++; return { T: 'lit', v: x.v }; }
      if (x.k === '@') { p++; return { T: 'cur' }; }
      if (x.k === '&') { p++; return { T: 'ref', e: chain(primary(), false) }; }
      if (x.k === '*') { p++; return { T: 'vproj', l: { T: 'cur' }, r: chain({ T: 'cur' }, true) }; }
      if (x.k === '{') return hash();
      if (x.k === '(') { p++; const e = expr(); eat(')'); return e; }
      if (x.k === '[') return ['num', ']', '*', '?'].includes(peek(1).k) ? { T: 'cur' } : list();
      throw new Error(x.k === 'eof' ? 'unexpected end of query' : `unexpected '${x.v != null ? x.v : x.k}'`);
    }
    // inProj: right-hand side of a projection; stops at [] so the flatten applies to the whole left side.
    function chain(n, inProj) {
      for (;;) {
        const x = peek();
        if (x.k === '.') {
          p++;
          const y = peek();
          if (y.k === 'id') { p++; n = { T: 'sub', l: n, r: { T: 'field', name: y.v } }; }
          else if (y.k === '[') n = { T: 'sub', l: n, r: list() };
          else if (y.k === '{') n = { T: 'sub', l: n, r: hash() };
          else if (y.k === '*') { p++; n = { T: 'vproj', l: n, r: chain({ T: 'cur' }, true) }; }
          else throw new Error("expected a name after '.'");
          continue;
        }
        if (x.k !== '[') return n;
        const y = peek(1).k;
        if (y === ']') { if (inProj) return n; p += 2; n = { T: 'proj', l: { T: 'flat', e: n }, r: chain({ T: 'cur' }, true) }; }
        else if (y === '*') { p += 2; eat(']'); n = { T: 'proj', l: n, r: chain({ T: 'cur' }, true) }; }
        else if (y === 'num') { p++; const i = t[p++].v; eat(']'); n = { T: 'idx', l: n, i }; }
        else if (y === '?') { p += 2; const c = expr(); eat(']'); n = { T: 'proj', l: n, filt: c, r: chain({ T: 'cur' }, true) }; }
        else return n;
      }
    }
    const n = expr();
    if (peek().k !== 'eof') throw new Error(`unexpected '${peek().v != null ? peek().v : peek().k}'`);
    return n;
  }

  const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  const truthy = (x) => !(x == null || x === false || x === '' || (Array.isArray(x) && !x.length) || (isObj(x) && !Object.keys(x).length));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const order = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const FN = {
    length: (x) => (isObj(x) ? Object.keys(x).length : x == null ? null : x.length),
    contains: (s, x) => (Array.isArray(s) ? s.some((e) => same(e, x)) : typeof s === 'string' && s.includes(x)),
    starts_with: (s, x) => typeof s === 'string' && s.startsWith(x),
    ends_with: (s, x) => typeof s === 'string' && s.endsWith(x),
    sort: (a) => [...a].sort(order),
    sort_by: (a, r) => [...a].sort((x, y) => order(jeval(r.e, x), jeval(r.e, y))),
    max_by: (a, r) => (a.length ? a.reduce((m, x) => (jeval(r.e, x) > jeval(r.e, m) ? x : m)) : null),
    min_by: (a, r) => (a.length ? a.reduce((m, x) => (jeval(r.e, x) < jeval(r.e, m) ? x : m)) : null),
    reverse: (a) => (typeof a === 'string' ? [...a].reverse().join('') : [...a].reverse()),
    join: (sep, a) => a.join(sep),
    sum: (a) => a.reduce((s, x) => s + x, 0),
    max: (a) => (a.length ? a.reduce((m, x) => (x > m ? x : m)) : null),
    min: (a) => (a.length ? a.reduce((m, x) => (x < m ? x : m)) : null),
    keys: (o) => Object.keys(o),
    values: (o) => Object.values(o),
    to_string: (x) => (typeof x === 'string' ? x : JSON.stringify(x)),
  };

  function jeval(n, v) {
    switch (n.T) {
      case 'cur': return v;
      case 'lit': return n.v;
      case 'ref': return n;
      case 'field': return isObj(v) && n.name in v ? v[n.name] : null;
      case 'sub': { const l = jeval(n.l, v); return l == null ? null : jeval(n.r, l); }
      case 'pipe': return jeval(n.r, jeval(n.l, v));
      case 'idx': { const a = jeval(n.l, v); if (!Array.isArray(a)) return null; const x = a[n.i < 0 ? a.length + n.i : n.i]; return x === undefined ? null : x; }
      case 'flat': { const a = jeval(n.e, v); return Array.isArray(a) ? a.flatMap((x) => (Array.isArray(x) ? x : [x])) : null; }
      case 'proj': {
        const a = jeval(n.l, v);
        if (!Array.isArray(a)) return null;
        return a.filter((x) => !n.filt || truthy(jeval(n.filt, x))).map((x) => jeval(n.r, x)).filter((x) => x != null);
      }
      case 'vproj': { const o = jeval(n.l, v); return isObj(o) ? Object.values(o).map((x) => jeval(n.r, x)).filter((x) => x != null) : null; }
      case 'mlist': return v == null ? null : n.es.map((e) => jeval(e, v));
      case 'mhash': return v == null ? null : Object.fromEntries(n.ps.map(([k, e]) => [k, jeval(e, v)]));
      case 'or': { const l = jeval(n.l, v); return truthy(l) ? l : jeval(n.r, v); }
      case 'and': { const l = jeval(n.l, v); return truthy(l) ? jeval(n.r, v) : l; }
      case 'not': return !truthy(jeval(n.e, v));
      case 'cmp': {
        const a = jeval(n.l, v);
        const b = jeval(n.r, v);
        if (n.op === '==') return same(a, b);
        if (n.op === '!=') return !same(a, b);
        if (a == null || b == null || typeof a !== typeof b) return null;
        return { '<': a < b, '>': a > b, '<=': a <= b, '>=': a >= b }[n.op];
      }
      case 'call': {
        const args = n.args.map((e) => jeval(e, v));
        try { return FN[n.name](...args); } catch (e) { throw new Error(`invalid type for ${n.name}()`); }
      }
      default: return null;
    }
  }

  function query(q, data) {
    try { return jeval(jparse(q), data); } catch (e) { throw e instanceof ShellError ? e : jerr(q, e.message); }
  }

  // ---------- output formats ----------
  const scalar = (x) => x === null || typeof x !== 'object';
  const textVal = (x) => (x === null ? 'None' : x === true ? 'True' : x === false ? 'False' : String(x));

  // text: scalars of one object or list on one tab-separated line; nested values below, prefixed with their KEY.
  function textLines(v, prefix = '') {
    if (scalar(v)) return [prefix + textVal(v)];
    if (Array.isArray(v)) {
      if (!v.length) return [];
      if (v.every(scalar)) return [prefix + v.map(textVal).join('\t')];
      return v.flatMap((x) => textLines(x, prefix));
    }
    const keys = Object.keys(v).sort();
    const flat = keys.filter((k) => scalar(v[k]));
    const lines = flat.length ? [prefix + flat.map((k) => textVal(v[k])).join('\t')] : [];
    keys.filter((k) => !scalar(v[k])).forEach((k) => lines.push(...textLines(v[k], k.toUpperCase() + '\t')));
    return lines;
  }

  function tableLines(v, title) {
    const cell = (x) => (scalar(x) ? textVal(x) : JSON.stringify(x));
    let head = null;
    let rows;
    const list = Array.isArray(v) ? v : [v];
    if (list.length && list.every(isObj) && list.every((o) => Object.values(o).every(scalar))) {
      head = [...new Set(list.flatMap(Object.keys))];
      rows = list.map((o) => head.map((k) => cell(o[k] === undefined ? null : o[k])));
    } else {
      rows = list.map((x) => (Array.isArray(x) ? x.map(cell) : [cell(x)]));
    }
    const cols = Math.max(1, ...rows.map((r) => r.length), head ? head.length : 0);
    const w = Array.from({ length: cols }, (_, i) => Math.max(...[head, ...rows].filter(Boolean).map((r) => (r[i] || '').length)) + 4);
    let total = w.reduce((s, x) => s + x, 0) + cols + 1;
    if (total < title.length + 4) { w[cols - 1] += title.length + 4 - total; total = title.length + 4; }
    const center = (s, n) => { const l = Math.floor((n - s.length) / 2); return ' '.repeat(l) + s + ' '.repeat(n - s.length - l); };
    const sep = '+' + w.map((x) => '-'.repeat(x)).join('+') + '+';
    const row = (r, mid) => '|' + w.map((x, i) => (mid ? center(r[i] || '', x) : ('  ' + (r[i] || '')).padEnd(x))).join('|') + '|';
    const out = ['-'.repeat(total), '|' + center(title, total - 2) + '|', sep];
    if (head) out.push(row(head, true), sep);
    rows.forEach((r) => out.push(row(r)));
    out.push(sep);
    return out;
  }

  // res: {data, op} from API-style operations; --query then --output.
  function render(res, opt) {
    let v = res.data;
    if (opt['--query']) v = query(opt['--query'], v);
    const fmt = opt['--output'] || 'json';
    if (fmt === 'json') return JSON.stringify(v, null, 4).split('\n');
    if (fmt === 'text') return textLines(v);
    if (fmt === 'table') return tableLines(v, res.op);
    if (fmt === 'yaml') throw usage("argument --output: 'yaml' is real aws only; here: json, text, table");
    throw usage(`argument --output: Invalid choice: '${fmt}' (choose from 'json', 'text', 'table', 'yaml')`);
  }

  // ---------- arguments ----------
  const BOOL = ['--recursive', '--human-readable', '--summarize', '--dryrun', '--dry-run', '--force', '--delete', '--follow', '--no-cli-pager', '--version'];
  const MULTI = ['--instance-ids', '--filters'];
  const GLOBAL = ['--output', '--query', '--region', '--profile', '--no-cli-pager'];

  function parseArgs(args) {
    const pos = [];
    const opt = {};
    const rules = []; // [['exclude' | 'include', glob]] in order: the last match wins
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (!a.startsWith('--')) { pos.push(a); continue; }
      const eq = a.indexOf('=');
      const name = eq > 0 ? a.slice(0, eq) : a;
      const inline = eq > 0 ? a.slice(eq + 1) : null;
      if (BOOL.includes(name)) { opt[name] = true; continue; }
      if (MULTI.includes(name)) {
        const vals = inline != null ? [inline] : [];
        while (i + 1 < args.length && !args[i + 1].startsWith('--')) vals.push(args[++i]);
        if (!vals.length) throw usage(`argument ${name}: expected at least one argument`);
        opt[name] = (opt[name] || []).concat(vals);
        continue;
      }
      const v = inline != null ? inline : args[++i];
      if (v == null) throw usage(`argument ${name}: expected one argument`);
      if (name === '--exclude' || name === '--include') rules.push([name.slice(2), v]);
      opt[name] = v;
    }
    return { pos, opt, rules };
  }

  // aws globs: * matches across '/'.
  const awsGlob = (g) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
  const passes = (rules, rel) => rules.reduce((ok, [kind, g]) => (awsGlob(g).test(rel) ? kind === 'include' : ok), true);

  // ---------- S3 ----------
  const parseS3 = (u) => { const m = /^s3:\/\/([^/]+)\/?(.*)$/.exec(u); return m ? { bucket: m[1], key: m[2] } : null; };
  function getBucket(name, op) {
    const b = A.buckets.find((x) => x.name === name);
    if (!b) throw new AwsError('NoSuchBucket', op, 'The specified bucket does not exist');
    return b;
  }
  const UNITS = ['Bytes', 'KiB', 'MiB', 'GiB', 'TiB'];
  function human(n) {
    let u = 0;
    let x = n;
    while (x >= 1024 && u < UNITS.length - 1) { x /= 1024; u++; }
    return u ? `${x.toFixed(1)} ${UNITS[u]}` : `${n} Bytes`;
  }
  const objLine = (o, name, opt) => `${o.date} ${(opt['--human-readable'] ? human(o.size) : String(o.size)).padStart(10)} ${name}`;
  const byKey = (a, b) => order(a.key, b.key);
  const bodyOf = (b, o) => (o.body != null ? o.body : `(binary object s3://${b.name}/${o.key}, ${o.size} bytes — content not simulated)\n`);
  const sizeOf = (s) => new TextEncoder().encode(s).length;
  function putObject(b, key, body) {
    b.objects = b.objects.filter((o) => o.key !== key);
    b.objects.push({ key, size: sizeOf(body), date: NOW, body });
    b.objects.sort(byKey);
  }

  function s3ls(pos, opt) {
    if (!pos.length) return { lines: A.buckets.map((b) => `${b.created} ${b.name}`) };
    const u = parseS3(pos[0]);
    if (!u) throw usage(`s3 ls: give an S3 address like s3://${A.buckets[0].name}/ (got '${pos[0]}')`);
    const b = getBucket(u.bucket, 'ListObjectsV2');
    const objs = b.objects.filter((o) => o.key.startsWith(u.key)).sort(byKey);
    let lines;
    if (opt['--recursive']) lines = objs.map((o) => objLine(o, o.key, opt));
    else {
      const dir = u.key.slice(0, u.key.lastIndexOf('/') + 1);
      const pre = [];
      const files = [];
      objs.forEach((o) => {
        const rest = o.key.slice(dir.length);
        const k = rest.indexOf('/');
        if (k >= 0) { if (!pre.includes(rest.slice(0, k + 1))) pre.push(rest.slice(0, k + 1)); } else files.push(objLine(o, rest, opt));
      });
      lines = [...pre.map((p) => `${' '.repeat(27)}PRE ${p}`), ...files];
    }
    if (opt['--summarize']) {
      const shown = opt['--recursive'] ? objs : objs.filter((o) => !o.key.slice(u.key.lastIndexOf('/') + 1).includes('/'));
      const size = shown.reduce((s, o) => s + o.size, 0);
      lines.push('', `Total Objects: ${shown.length}`, `   Total Size: ${opt['--human-readable'] ? human(size) : size}`);
    }
    return { lines, status: lines.length ? 0 : 1 };
  }

  // Source -> destination pairs for cp / mv / sync. Each end: {s3: {bucket, key}} or {local: path}.
  function endpoint(arg, op) {
    const u = parseS3(arg);
    if (u) return { s3: u, bucket: getBucket(u.bucket, op), arg };
    return { local: Shell.norm(arg), arg };
  }
  const joinKey = (prefix, rel) => (prefix && !prefix.endsWith('/') ? prefix + '/' : prefix) + rel;
  const showLocal = (p, end) => (end.arg.startsWith('./') || end.arg === '.' ? './' : '') + p;
  const showS3 = (bucket, key) => `s3://${bucket}/${key}`;

  function listSource(src, recursive, rules) {
    if (src.s3) {
      if (recursive) {
        const prefix = src.s3.key && !src.s3.key.endsWith('/') ? src.s3.key + '/' : src.s3.key;
        return src.bucket.objects.filter((o) => o.key.startsWith(prefix))
          .map((o) => ({ rel: o.key.slice(prefix.length), obj: o })).filter((x) => passes(rules, x.rel));
      }
      const o = src.bucket.objects.find((x) => x.key === src.s3.key);
      if (!o) throw new AwsError('404', 'HeadObject', 'Not Found');
      return [{ rel: o.key.slice(o.key.lastIndexOf('/') + 1), obj: o }];
    }
    if (recursive) {
      if (!Shell.isDir(src.local)) throw usage(`The user-provided path ${src.arg} does not exist or is not a directory.`);
      const pre = src.local ? src.local + '/' : '';
      return Shell.filesUnder(src.local).map((p) => ({ rel: p.slice(pre.length), path: p })).filter((x) => passes(rules, x.rel));
    }
    if (Shell.isDir(src.local)) throw usage(`${src.arg} is a directory: add --recursive to copy all of it`);
    if (!Shell.isFile(src.local)) throw usage(`The user-provided path ${src.arg} does not exist.`);
    return [{ rel: Shell.basename(src.local), path: src.local }];
  }

  // Destination of one item: whole-name destinations (no trailing slash, not a dir, single file) keep their name.
  function target(dst, item, single) {
    if (dst.s3) {
      const k = dst.s3.key;
      return { s3: true, key: single && k && !k.endsWith('/') ? k : joinKey(k, item.rel) };
    }
    const d = dst.local;
    const asDir = !single || d === '' || Shell.isDir(d) || dst.arg.endsWith('/');
    return { s3: false, path: asDir ? (d ? d + '/' : '') + item.rel : d };
  }

  function transfer(src, dst, it, t, dry, kind) {
    const from = src.s3 ? showS3(src.bucket.name, it.obj.key) : showLocal(it.path, src);
    const to = t.s3 ? showS3(dst.bucket.name, t.key) : showLocal(t.path, dst);
    const label = kind || (src.s3 && t.s3 ? 'copy' : src.s3 ? 'download' : 'upload');
    if (!dry) {
      const body = src.s3 ? bodyOf(src.bucket, it.obj) : Shell.fileText(it.path);
      if (t.s3) {
        putObject(dst.bucket, t.key, body);
        if (src.s3 && it.obj.body == null) Object.assign(dst.bucket.objects.find((o) => o.key === t.key), { size: it.obj.size, body: undefined });
      } else Shell.writeFile(t.path, body);
    }
    return `${dry ? '(dryrun) ' : ''}${label}: ${from} to ${to}`;
  }

  function removeSource(src, it) {
    if (src.s3) src.bucket.objects = src.bucket.objects.filter((o) => o !== it.obj);
    else Shell.removeFile(it.path);
  }

  function s3cp(pos, opt, rules, move) {
    if (pos.length !== 2) throw usage(`s3 ${move ? 'mv' : 'cp'}: give SOURCE and DESTINATION, e.g. aws s3 cp notes/todo.txt s3://acme-tmp-uploads/`);
    const src = endpoint(pos[0], 'HeadObject');
    const dst = endpoint(pos[1], 'PutObject');
    if (!src.s3 && !dst.s3) throw usage('cp/mv: one side must be an s3:// address (for local copies use cp)');
    const items = listSource(src, opt['--recursive'], rules);
    const lines = items.map((it) => {
      const line = transfer(src, dst, it, target(dst, it, !opt['--recursive']), opt['--dryrun'], move ? 'move' : null);
      if (move && !opt['--dryrun']) removeSource(src, it);
      return line;
    });
    return { lines };
  }

  function s3sync(pos, opt, rules) {
    if (pos.length !== 2) throw usage('s3 sync: give SOURCE and DESTINATION directories, e.g. aws s3 sync reports s3://acme-backups/reports');
    const src = endpoint(pos[0], 'ListObjectsV2');
    const dst = endpoint(pos[1], 'ListObjectsV2');
    if (!src.s3 && !dst.s3) throw usage('sync: one side must be an s3:// address');
    const items = listSource(src, true, rules);
    const existing = dst.s3 || Shell.isDir(dst.local) ? listSource(dst, true, rules) : [];
    const sizeAt = (x) => (x.obj ? x.obj.size : sizeOf(Shell.fileText(x.path)));
    const lines = [];
    items.forEach((it) => {
      const there = existing.find((x) => x.rel === it.rel);
      if (!there || sizeAt(there) !== sizeAt(it)) lines.push(transfer(src, dst, it, target(dst, it, false), opt['--dryrun']));
    });
    if (opt['--delete']) {
      existing.filter((x) => !items.some((it) => it.rel === x.rel)).forEach((x) => {
        lines.push(`${opt['--dryrun'] ? '(dryrun) ' : ''}delete: ${x.obj ? showS3(dst.bucket.name, x.obj.key) : showLocal(x.path, dst)}`);
        if (!opt['--dryrun']) removeSource(dst, x);
      });
    }
    return { lines };
  }

  function s3rm(pos, opt, rules) {
    const u = pos.length === 1 && parseS3(pos[0]);
    if (!u) throw usage('s3 rm: give one s3:// address, e.g. aws s3 rm s3://acme-app-logs/logs/2026/10/29/app.log');
    const b = getBucket(u.bucket, 'DeleteObject');
    const gone = opt['--recursive']
      ? b.objects.filter((o) => o.key.startsWith(u.key) && passes(rules, o.key.slice(u.key.length).replace(/^\//, '')))
      : [{ key: u.key }];
    if (!opt['--dryrun']) b.objects = b.objects.filter((o) => !gone.some((g) => g.key === o.key));
    return { lines: gone.map((o) => `${opt['--dryrun'] ? '(dryrun) ' : ''}delete: ${showS3(b.name, o.key)}`) };
  }

  function s3mb(pos) {
    const u = pos.length === 1 && parseS3(pos[0]);
    if (!u || u.key) throw usage('s3 mb: give a bucket address, e.g. aws s3 mb s3://acme-reports');
    if (!/^[a-z0-9][a-z0-9.-]{2,62}$/.test(u.bucket)) {
      return { lines: [], err: [`make_bucket failed: s3://${u.bucket} An error occurred (InvalidBucketName) when calling the CreateBucket operation: The specified bucket is not valid.`], status: 1 };
    }
    if (A.buckets.some((b) => b.name === u.bucket)) {
      return { lines: [], err: [`make_bucket failed: s3://${u.bucket} An error occurred (BucketAlreadyOwnedByYou) when calling the CreateBucket operation: Your previous request to create the named bucket succeeded and you already own it.`], status: 1 };
    }
    A.buckets.push({ name: u.bucket, created: NOW, objects: [] });
    A.buckets.sort((a, b) => order(a.name, b.name));
    return { lines: [`make_bucket: ${u.bucket}`] };
  }

  function s3rb(pos, opt) {
    const u = pos.length === 1 && parseS3(pos[0]);
    if (!u || u.key) throw usage('s3 rb: give a bucket address, e.g. aws s3 rb s3://acme-tmp-uploads');
    const b = getBucket(u.bucket, 'DeleteBucket');
    const lines = [];
    if (b.objects.length) {
      if (!opt['--force']) {
        return { lines: [], err: [`remove_bucket failed: s3://${b.name} An error occurred (BucketNotEmpty) when calling the DeleteBucket operation: The bucket you tried to delete is not empty`], status: 1 };
      }
      b.objects.forEach((o) => lines.push(`delete: ${showS3(b.name, o.key)}`));
    }
    A.buckets = A.buckets.filter((x) => x !== b);
    lines.push(`remove_bucket: ${b.name}`);
    return { lines };
  }

  function s3presign(pos, opt) {
    const u = pos.length === 1 && parseS3(pos[0]);
    if (!u || !u.key) throw usage('s3 presign: give an object address, e.g. aws s3 presign s3://acme-website/index.html');
    const exp = opt['--expires-in'] || '3600';
    const region = opt['--region'] || A.region;
    return { lines: [`https://${u.bucket}.s3.${region}.amazonaws.com/${u.key}?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIA4XKZT5EXAMPLE7QXA%2F20261031%2F${region}%2Fs3%2Faws4_request&X-Amz-Date=20261031T083000Z&X-Amz-Expires=${exp}&X-Amz-SignedHeaders=host&X-Amz-Signature=${hex(u.bucket + u.key + exp, 64)}`] };
  }

  const etag = (b, o) => `"${hex(b + o.key + o.size, 32)}"`;
  const s3api = {
    'list-buckets': () => ({ op: 'ListBuckets', data: {
      Buckets: A.buckets.map((b) => ({ Name: b.name, CreationDate: iso(b.created) })),
      Owner: { DisplayName: A.user, ID: hex(A.account, 64) },
    } }),
    'list-objects-v2': (pos, opt) => {
      if (!opt['--bucket']) throw usage('the following arguments are required: --bucket');
      const b = getBucket(opt['--bucket'], 'ListObjectsV2');
      const prefix = opt['--prefix'] || '';
      const objs = b.objects.filter((o) => o.key.startsWith(prefix)).sort(byKey);
      const data = {};
      if (objs.length) data.Contents = objs.map((o) => ({ Key: o.key, LastModified: iso(o.date), ETag: etag(b.name, o), Size: o.size, StorageClass: 'STANDARD' }));
      Object.assign(data, { Name: b.name, Prefix: prefix, MaxKeys: 1000, KeyCount: objs.length });
      return { op: 'ListObjectsV2', data };
    },
    'head-object': (pos, opt) => {
      if (!opt['--bucket'] || !opt['--key']) throw usage('the following arguments are required: --bucket, --key');
      const b = getBucket(opt['--bucket'], 'HeadObject');
      const o = b.objects.find((x) => x.key === opt['--key']);
      if (!o) throw new AwsError('404', 'HeadObject', 'Not Found');
      return { op: 'HeadObject', data: {
        AcceptRanges: 'bytes', LastModified: new Date(iso(o.date)).toUTCString(), ContentLength: o.size, ETag: etag(b.name, o),
        ContentType: /\.html$/.test(o.key) ? 'text/html' : /\.css$/.test(o.key) ? 'text/css' : /\.png$/.test(o.key) ? 'image/png' : 'binary/octet-stream',
        ServerSideEncryption: 'AES256', Metadata: {},
      } };
    },
  };

  // ---------- EC2 ----------
  const STATE_CODE = { pending: 0, running: 16, 'shutting-down': 32, terminated: 48, stopping: 64, stopped: 80 };
  const stateOf = (name) => ({ Code: STATE_CODE[name], Name: name });
  const SUBNET = { 'eu-central-1a': 'subnet-0a1a2b3c', 'eu-central-1b': 'subnet-0b1b2c3d', 'eu-central-1c': 'subnet-0c1c2d3e' };
  function instJson(i) {
    const o = {
      AmiLaunchIndex: 0, ImageId: i.ami, InstanceId: i.id, InstanceType: i.type, KeyName: 'acme-key', LaunchTime: i.launch,
      Placement: { AvailabilityZone: i.az, Tenancy: 'default' }, PrivateIpAddress: i.ip,
    };
    if (i.pub && i.state === 'running') o.PublicIpAddress = i.pub;
    Object.assign(o, { State: stateOf(i.state), SubnetId: SUBNET[i.az], VpcId: 'vpc-0a1b2c3d', Tags: Object.entries(i.tags).map(([Key, Value]) => ({ Key, Value })) });
    return o;
  }

  // --filters Name=instance-state-name,Values=running,stopped
  function parseFilter(f) {
    const m = /^Name=([^,]+),Values=(.+)$/.exec(f);
    if (!m) throw usage(`argument --filters: expected Name=NAME,Values=V1,V2 (got '${f}')`);
    return { name: m[1], values: m[2].split(',') };
  }
  function filterValue(i, name) {
    if (name.startsWith('tag:')) return i.tags[name.slice(4)];
    const map = {
      'instance-state-name': i.state, 'instance-type': i.type, 'availability-zone': i.az, 'instance-id': i.id,
      'private-ip-address': i.ip, 'ip-address': i.pub, 'image-id': i.ami,
    };
    if (name === 'tag-key') return Object.keys(i.tags);
    if (!(name in map)) throw new AwsError('InvalidParameterValue', 'DescribeInstances', `The filter '${name}' is invalid`);
    return map[name];
  }
  const matchesFilter = (i, f) => {
    const v = filterValue(i, f.name);
    const vs = Array.isArray(v) ? v : [v];
    return f.values.some((g) => vs.some((x) => x != null && awsGlob(g).test(x)));
  };

  function regionInstances(opt, op) {
    const region = opt['--region'] || A.region;
    const list = region === A.region ? A.instances : [];
    const ids = opt['--instance-ids'];
    if (ids) {
      const bad = ids.find((id) => !list.some((i) => i.id === id));
      if (bad) throw new AwsError(/^i-[0-9a-f]+$/.test(bad) ? 'InvalidInstanceID.NotFound' : 'InvalidInstanceID.Malformed', op, `The instance ID '${bad}' ${/^i-[0-9a-f]+$/.test(bad) ? 'does not exist' : 'is malformed'}`);
      return list.filter((i) => ids.includes(i.id));
    }
    return list;
  }

  function describeInstances(pos, opt) {
    const filters = (opt['--filters'] || []).map(parseFilter);
    const hits = regionInstances(opt, 'DescribeInstances').filter((i) => filters.every((f) => matchesFilter(i, f)));
    const res = [];
    hits.forEach((i) => {
      let r = res.find((x) => x.ReservationId === i.res);
      if (!r) { r = { Groups: [], Instances: [], OwnerId: A.account, ReservationId: i.res }; res.push(r); }
      r.Instances.push(instJson(i));
    });
    return { op: 'DescribeInstances', data: { Reservations: res } };
  }

  // start / stop / terminate: [allowed from-states, state shown in the answer, state afterwards, answer key, op]
  const CHANGE = {
    'start-instances': [['stopped', 'running'], 'pending', 'running', 'StartingInstances', 'StartInstances'],
    'stop-instances': [['running', 'stopped'], 'stopping', 'stopped', 'StoppingInstances', 'StopInstances'],
    'terminate-instances': [['running', 'stopped', 'terminated'], 'shutting-down', 'terminated', 'TerminatingInstances', 'TerminateInstances'],
  };
  function changeState(sub) {
    return (pos, opt) => {
      const [from, shown, after, key, op] = CHANGE[sub];
      if (!opt['--instance-ids']) throw usage('the following arguments are required: --instance-ids');
      const list = regionInstances(opt, op);
      const bad = list.find((i) => !from.includes(i.state));
      if (bad) throw new AwsError('IncorrectInstanceState', op, `The instance '${bad.id}' is not in a state from which it can be ${sub.split('-')[0]}ed.`);
      if (opt['--dry-run']) throw new AwsError('DryRunOperation', op, 'Request would have succeeded, but DryRun flag is set.');
      const data = { [key]: list.map((i) => {
        const prev = i.state;
        const now = prev === after ? after : shown;
        i.state = after;
        return { CurrentState: stateOf(now), InstanceId: i.id, PreviousState: stateOf(prev) };
      }) };
      return { op, data };
    };
  }

  const REGIONS = ['eu-central-1', 'eu-west-1', 'eu-north-1', 'us-east-1', 'us-east-2', 'us-west-2', 'ap-southeast-1'];

  // ---------- operations ----------
  // 'service op': [fn, options]; fn returns {lines, err?, status?} (s3 / logs tail / configure) or {data, op} (API calls).
  const OPS = {
    's3 ls': [(p, o) => s3ls(p, o), ['--recursive', '--human-readable', '--summarize']],
    's3 cp': [(p, o, r) => s3cp(p, o, r, false), ['--recursive', '--dryrun', '--exclude', '--include']],
    's3 mv': [(p, o, r) => s3cp(p, o, r, true), ['--recursive', '--dryrun', '--exclude', '--include']],
    's3 sync': [s3sync, ['--delete', '--dryrun', '--exclude', '--include']],
    's3 rm': [s3rm, ['--recursive', '--dryrun', '--exclude', '--include']],
    's3 mb': [s3mb, []],
    's3 rb': [s3rb, ['--force']],
    's3 presign': [s3presign, ['--expires-in']],
    's3api list-buckets': [s3api['list-buckets'], []],
    's3api list-objects-v2': [s3api['list-objects-v2'], ['--bucket', '--prefix']],
    's3api head-object': [s3api['head-object'], ['--bucket', '--key']],
    'ec2 describe-instances': [describeInstances, ['--instance-ids', '--filters']],
    'ec2 start-instances': [changeState('start-instances'), ['--instance-ids', '--dry-run']],
    'ec2 stop-instances': [changeState('stop-instances'), ['--instance-ids', '--dry-run']],
    'ec2 terminate-instances': [changeState('terminate-instances'), ['--instance-ids', '--dry-run']],
    'ec2 describe-regions': [() => ({ op: 'DescribeRegions', data: { Regions: REGIONS.map((r) => ({ Endpoint: `ec2.${r}.amazonaws.com`, RegionName: r, OptInStatus: 'opt-in-not-required' })) } }), []],
    'sts get-caller-identity': [() => ({ op: 'GetCallerIdentity', data: { UserId: A.userId, Account: A.account, Arn: `arn:aws:iam::${A.account}:user/${A.user}` } }), []],
    'iam list-users': [() => ({ op: 'ListUsers', data: { Users: A.users.map(userJson) } }), []],
    'iam get-user': [(p, o) => {
      const name = o['--user-name'] || A.user;
      const u = A.users.find((x) => x.name === name);
      if (!u) throw new AwsError('NoSuchEntity', 'GetUser', `The user with name ${name} cannot be found.`);
      return { op: 'GetUser', data: { User: userJson(u) } };
    }, ['--user-name']],
    'logs describe-log-groups': [(p, o) => ({ op: 'DescribeLogGroups', data: { logGroups: logGroups(o)
      .filter(([n]) => n.startsWith(o['--log-group-name-prefix'] || ''))
      .map(([n, g]) => ({ logGroupName: n, creationTime: g.created, metricFilterCount: 0, arn: `arn:aws:logs:${A.region}:${A.account}:log-group:${n}:*`, storedBytes: g.bytes })) } }), ['--log-group-name-prefix']],
    'logs tail': [logsTail, ['--since', '--filter-pattern', '--format', '--follow']],
    'logs filter-log-events': [(p, o) => {
      if (!o['--log-group-name']) throw usage('the following arguments are required: --log-group-name');
      const evs = logEvents(o['--log-group-name'], o['--filter-pattern'], o, 'FilterLogEvents');
      return { op: 'FilterLogEvents', data: { events: evs.map(([t, s, m], k) => ({ logStreamName: s, timestamp: Date.parse(t), message: m, ingestionTime: Date.parse(t) + 210, eventId: hex(t + k, 24) })), searchedLogStreams: [] } };
    }, ['--log-group-name', '--filter-pattern']],
    'configure list': [() => ({ lines: [
      '      Name                    Value             Type    Location',
      '      ----                    -----             ----    --------',
      '   profile                <not set>             None    None',
      'access_key     ****************7QXA shared-credentials-file',
      'secret_key     ****************k2Lm shared-credentials-file',
      `    region             ${A.region}      config-file    ~/.aws/config`,
    ] }), []],
    'configure get': [(p) => {
      const v = { region: A.region, output: 'json' }[p[0]];
      return v ? { lines: [v] } : { lines: [], status: 1 };
    }, []],
  };

  function userJson(u) {
    const o = { Path: '/', UserName: u.name, UserId: u.id, Arn: `arn:aws:iam::${A.account}:user/${u.name}`, CreateDate: u.created };
    if (u.lastUsed) o.PasswordLastUsed = u.lastUsed;
    return o;
  }

  const logGroups = (opt) => ((opt['--region'] || A.region) === A.region ? Object.entries(A.logs) : []);
  // Filter pattern: every plain term must appear, at least one ?term, no -term; "quoted phrase" = one term.
  function logEvents(group, pattern, opt, op) {
    const g = logGroups(opt).find(([n]) => n === group);
    if (!g) throw new AwsError('ResourceNotFoundException', op, 'The specified log group does not exist.');
    const terms = (pattern || '').match(/[?-]?"[^"]*"|\S+/g) || [];
    const plain = (x) => x.replace(/^[?-]/, '').replace(/^"|"$/g, '');
    const all = terms.filter((x) => !/^[?-]/.test(x)).map(plain);
    const any = terms.filter((x) => x.startsWith('?')).map(plain);
    const none = terms.filter((x) => x.startsWith('-')).map(plain);
    return g[1].events.filter(([, , m]) => all.every((x) => m.includes(x)) && (!any.length || any.some((x) => m.includes(x))) && !none.some((x) => m.includes(x)));
  }
  function logsTail(pos, opt) {
    if (pos.length !== 1) throw usage('logs tail: give one log group name, e.g. aws logs tail /ecs/web');
    const fmt = opt['--format'] || 'detailed';
    if (!['detailed', 'short'].includes(fmt)) throw usage(`argument --format: Invalid choice: '${fmt}' (choose from 'detailed', 'short', 'json')`);
    const evs = logEvents(pos[0], opt['--filter-pattern'], opt, 'FilterLogEvents');
    return { lines: evs.map(([t, s, m]) => (fmt === 'short' ? `${t.slice(0, 19)} ${m}` : `${t} ${s} ${m}`)) };
  }

  const SERVICES = [...new Set(Object.keys(OPS).map((k) => k.split(' ')[0]))];
  const opsOf = (svc) => Object.keys(OPS).filter((k) => k.startsWith(svc + ' ')).map((k) => k.split(' ')[1]);

  function aws(args) {
    const { pos, opt, rules } = parseArgs(args);
    if (opt['--version']) return { out: txt(['aws-cli/2.17.0 Python/3.11.9 Linux/6.8 exe/x86_64 (trainer)']), err: [], status: 0 };
    if (!pos.length || pos[0] === 'help') {
      return { out: txt(['usage: aws [options] <command> <subcommand> [<subcommand> ...] [parameters]', '', `Services in this trainer: ${SERVICES.join(' ')}`, 'Try: aws s3 ls · aws sts get-caller-identity · aws ec2 describe-instances', 'Press Help (F1) to have any aws command explained.']), err: [], status: 0 };
    }
    if (opt['--profile'] && opt['--profile'] !== 'default') throw new ShellError(`The config profile (${opt['--profile']}) could not be found`);
    const svc = pos[0];
    if (!SERVICES.includes(svc)) throw usage(`argument command: Invalid choice '${svc}'. Services in this trainer: ${SERVICES.join(', ')}`);
    if (svc === 'configure' && !pos[1]) throw new ShellError('aws configure asks for keys interactively — not in this trainer. Try: aws configure list');
    if (!pos[1] || pos[1] === 'help') return { out: txt([`aws ${svc} operations in this trainer: ${opsOf(svc).join(' ')}`]), err: [], status: 0 };
    const entry = OPS[svc + ' ' + pos[1]];
    if (!entry) throw usage(`argument operation: Invalid choice '${pos[1]}'. ${svc} operations in this trainer: ${opsOf(svc).join(', ')}`);
    const [fn, allowed] = entry;
    const unknown = Object.keys(opt).filter((k) => !allowed.includes(k) && !GLOBAL.includes(k));
    if (unknown.length) throw usage(`Unknown options: ${unknown.join(', ')}`);
    try {
      const res = fn(pos.slice(2), opt, rules);
      const lines = res.lines || render(res, opt);
      return { out: txt(lines), err: res.err || [], status: res.status || 0 };
    } catch (e) {
      if (e instanceof AwsError) return { out: [], err: [e.message], status: 254 };
      throw e;
    }
  }
  Shell.register('aws', aws);

  // State fingerprint for tasks checked by account state (also local files: downloads write them).
  function snapshot() {
    return JSON.stringify({
      b: A.buckets.map((b) => [b.name, b.objects.map((o) => `${o.key}:${o.size}`)]),
      i: A.instances.map((i) => i.state),
      f: Shell.FILE_LIST.map((p) => `${p}:${Shell.fileText(p).length}`),
    });
  }
  window.Aws = { snapshot, query, isS3: (w) => !!parseS3(w), SERVICES };

  // ---------- reference ----------
  // subcommands: one per "service operation".
  Shell.doc('aws', {
    group: 'Data & cloud', synopsis: 'aws [GLOBAL OPTIONS] SERVICE OPERATION [OPTIONS] [ARGS…]', summary: 'Amazon Web Services from the terminal: one command, a service (s3, ec2, …), an operation.',
    services: {
      s3: 'S3: object storage — buckets hold files ("objects") under keys like <code>logs/app.log</code>. High-level, file-like commands.',
      s3api: 'S3 API: the raw S3 calls, JSON answers — for <code>--query</code>.',
      ec2: 'EC2: virtual servers ("instances").',
      sts: 'STS: who am I (which account, which user).',
      iam: 'IAM: users and permissions.',
      logs: 'CloudWatch Logs: log groups of services and functions.',
      configure: 'Your local CLI settings: keys, default region, output format.',
    },
    flags: [
      { f: '--query', arg: 'JMESPATH', d: 'Pick and filter fields of the JSON answer, e.g. <code>Reservations[].Instances[].InstanceId</code>.', ex: "aws ec2 describe-instances --query 'Reservations[].Instances[].InstanceId'" },
      { f: '--output', arg: 'FORMAT', d: '<code>json</code> (default), <code>text</code> (tab-separated, good for grep / awk / xargs), <code>table</code>.', ex: 'aws ec2 describe-regions --output text' },
      { f: '--region', arg: 'REGION', d: 'Override the default region (<code>eu-central-1</code> here). Regional resources live in one region only.', ex: 'aws ec2 describe-instances --region us-east-1' },
      { f: '--profile', arg: 'NAME', d: 'Use another set of credentials from <code>~/.aws/credentials</code>. Only <code>default</code> here.' },
      { f: '--no-cli-pager', d: 'Print directly instead of opening a pager (less).' },
      { f: '--version', d: 'CLI version.', ex: 'aws --version' },
      { f: '--debug', d: 'Log every HTTP request.', real: true },
    ],
    subcommands: [
      { name: 's3 ls', d: 'List buckets, or objects under an <code>s3://bucket/prefix</code>. <code>PRE</code> = a "folder" (common key prefix).', flags: [
        { f: '--recursive', d: 'Every object below, full keys.', ex: 'aws s3 ls s3://acme-app-logs --recursive' },
        { f: '--human-readable', d: 'Sizes as KiB / MiB.', ex: 'aws s3 ls s3://acme-backups/db/ --human-readable' },
        { f: '--summarize', d: 'Append object count and total size.', ex: 'aws s3 ls s3://acme-backups --recursive --human-readable --summarize' },
      ], ex: [['aws s3 ls', 'All buckets.'], ['aws s3 ls s3://acme-app-logs/logs/2026/10/', 'One "folder".']] },
      { name: 's3 cp', d: 'Copy: local → S3 (upload), S3 → local (download), S3 → S3.', flags: [
        { f: '--recursive', d: 'A whole directory / prefix.', ex: 'aws s3 cp reports s3://acme-backups/reports --recursive' },
        { f: '--exclude / --include', arg: 'GLOB', d: 'Filter files; later rules win. <code>--exclude "*" --include "*.csv"</code> = only CSVs.', ex: 'aws s3 cp . s3://acme-backups/csv --recursive --exclude "*" --include "*.csv"' },
        { f: '--dryrun', d: 'Show what would happen, change nothing.' },
      ], ex: [['aws s3 cp notes/todo.txt s3://acme-tmp-uploads/', 'Upload one file.'], ['aws s3 cp s3://acme-app-logs/logs/2026/10/31/error.log .', 'Download one file.']] },
      { name: 's3 mv', d: 'Like <code>cp</code>, then delete the source.', flags: [{ f: '--recursive', d: 'A whole prefix.' }], ex: [['aws s3 mv s3://acme-app-logs/archive/2025-logs.tar.gz s3://acme-backups/archive/', 'Move between buckets.']] },
      { name: 's3 sync', d: 'Copy only new or changed files (by size) from a directory / prefix to another.', flags: [
        { f: '--delete', d: 'Also delete files at the destination that no longer exist at the source.' },
        { f: '--dryrun', d: 'Show what would be copied.', ex: 'aws s3 sync reports s3://acme-backups/reports --dryrun' },
        { f: '--exclude / --include', arg: 'GLOB', d: 'Filter files.' },
      ], ex: [['aws s3 sync reports s3://acme-backups/reports', 'Back up a directory.']] },
      { name: 's3 rm', d: 'Delete objects. S3 has no trash.', flags: [
        { f: '--recursive', d: 'Everything under a prefix.', ex: 'aws s3 rm s3://acme-app-logs/logs/2026/10/29/ --recursive' },
        { f: '--dryrun', d: 'Show what would be deleted.' },
        { f: '--exclude / --include', arg: 'GLOB', d: 'Filter keys.' },
      ], ex: [] },
      { name: 's3 mb', d: 'Make a bucket. Names are global across all AWS accounts: lowercase, digits, <code>-</code> <code>.</code>.', flags: [], ex: [['aws s3 mb s3://acme-reports', 'New bucket.']] },
      { name: 's3 rb', d: 'Remove an empty bucket.', flags: [{ f: '--force', d: 'Delete all its objects first.' }], ex: [['aws s3 rb s3://acme-tmp-uploads', 'Remove an empty bucket.']] },
      { name: 's3 presign', d: 'Temporary download link for a private object.', flags: [{ f: '--expires-in', arg: 'SECONDS', d: 'Default 3600.', ex: 'aws s3 presign s3://acme-website/index.html --expires-in 600' }], ex: [] },
      { name: 's3api list-buckets', d: 'Buckets as JSON.', flags: [], ex: [["aws s3api list-buckets --query 'Buckets[].Name' --output text", 'Just names.']] },
      { name: 's3api list-objects-v2', d: 'Objects of a bucket as JSON: Key, Size, LastModified, ….', flags: [
        { f: '--bucket', arg: 'NAME', d: 'Bucket (required).', ex: 'aws s3api list-objects-v2 --bucket acme-backups' },
        { f: '--prefix', arg: 'P', d: 'Only keys starting with P.' },
      ], ex: [["aws s3api list-objects-v2 --bucket acme-app-logs --query 'Contents[?Size > `1000000`].Key'", 'Objects over 1 MB.']] },
      { name: 's3api head-object', d: 'Metadata of one object (size, type, ETag) without downloading it.', flags: [{ f: '--bucket', arg: 'NAME', d: 'Bucket.' }, { f: '--key', arg: 'KEY', d: 'Object key.' }], ex: [] },
      { name: 'ec2 describe-instances', d: 'Instances with all details, grouped in reservations (launches).', flags: [
        { f: '--instance-ids', arg: 'ID…', d: 'Only these instances.' },
        { f: '--filters', arg: 'Name=N,Values=V…', d: 'Server-side filter: <code>instance-state-name</code>, <code>instance-type</code>, <code>availability-zone</code>, <code>tag:KEY</code>, <code>tag-key</code>, <code>instance-id</code>, <code>private-ip-address</code>. Values may use <code>*</code>.', ex: 'aws ec2 describe-instances --filters Name=tag:env,Values=prod' },
      ], ex: [] },
      { name: 'ec2 start-instances', d: 'Start stopped instances.', flags: [{ f: '--instance-ids', arg: 'ID…', d: 'Which (required).' }, { f: '--dry-run', d: 'Check permissions only: answers DryRunOperation if it would work.' }], ex: [] },
      { name: 'ec2 stop-instances', d: 'Stop running instances (disk kept, no compute cost).', flags: [{ f: '--instance-ids', arg: 'ID…', d: 'Which (required).' }, { f: '--dry-run', d: 'Check only.' }], ex: [] },
      { name: 'ec2 terminate-instances', d: 'Delete instances for good.', flags: [{ f: '--instance-ids', arg: 'ID…', d: 'Which (required).' }, { f: '--dry-run', d: 'Check only.' }], ex: [] },
      { name: 'ec2 describe-regions', d: 'All regions available to the account.', flags: [], ex: [["aws ec2 describe-regions --query 'Regions[].RegionName' --output text", 'Region names.']] },
      { name: 'sts get-caller-identity', d: 'Which account and user your credentials belong to. First command to run.', flags: [], ex: [['aws sts get-caller-identity', 'Who am I?']] },
      { name: 'iam list-users', d: 'IAM users of the account.', flags: [], ex: [["aws iam list-users --query 'Users[].UserName' --output text", 'Just names.']] },
      { name: 'iam get-user', d: 'One user (default: you).', flags: [{ f: '--user-name', arg: 'NAME', d: 'Which user.' }], ex: [] },
      { name: 'logs describe-log-groups', d: 'Log groups (one per service / function).', flags: [{ f: '--log-group-name-prefix', arg: 'P', d: 'Only names starting with P.', ex: 'aws logs describe-log-groups --log-group-name-prefix /ecs' }], ex: [] },
      { name: 'logs tail', d: 'Print the events of a log group — like <code>tail</code> for CloudWatch.', flags: [
        { f: '--filter-pattern', arg: 'P', d: 'Only matching events: <code>ERROR</code> must contain, <code>?A ?B</code> either, <code>-x</code> must not, <code>"a b"</code> phrase.', ex: 'aws logs tail /ecs/web --filter-pattern ERROR' },
        { f: '--format', arg: 'short|detailed', d: '<code>short</code>: time and message only.', ex: 'aws logs tail /ecs/web --format short' },
        { f: '--since', arg: 'DURATION', d: 'How far back, e.g. <code>1h</code>, <code>30m</code>. Accepted, ignored here.' },
        { f: '--follow', d: 'Keep printing new events (like <code>tail -f</code>). Here: prints once.' },
      ], ex: [['aws logs tail /ecs/web | grep ERROR', 'Filter with grep instead.']] },
      { name: 'logs filter-log-events', d: 'Matching events as JSON.', flags: [{ f: '--log-group-name', arg: 'NAME', d: 'Group (required).' }, { f: '--filter-pattern', arg: 'P', d: 'Same syntax as <code>logs tail</code>.' }], ex: [] },
      { name: 'configure list', d: 'Which credentials and region the CLI uses, and where they come from.', flags: [], ex: [['aws configure list', 'Current settings.']] },
      { name: 'configure get', d: 'One setting: <code>region</code>, <code>output</code>.', flags: [], ex: [['aws configure get region', 'Default region.']] },
      { name: 'lambda list-functions', d: 'Lambda functions.', flags: [], ex: [], real: true },
      { name: 'ssm start-session', d: 'Shell on an instance without SSH.', flags: [{ f: '--target', arg: 'ID', d: 'Instance ID.' }], ex: [], real: true },
    ],
    recipes: [
      ["aws ec2 describe-instances --query 'Reservations[].Instances[].[InstanceId,State.Name]' --output text", 'ID and state per line.'],
      ["aws ec2 describe-instances --filters Name=instance-state-name,Values=stopped --query 'Reservations[].Instances[].InstanceId' --output text", 'IDs of stopped instances.'],
      ["aws ec2 describe-instances --query 'Reservations[].Instances[].InstanceId' --output text | wc -w", 'Count instances.'],
      ['aws s3 ls s3://acme-backups --recursive | sort -k3 -n | tail -n 1', 'Largest object.'],
      ['aws logs tail /ecs/web | grep ERROR | wc -l', 'Count errors.'],
    ],
    seeAlso: ['grep', 'awk', 'xargs'],
    notes: [
      'Every API answer is JSON. <code>--query</code> picks from it (JMESPath), <code>--output text</code> makes it pipe-friendly.',
      '<code>--filters</code> filters on the AWS side; <code>--query</code> filters the answer on your machine.',
      'JMESPath here: <code>a.b</code> · <code>[0]</code> · <code>[]</code> flatten · <code>[*]</code> · <code>[?State.Name==\'running\']</code> · <code>[a,b]</code> · <code>{Id:a}</code> · <code>|</code> · literals <code>\'text\'</code> and <code>`123`</code> · <code>length() contains() starts_with() sort_by(list, &amp;key) join()</code>.',
    ],
  });
})();
