// xargs CMD: input words become arguments of CMD.
(function () {
  'use strict';

  const { ShellError } = Shell;

  Shell.register('xargs', function xargs(args, stdin, ctx) {
    if (stdin == null) throw new ShellError('xargs: pipe something into it, e.g. ... | xargs kill');
    let per = null;
    let repl = null;
    while (args.length && /^-[nI]/.test(args[0])) {
      const f = args.shift();
      const v = f.length > 2 ? f.slice(2) : args.shift();
      if (f[1] === 'n') { per = parseInt(v, 10); if (!(per > 0)) throw new ShellError(`xargs: invalid number for -n option`); } else repl = v;
    }
    const name = args[0] || 'echo';
    const fn = Shell.has(name) && ((a, s, c) => Shell.exec(name, a, s, c));
    if (!fn || name === 'xargs') throw new ShellError(`xargs: ${name}: command not available`);
    const items = stdin.join(' ').split(/\s+/).filter(Boolean);
    if (!items.length) return { out: [], err: [], status: 0 }; // GNU xargs still runs once; skip so kill doesn't print usage
    const runs = repl
      ? stdin.map((l) => l.trim()).filter(Boolean).map((l) => args.slice(1).map((a) => a.split(repl).join(l)))
      : per ? items.reduce((r, it, i) => { (i % per ? r[r.length - 1] : r[r.push([]) - 1]).push(it); return r; }, []).map((c) => [...args.slice(1), ...c])
        : [[...args.slice(1), ...items]];
    const res = { out: [], err: [], status: 0 };
    runs.forEach((a) => { const r = fn(a, null, ctx); res.out.push(...r.out); res.err.push(...r.err); res.status = r.status || res.status; });
    return res;
  });

  // ---------- reference ----------
  Shell.doc('xargs', {
    group: 'Files', synopsis: '… | xargs [OPTIONS] COMMAND [ARGS…]', summary: 'Turn input words into arguments of a command — for commands that want names, not input.',
    flags: [
      { f: '-n', arg: 'N', d: 'At most N arguments per run.', ex: 'grep -l TODO src/app.py src/utils.py | xargs -n 1 echo' },
      { f: '-I', arg: '{}', d: 'Put each input line where <code>{}</code> stands: <code>xargs -I {} cp {} backup/</code>.', ex: 'ls reports | xargs -I {} echo file: {}' },
      { f: '-0', d: 'Input separated by NUL (pairs with <code>find -print0</code>), safe for spaces in names.', real: true, rare: true },
      { f: '-p', d: 'Ask before each run.', real: true, rare: true },
    ],
    recipes: [['grep -rl TODO src | xargs grep import', 'Files with TODO → grep inside them.'], ["pgrep sleep | xargs kill", 'PIDs → kill.']],
    seeAlso: ['find', 'kill'],
  });
})();
