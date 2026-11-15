// code [-g] FILE[:LINE]: VS Code launcher; prints a preview here.
(function () {
  'use strict';

  const { ShellError, parseFlags, isFile, readFile, norm } = Shell;

  Shell.register('code', function code(args) {
    const { flags, files } = parseFlags(args, 'code', 'g');
    if (!files.length) throw new ShellError('code: give a file, e.g. code -g src/app.py:11');
    const out = [];
    const err = [];
    files.forEach((spec) => {
      const m = flags.g ? spec.match(/^(.*?)(?::(\d+))?(?::\d+)?$/) : [spec, spec];
      const file = m[1];
      if (!isFile(file)) {
        err.push(`code: ${file}: No such file${!flags.g && /:\d+$/.test(file) ? ' (use -g to open FILE:LINE)' : ''}`);
        return;
      }
      const lines = readFile(file);
      const at = Math.max(1, Math.min(+(m[2] || 1), lines.length));
      out.push({ text: `→ VS Code opens ${norm(file)} at line ${at}` });
      for (let i = Math.max(1, at - 2); i <= Math.min(lines.length, at + 2); i++) {
        out.push({ num: i, sc: i === at ? ':' : '-', text: lines[i - 1] });
      }
    });
    return { out, err, status: err.length ? 1 : 0 };
  });

  // ---------- reference ----------
  Shell.doc('code', {
    group: 'Files', synopsis: 'code [-g] FILE[:LINE[:COL]]', summary: 'Open files in VS Code. Here: prints a preview instead.',
    flags: [
      { f: '-g', long: '--goto', d: 'Open at <code>FILE:LINE[:COL]</code>.', ex: 'code -g src/utils.py:13' },
      { f: '-r', long: '--reuse-window', d: 'Open in the current window.', real: true },
      { f: '-d', long: '--diff', d: 'Compare two files side by side.', real: true },
    ],
    recipes: [["grep -oE 'src/[a-z_]+\\.py\", line [0-9]+' logs/crash.log | tail -n 1 | awk -F'\", line ' '{print $1\":\"$2}' | xargs code -g", 'Crash log → editor.']],
    seeAlso: ['xargs'],
  });
})();
