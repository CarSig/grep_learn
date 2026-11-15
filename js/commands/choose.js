// choose: pick fields by index (0-based, ranges, negative = from the end); a friendlier cut/awk.
(function () {
  'use strict';

  const { ShellError, txt, readInputs } = Shell;
  const SEL = /^(-?\d+)?(:)?(-?\d+)?$/;

  Shell.register('choose', function choose(args, stdin) {
    let fs = null;
    let ofs = ' ';
    let exclusive = false;
    let input = null;
    const sels = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      const val = () => { if (i + 1 >= args.length) throw new ShellError(`choose: ${a} needs a value`); return args[++i]; };
      if (a === '-f' || a === '--field-separator') fs = val();
      else if (a === '-o' || a === '--output-field-separator') ofs = val();
      else if (a === '-x' || a === '--exclusive') exclusive = true;
      else if (a === '-i' || a === '--input') input = val();
      else if (SEL.test(a) && a !== '') sels.push(a);
      else throw new ShellError(`choose: unsupported argument '${a}' (supported here: -f SEP -o SEP -x -i FILE and selectors like 0 2 1:3 :2 -1)`);
    }
    if (!sels.length) throw new ShellError('choose: give the fields to keep, e.g. choose 0 2 (fields count from 0)');
    let re = null;
    if (fs != null) { try { re = new RegExp(fs); } catch (e) { throw new ShellError('choose: invalid field separator regex'); } }
    const err = [];
    const lines = readInputs('choose', input ? [input] : [], stdin, err);
    const out = lines.map((line) => {
      const f = re ? line.split(re) : line.trim() === '' ? [] : line.trim().split(/\s+/);
      const at = (n) => (n < 0 ? f.length + n : n);
      const picked = [];
      sels.forEach((s) => {
        const [, a, colon, b] = SEL.exec(s);
        if (!colon) { const k = at(+a); if (k >= 0 && k < f.length) picked.push(f[k]); return; }
        const from = a == null ? 0 : at(+a);
        let to = b == null ? f.length - 1 : at(+b);
        if (exclusive && b != null) to -= 1;
        for (let k = Math.max(0, from); k <= Math.min(to, f.length - 1); k++) picked.push(f[k]);
      });
      return picked.join(ofs);
    });
    return { out: txt(out), err, status: err.length ? 1 : 0 };
  });

  // ---------- reference ----------
  Shell.doc('choose', {
    group: 'Text', synopsis: 'choose [OPTIONS] FIELD…', summary: 'Pick fields from each line. Fields count from <b>0</b>; a friendlier <code>cut</code> / <code>awk \'{print $N}\'</code>.',
    flags: [
      { f: '-f', arg: 'SEP', long: '--field-separator', d: 'Field separator (a regex). Default: runs of whitespace.', ex: 'choose -f , 1 -i users.csv' },
      { f: '-o', arg: 'SEP', long: '--output-field-separator', d: 'Put SEP between the chosen fields (default a space).', ex: 'choose -f , -o " | " 1 4 -i users.csv' },
      { f: '-x', long: '--exclusive', d: 'Ranges exclude their end: <code>1:3</code> becomes fields 1 and 2.', ex: 'choose -x 1:3 -i notes/todo.txt' },
      { f: '-i', arg: 'FILE', long: '--input', d: 'Read FILE instead of the pipe.', ex: 'choose 0 -i notes/todo.txt' },
    ],
    recipes: [
      ["ps aux | choose 1", 'PID column (fields start at 0: USER is 0, PID is 1).'],
      ['ps aux | choose 0 10', 'USER and COMMAND.'],
      ['ps aux | choose -1', 'The last field of every line.'],
      ['choose -f , 1:2 -i users.csv', 'A range of columns (both ends included).'],
      ['choose :2 -i logs/auth.log', 'First three fields (open start).'],
      ['choose 3: -i logs/auth.log', 'From field 3 to the end (open end).'],
    ],
    seeAlso: ['awk', 'cut'],
    notes: ['Index from <b>0</b> (awk: from 1). <code>-1</code> = last field. <code>2:4</code> includes both ends unless <code>-x</code>.',
      'Unlike <code>cut</code>, the default separator is any run of spaces; unlike <code>awk</code>, there is no program to write.'],
  });
})();
