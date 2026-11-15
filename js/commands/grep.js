// grep / egrep / fgrep. Also exposes Shell.parseGrep (used by help and git grep).
(function () {
  'use strict';

  const { isFile, isDir, readFile, norm, filesUnder, basename, FILE_LIST } = Shell;
  const { globToRe, buildRegex, testLine, findAll } = window.Regex;

  // ---------- grep option parsing ----------
  const SHORT = {
    i: 'ignoreCase', y: 'ignoreCase', v: 'invert', n: 'lineNumber', c: 'count', l: 'filesWith',
    L: 'filesWithout', w: 'word', x: 'line', o: 'only', r: 'recursive', R: 'recursive',
    h: 'noFilename', H: 'withFilename', E: 'extended', F: 'fixed', G: 'basic', P: 'perl', s: 'noMessages', q: 'quiet',
  };
  const SHORT_ARG = { A: 'after', B: 'before', C: 'context', m: 'max', e: 'regexp' };
  const LONG = {
    'ignore-case': 'ignoreCase', 'invert-match': 'invert', 'line-number': 'lineNumber', count: 'count',
    'files-with-matches': 'filesWith', 'files-without-match': 'filesWithout', 'word-regexp': 'word',
    'line-regexp': 'line', 'only-matching': 'only', recursive: 'recursive', 'dereference-recursive': 'recursive',
    'no-filename': 'noFilename', 'with-filename': 'withFilename', 'extended-regexp': 'extended',
    'fixed-strings': 'fixed', 'basic-regexp': 'basic', 'perl-regexp': 'perl', 'no-messages': 'noMessages', quiet: 'quiet', silent: 'quiet',
  };
  const LONG_ARG = {
    'after-context': 'after', 'before-context': 'before', context: 'context', 'max-count': 'max',
    regexp: 'regexp', include: 'include', exclude: 'exclude', 'exclude-dir': 'excludeDir',
  };
  const USAGE = "Usage: grep [OPTION]... PATTERNS [FILE]...\nTry 'grep --help' for more information.";

  // Returns {opts, patterns, operands, parts, error}. parts describe each argv token for the help view.
  function parseGrep(argv, cmd) {
    const o = {
      mode: cmd === 'egrep' ? 'extended' : cmd === 'fgrep' ? 'fixed' : 'basic',
      ignoreCase: false, invert: false, lineNumber: false, count: false, filesWith: false, filesWithout: false,
      word: false, line: false, only: false, recursive: false, noFilename: false, withFilename: false,
      noMessages: false, quiet: false, after: null, before: null, context: null, max: null, include: [], exclude: [], excludeDir: [],
    };
    const patterns = [];
    const positional = [];
    const parts = [];
    const res = { opts: o, patterns, operands: [], parts, error: null };
    const fail = (msg) => { res.error = msg; return res; };
    const setFlag = (k) => { if (k === 'extended' || k === 'fixed' || k === 'basic' || k === 'perl') o.mode = k; else o[k] = true; };
    const setArg = (k, v) => {
      if (k === 'regexp') { patterns.push(v); return null; }
      if (k === 'include' || k === 'exclude' || k === 'excludeDir') { o[k].push(v); return null; }
      if (!/^\d+$/.test(v)) return k === 'max' ? `grep: invalid max count '${v}'` : `grep: ${v}: invalid context length argument`;
      o[k] = parseInt(v, 10);
      return null;
    };
    let endOpts = false;

    for (let i = 0; i < argv.length; i++) {
      const a = argv[i];
      const start = i;
      if (endOpts || a === '-' || !a.startsWith('-')) { positional.push({ text: a, idx: i }); continue; }
      if (a === '--') { endOpts = true; parts.push({ kind: 'endopts', text: a, idx: i }); continue; }
      if (a.startsWith('--')) {
        const eq = a.indexOf('=');
        const name = eq < 0 ? a.slice(2) : a.slice(2, eq);
        if (name === 'color' || name === 'colour') { parts.push({ kind: 'flag', text: a, keys: ['color'], idx: i }); continue; }
        if (LONG[name]) { setFlag(LONG[name]); parts.push({ kind: 'flag', text: a, keys: [LONG[name]], idx: i }); continue; }
        if (LONG_ARG[name]) {
          let val;
          let text = a;
          if (eq >= 0) val = a.slice(eq + 1);
          else {
            if (i + 1 >= argv.length) return fail(`grep: option '--${name}' requires an argument\n${USAGE}`);
            val = argv[++i];
            text += ' ' + val;
          }
          const err = setArg(LONG_ARG[name], val);
          parts.push({ kind: 'flag', text, keys: [LONG_ARG[name]], value: val, idx: start });
          if (err) return fail(err);
          continue;
        }
        return fail(`grep: unrecognized option '${a}'\n${USAGE}`);
      }
      const keys = [];
      let text = a;
      let value;
      for (let j = 1; j < a.length; j++) {
        const ch = a[j];
        if (SHORT[ch]) { setFlag(SHORT[ch]); keys.push(SHORT[ch]); continue; }
        if (SHORT_ARG[ch]) {
          let val = a.slice(j + 1);
          if (val === '') {
            if (i + 1 >= argv.length) {
              parts.push({ kind: 'flag', text, keys, idx: start });
              return fail(`grep: option requires an argument -- '${ch}'\n${USAGE}`);
            }
            val = argv[++i];
            text += ' ' + val;
          }
          keys.push(SHORT_ARG[ch]);
          value = val;
          const err = setArg(SHORT_ARG[ch], val);
          if (err) { parts.push({ kind: 'flag', text, keys, value, idx: start }); return fail(err); }
          break;
        }
        if (/[0-9]/.test(ch)) {
          const num = a.slice(j).match(/^\d+/)[0];
          o.context = parseInt(num, 10);
          keys.push('context');
          value = num;
          j += num.length - 1;
          continue;
        }
        parts.push({ kind: 'flag', text, keys, idx: start });
        return fail(`grep: invalid option -- '${ch}'\n${USAGE}`);
      }
      parts.push({ kind: 'flag', text, keys, value, idx: start });
    }

    if (!patterns.length) {
      if (!positional.length) return fail(USAGE);
      const p = positional.shift();
      patterns.push(p.text);
      parts.push({ kind: 'pattern', text: p.text, idx: p.idx });
    }
    positional.forEach((p) => parts.push({ kind: 'file', text: p.text, idx: p.idx }));
    parts.sort((a, b) => a.idx - b.idx);
    res.operands = positional.map((p) => p.text);
    return res;
  }

  // ---------- grep ----------
  // Output line objects: {text, file?, num?, sc?, hl?, sep?, name?, dir?}
  const fail = (msg, status = 2) => ({ out: [], err: msg ? msg.split('\n') : [], status });

  function globOk(name, o) {
    const b = basename(name);
    if (o.excludeDir.length && name.split('/').slice(0, -1).some((d) => o.excludeDir.some((g) => globToRe(g, true).test(d)))) return false;
    if (o.include.length && !o.include.some((g) => globToRe(g, true).test(b))) return false;
    if (o.exclude.some((g) => globToRe(g, true).test(b))) return false;
    return true;
  }

  function runGrep(argv, stdin, cmd) {
    const P = parseGrep(argv, cmd);
    if (P.error) return fail(P.error);
    const o = P.opts;
    let re;
    try { re = buildRegex(P.patterns, o); } catch (e) { return fail('grep: ' + e.message); }

    let A = o.after != null ? o.after : o.context || 0;
    let B = o.before != null ? o.before : o.context || 0;
    if (o.only) { A = 0; B = 0; }
    const ctx = A > 0 || B > 0;

    const sources = [];
    const err = [];
    let multi = P.operands.length > 1;
    if (!P.operands.length) {
      if (o.recursive) {
        multi = true;
        FILE_LIST.forEach((f) => { if (globOk(f, o)) sources.push({ name: f, lines: readFile(f) }); });
      } else if (stdin != null) {
        sources.push({ name: '(standard input)', lines: stdin });
      } else {
        return fail('grep: no file given. Add a file name after the pattern, e.g. grep ERROR logs/server.log\n(real grep would wait for keyboard input here)');
      }
    }
    P.operands.forEach((op) => {
      if (isFile(op)) {
        if (globOk(op, o)) sources.push({ name: op, lines: readFile(op) });
      } else if (isDir(op)) {
        if (o.recursive) {
          multi = true;
          const n = norm(op);
          const base = op.replace(/\/+$/, '') || '.';
          filesUnder(op).forEach((f) => {
            const rel = n ? f.slice(n.length + 1) : f;
            if (globOk(f, o)) sources.push({ name: base + '/' + rel, lines: readFile(f) });
          });
        } else if (!o.noMessages) err.push(`grep: ${op}: Is a directory`);
      } else if (!o.noMessages) err.push(`grep: ${op}: No such file or directory`);
    });

    const showName = o.withFilename || (!o.noFilename && multi);
    const out = [];
    let anyMatch = false;
    let printedSomething = false;

    sources.forEach((src) => {
      const lines = src.lines;
      const file = showName ? src.name : undefined;
      const sel = lines.map((l) => testLine(re, l) !== o.invert);
      const max = o.max == null ? Infinity : o.max;

      if (o.count || o.filesWith || o.filesWithout) {
        let n = 0;
        for (let i = 0; i < lines.length && n < max; i++) if (sel[i]) n++;
        if (n) anyMatch = true;
        if (o.quiet) return;
        if (o.filesWith) { if (n) out.push({ text: src.name, name: true }); return; }
        if (o.filesWithout) { if (!n) out.push({ text: src.name, name: true }); return; }
        out.push({ file, sc: ':', text: String(n) });
        return;
      }

      let last = -2; // index of last printed line in this file
      let count = 0;
      let afterLeft = 0;
      const emit = (i, sc) => {
        const text = lines[i];
        const num = o.lineNumber ? i + 1 : undefined;
        if (sc === ':' && o.only) {
          if (o.invert) return;
          findAll(re, text).forEach(([s, e]) => out.push({ file, num, sc, text: text.slice(s, e), hl: [[0, e - s]] }));
          return;
        }
        out.push({ file, num, sc, text, hl: sc === ':' && !o.invert ? findAll(re, text) : null });
      };
      for (let i = 0; i < lines.length; i++) {
        const maxed = count >= max;
        if (maxed && afterLeft === 0) break;
        if (sel[i] && !maxed) {
          anyMatch = true;
          count++;
          if (o.quiet) continue;
          const from = Math.max(0, i - B, last + 1);
          if (ctx && printedSomething && from > last + 1) out.push({ text: '--', sep: true });
          for (let k = from; k < i; k++) emit(k, '-');
          emit(i, ':');
          last = i;
          afterLeft = A;
          printedSomething = true;
        } else if (afterLeft > 0) {
          if (!o.quiet) emit(i, '-');
          last = i;
          afterLeft--;
        }
      }
    });

    return { out, err, status: err.length && !o.noMessages ? 2 : anyMatch ? 0 : 1 };
  }

  Shell.register('grep', (a, s) => runGrep(a, s, 'grep'));
  Shell.register('egrep', (a, s) => runGrep(a, s, 'egrep'));
  Shell.register('fgrep', (a, s) => runGrep(a, s, 'fgrep'));
  Shell.parseGrep = parseGrep;

  // ---------- reference ----------
  Shell.doc('grep', {
    group: 'Text',
    synopsis: 'grep [OPTIONS] PATTERN [FILE…]',
    summary: 'Search for lines that match a pattern.',
    flags: [
      { f: '-i', top: true, long: '--ignore-case', key: 'ignoreCase', name: 'Ignore case', d: 'Upper and lower case are treated the same: <code>error</code> also finds <code>ERROR</code> and <code>Error</code>.', ex: 'grep -i error logs/server.log' },
      { f: '-v', top: true, long: '--invert-match', key: 'invert', name: 'Invert', d: 'Print the lines that do <b>not</b> match.', ex: 'grep -v INFO logs/server.log' },
      { f: '-w', long: '--word-regexp', key: 'word', name: 'Whole word', d: 'Match only whole words: <code>ERROR</code> will not match inside <code>ERRORS</code>.', ex: 'grep -w admin users.csv' },
      { f: '-x', long: '--line-regexp', key: 'line', name: 'Whole line', d: 'The pattern must match the entire line, not just part of it.', ex: 'grep -x "port = 8080" config/app.conf' },
      { f: '-n', top: true, long: '--line-number', key: 'lineNumber', name: 'Line numbers', d: 'Prefix each output line with its line number.', ex: 'grep -n WARN logs/server.log' },
      { f: '-c', top: true, long: '--count', key: 'count', name: 'Count', d: 'Print the number of matching lines (per file) instead of the lines.', ex: 'grep -c ERROR logs/server.log' },
      { f: '-l', top: true, long: '--files-with-matches', key: 'filesWith', name: 'List files', d: 'Print only the names of files that contain a match.', ex: 'grep -l TODO src/app.py src/utils.py notes/todo.txt' },
      { f: '-L', long: '--files-without-match', key: 'filesWithout', name: 'List non-matching files', d: 'Print only the names of files with <b>no</b> match.', ex: 'grep -L FIXME src/app.py src/utils.py' },
      { f: '-o', top: true, long: '--only-matching', key: 'only', name: 'Only matching', d: 'Print just the matched text, each match on its own line.', ex: 'grep -oE "[0-9]+ms" logs/server.log' },
      { f: '-m', arg: 'N', long: '--max-count=N', key: 'max', name: 'Max count', d: 'Stop reading a file after N matching lines.', ex: 'grep -m 3 INFO logs/server.log' },
      { f: '-A', top: true, arg: 'N', long: '--after-context=N', key: 'after', name: 'After context', d: 'Also print N lines <b>after</b> each match.', ex: 'grep -A 2 ERROR logs/server.log' },
      { f: '-B', arg: 'N', long: '--before-context=N', key: 'before', name: 'Before context', d: 'Also print N lines <b>before</b> each match.', ex: 'grep -B 1 Reconnecting logs/server.log' },
      { f: '-C', arg: 'N', long: '--context=N', key: 'context', name: 'Context', d: 'Print N lines before <b>and</b> after each match.', ex: 'grep -C 1 Deadlock logs/server.log' },
      { f: '-r', top: true, long: '--recursive', key: 'recursive', name: 'Recursive', d: 'Search directories and everything inside them. Without a file argument, searches the current directory.', ex: 'grep -r TODO .' },
      { f: '--include', arg: 'GLOB', key: 'include', name: 'Include', d: 'Only search files whose name matches GLOB, e.g. <code>"*.py"</code>.', ex: 'grep -rn --include="*.py" def .' },
      { f: '--exclude', arg: 'GLOB', key: 'exclude', name: 'Exclude', d: 'Skip files whose name matches GLOB.', ex: 'grep -r --exclude="*.log" 10.0.0 .' },
      { f: '-H', long: '--with-filename', key: 'withFilename', name: 'Show file names', d: 'Always prefix output with the file name, even for one file.', ex: 'grep -H DEBUG src/app.py' },
      { f: '-h', long: '--no-filename', key: 'noFilename', name: 'Hide file names', d: 'Never prefix output with file names.', ex: 'grep -rh import src' },
      { f: '-E', top: true, long: '--extended-regexp', key: 'extended', name: 'Extended regex', d: '<code>+ ? | ( ) { }</code> are special without backslashes. Same as <code>egrep</code>.', ex: 'grep -E "WARN|ERROR" logs/server.log' },
      { f: '-F', long: '--fixed-strings', key: 'fixed', name: 'Fixed strings', d: 'The pattern is plain text: <code>. * [ ^ $</code> have no special meaning.', ex: 'grep -F "[db]" logs/server.log' },
      { f: '-G', long: '--basic-regexp', key: 'basic', name: 'Basic regex', d: 'The default. <code>+ ? | ( ) { }</code> are literal unless backslashed (<code>\\+ \\| …</code>).' },
      { f: '-e', arg: 'PATTERN', long: '--regexp=PATTERN', key: 'regexp', name: 'Pattern', d: 'Give a pattern explicitly. Repeat it to search for several patterns at once.', ex: 'grep -e root -e admin logs/auth.log' },
      { f: '-q', long: '--quiet', key: 'quiet', name: 'Quiet', d: 'Print nothing; only the exit status says whether something matched. Used in scripts.' },
      { f: '-s', long: '--no-messages', key: 'noMessages', name: 'Silent errors', d: 'Hide errors about missing or unreadable files.' },
      { f: '--color', key: 'color', name: 'Colour', d: 'Highlight matches. This trainer always highlights.' },
      { f: '-P', long: '--perl-regexp', key: 'perl', name: 'Perl regex', ex: 'grep -P "\\d+ms" logs/server.log', d: 'Perl-style regex: <code>\\d</code>, lookarounds, lazy <code>*?</code>.' },
      { f: '-z', long: '--null-data', name: 'Null-separated', d: 'Lines end with NUL instead of newline (pairs with <code>find -print0</code>).', real: true, rare: true },
      { f: '--exclude-dir', arg: 'DIR', key: 'excludeDir', name: 'Skip directories', d: 'Skip directories by name, e.g. <code>--exclude-dir=notes</code>.', ex: 'grep -r --exclude-dir=logs ERROR .' },
    ],
    recipes: [
      ['grep -rn TODO .', 'Every TODO in the project, with file and line.'],
      ['grep -v "^#" config/app.conf | grep -v "^$"', 'Config without comments and empty lines.'],
      ['grep -oE "[0-9]+(\\.[0-9]+){3}" logs/server.log | sort | uniq -c | sort -rn', 'Most frequent IP addresses.'],
      ['ps aux | grep "[n]ginx"', 'Processes by name, without the grep itself.'],
    ],
    seeAlso: ['egrep', 'fgrep', 'awk', 'git'],
    notes: ['Regex: <code>.</code> any char · <code>^ $</code> start / end · <code>[abc]</code> one of · <code>*</code> 0+ · with <code>-E</code>: <code>+</code> 1+ · <code>?</code> optional · <code>{n}</code> n times · <code>a|b</code> either · <code>( )</code> group.',
      '<code>\\d</code> does not work (use <code>[0-9]</code>) unless you use <code>-P</code>.'],
  });
  Shell.doc('egrep', { group: 'Text', synopsis: 'egrep [OPTIONS] PATTERN [FILE…]', summary: 'Same as <code>grep -E</code> (extended regex).', flags: [], recipes: [['egrep "TODO|FIXME" notes/todo.txt', 'Either word.']], seeAlso: ['grep'] });
  Shell.doc('fgrep', { group: 'Text', synopsis: 'fgrep [OPTIONS] TEXT [FILE…]', summary: 'Same as <code>grep -F</code> (fixed strings, no regex).', flags: [], recipes: [['fgrep "[db]" logs/server.log', 'Brackets as plain text.']], seeAlso: ['grep'] });
})();
