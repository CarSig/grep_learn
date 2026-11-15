// Text and file commands: cat ls sort uniq wc cut head tail echo.
(function () {
  'use strict';

  const { ShellError, parseFlags, txt, readInputs, isFile, isDir, readFile, children, norm } = Shell;

  Shell.register('cat', function cat(args, stdin) {
    const { flags, files } = parseFlags(args, 'cat', 'nA');
    const err = [];
    let lines = readInputs('cat', files, stdin, err);
    if (flags.A) lines = lines.map((l) => l.replace(/\t/g, '^I') + '$');
    if (flags.n) lines = lines.map((l, i) => String(i + 1).padStart(6) + '\t' + l);
    return { out: txt(lines), err, status: err.length ? 1 : 0 };
  });

  Shell.register('ls', function ls(args) {
    const { flags, files } = parseFlags(args, 'ls', '1aR');
    const targets = files.length ? files : ['.'];
    const out = [];
    const err = [];
    const fileArgs = targets.filter((t) => isFile(t)).sort();
    const dirArgs = targets.filter((t) => !isFile(t) && isDir(t)).sort();
    targets.filter((t) => !isFile(t) && !isDir(t)).forEach((t) => err.push(`ls: ${t}: No such file or directory`));
    fileArgs.forEach((t) => out.push({ text: t }));
    const headers = targets.length > 1;
    const list = (t) => {
      if (headers || flags.R) { if (out.length) out.push({ text: '' }); out.push({ text: t + ':' }); }
      if (flags.a) out.push({ text: '.', dir: true }, { text: '..', dir: true });
      const kids = children(t).filter((c) => flags.a || !c.name.startsWith('.'));
      kids.forEach((c) => out.push({ text: c.name, dir: c.dir }));
      if (flags.R) kids.filter((c) => c.dir).forEach((c) => list(t.replace(/\/+$/, '') + '/' + c.name));
    };
    dirArgs.forEach(list);
    return { out, err, status: err.length ? 1 : 0 };
  });

  Shell.register('sort', function sort(args, stdin) {
    const { flags, files } = parseFlags(args, 'sort', 'rnuhf', { k: 'key', t: 'str' });
    const err = [];
    let lines = readInputs('sort', files, stdin, err).slice();
    const num = (s) => { const m = s.match(/^\s*-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : 0; };
    const human = (s) => { const m = s.match(/^\s*(\d+(?:\.\d+)?)([KMGTkmgt]?)/); return m ? parseFloat(m[1]) * 1024 ** ('KMGT'.indexOf(m[2].toUpperCase()) + 1) : 0; };
    const cmpStr = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
    // -k N[,M]: compare from field N (to M); fields split on -t or on runs of blanks.
    const key = (s) => {
      if (!flags.k) return s;
      const [from, to] = flags.k.split(',').map(Number);
      const f = flags.t ? s.split(flags.t) : s.trim().split(/\s+/);
      return f.slice(from - 1, to || f.length).join(flags.t || ' ');
    };
    const fold = (s) => (flags.f ? s.toLowerCase() : s);
    const cmp = flags.h ? (a, b) => human(key(a)) - human(key(b)) || cmpStr(a, b)
      : flags.n ? (a, b) => num(key(a)) - num(key(b)) || cmpStr(a, b)
        : (a, b) => cmpStr(fold(key(a)), fold(key(b))) || cmpStr(a, b);
    lines.sort(cmp);
    if (flags.r) lines.reverse();
    if (flags.u) lines = lines.filter((l, i) => i === 0 || l !== lines[i - 1]);
    return { out: txt(lines), err, status: 0 };
  });

  Shell.register('uniq', function uniq(args, stdin) {
    const { flags, files } = parseFlags(args, 'uniq', 'cdui');
    const err = [];
    const lines = readInputs('uniq', files, stdin, err);
    const groups = [];
    lines.forEach((l) => {
      const g = groups[groups.length - 1];
      const same = (x, y) => (flags.i ? x.toLowerCase() === y.toLowerCase() : x === y);
      if (g && same(g.line, l)) g.n++;
      else groups.push({ line: l, n: 1 });
    });
    const out = groups
      .filter((g) => (flags.d ? g.n > 1 : flags.u ? g.n === 1 : true))
      .map((g) => (flags.c ? String(g.n).padStart(7) + ' ' + g.line : g.line));
    return { out: txt(out), err, status: 0 };
  });

  Shell.register('wc', function wc(args, stdin) {
    const { flags, files } = parseFlags(args, 'wc', 'lwcm');
    const err = [];
    const count = (lines) => ({
      l: lines.length,
      w: lines.reduce((n, l) => n + (l.match(/\S+/g) || []).length, 0),
      c: lines.reduce((n, l) => n + l.length + 1, 0),
    });
    const which = ['l', 'w', 'c'].filter((k) => flags[k] || (k === 'c' && flags.m));
    const cols = which.length ? which : ['l', 'w', 'c'];
    const fmt = (r, name) => {
      const nums = cols.map((k) => (cols.length > 1 || name ? String(r[k]).padStart(8) : String(r[k])));
      return nums.join('') + (name ? ' ' + name : '');
    };
    if (!files.length) {
      const lines = readInputs('wc', files, stdin, err);
      return { out: txt([fmt(count(lines))]), err, status: 0 };
    }
    const out = [];
    const tot = { l: 0, w: 0, c: 0 };
    files.forEach((f) => {
      const e = [];
      const lines = readInputs('wc', [f], null, e);
      if (e.length) { err.push(...e); return; }
      const r = count(lines);
      tot.l += r.l; tot.w += r.w; tot.c += r.c;
      out.push(fmt(r, f));
    });
    if (files.length > 1) out.push(fmt(tot, 'total'));
    return { out: txt(out), err, status: err.length ? 1 : 0 };
  });

  Shell.register('cut', function cut(args, stdin) {
    const { flags, files } = parseFlags(args, 'cut', '', { d: 'str', f: 'str', c: 'str' });
    if (!flags.f && !flags.c) throw new ShellError('cut: give the fields to keep, e.g. cut -d, -f 2 (or characters: cut -c 1-10)');
    const sep = flags.d || '\t';
    if (sep.length !== 1) throw new ShellError('cut: the delimiter must be a single character');
    const keep = cutList(flags.f || flags.c);
    const err = [];
    if (flags.c) return { out: txt(readInputs('cut', files, stdin, err).map((l) => [...l].filter((_, i) => keep(i + 1)).join(''))), err, status: err.length ? 1 : 0 };
    const out = readInputs('cut', files, stdin, err).map((l) => {
      if (!l.includes(sep)) return l;
      return l.split(sep).filter((_, i) => keep(i + 1)).join(sep);
    });
    return { out: txt(out), err, status: err.length ? 1 : 0 };
  });

  Shell.register('head', (args, stdin) => headTail('head', args, stdin));
  Shell.register('tail', (args, stdin) => headTail('tail', args, stdin));
  Shell.register('echo', (args) => {
    let esc = false;
    while (args.length && /^-[neE]+$/.test(args[0])) { const f = args.shift(); if (f.includes('e')) esc = true; if (f.includes('E')) esc = false; }
    let text = args.join(' ');
    if (esc) text = text.replace(/\\([nt\\])/g, (_, c) => (c === 'n' ? '\n' : c === 't' ? '\t' : '\\'));
    return { out: txt(text.split('\n')), err: [], status: 0 };
  });

  function headTail(cmd, args, stdin) {
    const { flags, files } = parseFlags(args, cmd, '', { n: 'num', c: 'num' });
    const n = flags.n ? parseInt(flags.n, 10) : 10;
    const bytes = flags.c ? parseInt(flags.c, 10) : null;
    const err = [];
    const from = cmd === 'tail' && /^\+/.test(flags.n || ''); // tail -n +N: from line N on
    const pick = (lines) => (bytes != null ? byteCut(lines, bytes, cmd === 'head') : from ? lines.slice(Math.max(0, n - 1)) : cmd === 'head' ? lines.slice(0, n) : lines.slice(Math.max(0, lines.length - n)));
    if (files.length <= 1) return { out: txt(pick(readInputs(cmd, files, stdin, err))), err, status: err.length ? 1 : 0 };
    const out = [];
    files.forEach((f, i) => {
      const lines = readInputs(cmd, [f], null, err);
      if (i) out.push('');
      out.push(`==> ${f} <==`, ...pick(lines));
    });
    return { out: txt(out), err, status: err.length ? 1 : 0 };
  }

  // head -c / tail -c: N characters of the text, lines joined with \n.
  function byteCut(lines, n, head) {
    const all = lines.join('\n') + (lines.length ? '\n' : '');
    const t = head ? all.slice(0, n) : all.slice(Math.max(0, all.length - n));
    return t === '' ? [] : t.replace(/\n$/, '').split('\n');
  }

  function cutList(spec) {
    if (!/^[\d,-]+$/.test(spec)) throw new ShellError('cut: invalid field list (use e.g. -f 2 or -f 1,3 or -f 2-4)');
    return (i) => spec.split(',').some((r) => {
      const [a, b] = r.split('-');
      if (!r.includes('-')) return i === +a;
      return i >= (a === '' ? 1 : +a) && (b === '' ? true : i <= +b);
    });
  }


  // ---------- reference ----------
  Shell.doc('cat', {
    group: 'Files', synopsis: 'cat [OPTIONS] [FILE…]', summary: 'Print files (or the input) to the screen.',
    flags: [
      { f: '-n', long: '--number', d: 'Number every line.', ex: 'cat -n src/test_utils.py' },
      { f: '-A', long: '--show-all', d: 'Show tabs and line ends (<code>^I</code>, <code>$</code>): find stray whitespace.', ex: 'cat -A config/app.conf' },
    ],
    recipes: [['cat notes/todo.txt', 'Look at a file.'], ['cat logs/auth.log logs/auth.log.1 | grep Failed', 'Several files as one stream.']],
    seeAlso: ['head', 'tail', 'less'],
  });
  Shell.doc('ls', {
    group: 'Files', synopsis: 'ls [OPTIONS] [PATH…]', summary: 'List files and directories.',
    flags: [
      { f: '-a', long: '--all', d: 'Also show hidden files (names starting with a dot).', ex: 'ls -a' },
      { f: '-1', d: 'One name per line.', ex: 'ls -1 src' },
      { f: '-l', d: 'Long format: permissions, owner, size, date.', real: true },
      { f: '-h', long: '--human-readable', d: 'With <code>-l</code>: sizes as 4.0K, 12M.', real: true },
      { f: '-t', d: 'Newest first.', real: true },
      { f: '-R', long: '--recursive', d: 'List subdirectories too.', ex: 'ls -R src' },
    ],
    recipes: [['ls logs', 'What is in a directory.'], ['ls src/*.py', 'Only some files (glob).'], ['ls src | grep test', 'Filter names with grep.']],
    seeAlso: ['find', 'echo'],
  });
  Shell.doc('sort', {
    group: 'Text', synopsis: 'sort [OPTIONS] [FILE…]', summary: 'Sort lines (alphabetically by default).',
    flags: [
      { f: '-n', long: '--numeric-sort', d: 'Compare as numbers: 9 before 10.', ex: 'grep -oE "[0-9]+ms" logs/server.log | sort -n' },
      { f: '-r', long: '--reverse', d: 'Reverse the order.', ex: 'grep -oE "[0-9]+ms" logs/server.log | sort -rn' },
      { f: '-u', long: '--unique', d: 'Drop duplicate lines.', ex: 'cut -d, -f5 users.csv | sort -u' },
      { f: '-k', arg: 'N[,M]', long: '--key', d: 'Sort by field N (to M).', ex: 'ps aux | sort -rnk 3 | head -n 3' },
      { f: '-t', arg: 'SEP', long: '--field-separator', d: 'Field separator for <code>-k</code>, e.g. <code>-t,</code>.', ex: 'grep -v "^id," users.csv | sort -t, -k5' },
      { f: '-h', long: '--human-numeric-sort', d: 'Sizes like 4K, 12M, 1G (pairs with <code>du -h</code>).', ex: 'echo -e "1G\n4K\n12M" | sort -h' },
      { f: '-f', long: '--ignore-case', d: 'Ignore case.', ex: 'cut -d, -f4 users.csv | sort -f' },
    ],
    recipes: [['cut -d, -f5 users.csv | sort | uniq -c | sort -rn', 'Count per value, biggest first.']],
    seeAlso: ['uniq', 'cut'],
  });
  Shell.doc('uniq', {
    group: 'Text', synopsis: 'uniq [OPTIONS] [FILE]', summary: 'Collapse <i>adjacent</i> duplicate lines — so usually after <code>sort</code>.',
    flags: [
      { f: '-c', long: '--count', d: 'Prefix each line with how many times it occurred.', ex: 'cut -d, -f5 users.csv | sort | uniq -c' },
      { f: '-d', long: '--repeated', d: 'Only lines that occur more than once.', ex: 'cut -d, -f5 users.csv | sort | uniq -d' },
      { f: '-u', long: '--unique', d: 'Only lines that occur once.', ex: 'cut -d, -f5 users.csv | sort | uniq -u' },
      { f: '-i', long: '--ignore-case', d: 'Ignore case when comparing.', ex: 'cut -d, -f5 users.csv | sort -f | uniq -ic' },
    ],
    recipes: [['grep -oE "\\[[a-z]+\\]" logs/server.log | sort | uniq -c | sort -rn', 'Ranking: count each value.']],
    seeAlso: ['sort'],
  });
  Shell.doc('wc', {
    group: 'Text', synopsis: 'wc [OPTIONS] [FILE…]', summary: 'Count lines, words and characters.',
    flags: [
      { f: '-l', long: '--lines', d: 'Lines only.', ex: 'wc -l users.csv' },
      { f: '-w', long: '--words', d: 'Words only.', ex: 'wc -w notes/todo.txt' },
      { f: '-c', long: '--bytes', d: 'Bytes (characters here).', ex: 'wc -c .env' },
      { f: '-m', long: '--chars', d: 'Characters.' },
    ],
    recipes: [['grep ERROR logs/server.log | wc -l', 'How many matching lines.']],
    seeAlso: ['grep'],
  });
  Shell.doc('cut', {
    group: 'Text', synopsis: 'cut -d SEP -f FIELDS [FILE…]', summary: 'Keep some columns of each line.',
    flags: [
      { f: '-d', arg: 'SEP', long: '--delimiter', d: 'Column separator, one character (default tab).', ex: 'cut -d, -f2 users.csv' },
      { f: '-f', arg: 'LIST', long: '--fields', d: 'Fields to keep: <code>2</code>, <code>1,3</code>, <code>2-4</code>, <code>3-</code>.', ex: 'cut -d, -f2,5 users.csv' },
      { f: '-c', arg: 'LIST', long: '--characters', d: 'Keep character positions, e.g. <code>-c1-10</code>.', ex: 'cut -c1-10 logs/server.log' },
    ],
    recipes: [['grep developer users.csv | cut -d, -f3', 'Emails of developers.']],
    seeAlso: ['awk', 'sort'],
    notes: ['For columns separated by runs of spaces (logs, <code>ps</code>) use <code>awk</code>: <code>cut</code> counts every single space.'],
  });
  Shell.doc('head', {
    group: 'Text', synopsis: 'head [-n N] [FILE…]', summary: 'Print the first lines (10 by default).',
    flags: [
      { f: '-n', arg: 'N', long: '--lines', d: 'Number of lines; <code>-3</code> works too.', ex: 'head -n 3 users.csv' },
      { f: '-c', arg: 'N', long: '--bytes', d: 'First N bytes.', ex: 'head -c 40 users.csv' },
    ],
    recipes: [['grep ERROR logs/server.log | head -n 2', 'Only the first matches.'], ['grep -oE "[0-9]+ms" logs/server.log | sort -rn | head -n 1', 'The top one after sorting.']],
    seeAlso: ['tail'],
  });
  Shell.doc('tail', {
    group: 'Text', synopsis: 'tail [-n N] [-f] [FILE…]', summary: 'Print the last lines (10 by default).',
    flags: [
      { f: '-n', arg: 'N', long: '--lines', d: 'Number of lines; <code>-n +5</code> = from line 5 on (<code>-n +2</code> drops a CSV header).', ex: 'tail -n 3 logs/server.log' },
      { f: '-n +N', d: 'Start at line N instead of counting from the end.', ex: 'tail -n +2 users.csv' },
      { f: '-c', arg: 'N', long: '--bytes', d: 'Last N bytes.', ex: 'tail -c 40 users.csv' },
      { f: '-f', long: '--follow', d: 'Keep printing new lines as the file grows: live logs. Stop with Ctrl+C.', real: true },
    ],
    recipes: [['tail -n 20 logs/server.log', 'Latest log lines.'], ['tail -f logs/server.log | grep ERROR', 'Watch errors live.', true]],
    seeAlso: ['head', 'grep'],
  });
  Shell.doc('echo', {
    group: 'Text', synopsis: 'echo [TEXT…]', summary: 'Print its arguments — handy to see what globs expand to.',
    flags: [{ f: '-n', d: 'No newline at the end (this terminal always starts a new line).', ex: 'echo -n hello' }, { f: '-e', d: 'Interpret <code>\\n</code>, <code>\\t</code>.', ex: 'echo -e "a\\nb"' }],
    recipes: [['echo src/*.py', 'What a glob expands to.'], ['echo reports/2026-{08..10}.csv', 'Brace expansion.']],
    seeAlso: ['ls'],
  });
})();
