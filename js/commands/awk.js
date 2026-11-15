// awk subset: '{print $N, ...}' optionally after /regex/, -F separator.
(function () {
  'use strict';

  const { ShellError, txt, readInputs } = Shell;
  const { posixToJs } = window.Regex;

  function splitFields(line, sep) {
    if (sep == null) return line.trim() === '' ? [] : line.trim().split(/\s+/);
    return line.split(sep);
  }

  // Supports: '{print $2}', '{print $1, $NF}', '/regex/ {print $2}', '/regex/', '{print}'.
  function compileAwk(prog) {
    const m = prog.trim().match(/^(?:(!?)\/((?:\\.|[^/])*)\/|\$(\d+)\s*(==|!=)\s*"([^"]*)"|NR\s*(==|!=|<=|>=|<|>)\s*(\d+)|\$(\d+)\s*(<=|>=|<|>|==|!=)\s*(-?\d+(?:\.\d+)?))?\s*(?:\{\s*print\s*(.*?)\s*;?\s*\})?$/);
    if (!m || (m[2] == null && m[3] == null && m[6] == null && m[8] == null && m[11] == null && prog.trim() !== '')) {
      throw new ShellError("awk: this trainer supports only '{print $N, ...}' optionally after /regex/, !/regex/, $N == \"text\", $N > 10 or NR>1");
    }
    let re = null;
    let not = m[1] === '!';
    let cond = null;
    if (m[2] != null) {
      try { re = new RegExp(posixToJs(m[2], true)); } catch (e) { throw new ShellError('awk: invalid regex'); }
    }
    if (m[8] != null) cond = { num: true, n: +m[8], op: m[9], val: parseFloat(m[10]) };
    if (m[6] != null) cond = { nr: true, op: m[6], num: +m[7] };
    if (m[3] != null) cond = { n: +m[3], eq: m[4] === '==', val: m[5] };
    const items = (m[11] || '$0').split(',').map((s) => s.trim()).filter(Boolean);
    const parts = items.map((item) => (item.match(/"[^"]*"|\$\(?NF(?:-\d+)?\)?|\$\d+|\S+/g) || []));
    return { re, not, cond, parts };
  }

  function awkValue(tok, line, fields, vars) {
    if (tok.startsWith('"')) return tok.slice(1, -1);
    if (tok === '$0') return line;
    const nf = tok.match(/^\$\(?NF(?:-(\d+))?\)?$/);
    if (nf) return fields[fields.length - 1 - (nf[1] ? +nf[1] : 0)] || '';
    const n = tok.match(/^\$(\d+)$/);
    if (n) return n[1] === '0' ? line : fields[+n[1] - 1] || '';
    if (tok === 'NF') return String(fields.length);
    if (vars && Object.prototype.hasOwnProperty.call(vars, tok)) return vars[tok];
    throw new ShellError(`awk: unsupported expression '${tok}' (use $1, $2, $NF, $0 or "text")`);
  }


  Shell.register('awk', function awk(args, stdin) {
    let sep = null;
    const vars = {};
    const rest = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-v' || (a.startsWith('-v') && a.includes('='))) {
        const kv = a === '-v' ? args[++i] : a.slice(2);
        const eq = (kv || '').indexOf('=');
        if (eq < 1) throw new ShellError('awk: -v needs NAME=VALUE');
        vars[kv.slice(0, eq)] = kv.slice(eq + 1);
      } else if (a === '-F') sep = args[++i];
      else if (a.startsWith('-F')) sep = a.slice(2);
      else rest.push(a);
    }
    if (sep === '\\t') sep = '\t';
    if (!rest.length) throw new ShellError("awk: missing program, e.g. awk '{print $2}'");
    // Unquoted program: the shell split '{print $2}' into '{print' and '$2}'.
    if (/^\{/.test(rest[0]) && !rest[0].includes('}')) throw new ShellError("awk: put the program in single quotes: awk '{print $2}'");
    const prog = compileAwk(rest[0]);
    const err = [];
    const lines = readInputs('awk', rest.slice(1), stdin, err);
    const out = [];
    lines.forEach((line, i) => {
      vars.NR = String(i + 1);
      if (prog.re && prog.re.test(line) === prog.not) return;
      const fields = splitFields(line, sep);
      if (prog.cond && prog.cond.nr) {
        const { op, num } = prog.cond;
        const nr = i + 1;
        if (!({ '==': nr === num, '!=': nr !== num, '<=': nr <= num, '>=': nr >= num, '<': nr < num, '>': nr > num })[op]) return;
      } else if (prog.cond && prog.cond.num) {
        const { n, op, val } = prog.cond;
        const x = parseFloat(n === 0 ? line : fields[n - 1]);
        if (!({ '==': x === val, '!=': x !== val, '<=': x <= val, '>=': x >= val, '<': x < val, '>': x > val })[op]) return;
      } else if (prog.cond) {
        const v = prog.cond.n === 0 ? line : fields[prog.cond.n - 1] || '';
        if ((v === prog.cond.val) !== prog.cond.eq) return;
      }
      out.push(prog.parts.map((toks) => toks.map((t) => awkValue(t, line, fields, vars)).join('')).join(' '));
    });
    return { out: txt(out), err, status: err.length ? 2 : 0 };
  });

  // ---------- reference ----------
  Shell.doc('awk', {
    group: 'Text', synopsis: "awk [-F SEP] '[[!]/regex/ | NR>1 | $3>10] {print $1, …}' [FILE…]", summary: 'Split each line into fields and print the ones you want.',
    flags: [
      { f: '-F', arg: 'SEP', d: 'Field separator: <code>-F,</code> CSV, <code>-F\'"\'</code> quotes, or a whole text.', ex: "awk -F, '{print $2}' users.csv" },
      { f: '-v', arg: 'VAR=VALUE', d: 'Set a variable for the program.', ex: "awk -F, -v sep=' | ' '{print $1 sep $2}' users.csv" },
    ],
    recipes: [
      ["awk '{print $3}' logs/server.log", 'Word 3 of every line.'],
      ["awk '/ERROR/ {print $2}' logs/server.log", 'Only on matching lines.'],
      ["awk '!/ERROR/ {print $2}' logs/server.log", 'Only on lines that do not match.'],
      ["awk -F, '$1 != \"id\" {print $2}' users.csv", 'Skip the header by comparing a field.'],
      ["awk -F, 'NR>1 {print $2}' users.csv", 'Skip the first row (header) by line number.'],
      ["ps aux | awk '$3 > 10'", 'Numeric condition on a column: processes above 10% CPU.'],
      ["grep Failed logs/auth.log | awk '{print $(NF-2)}'", 'Counting from the end.'],
      ["awk '{print $1\":\"$3}' logs/server.log", 'Glue fields with text.'],
    ],
    seeAlso: ['cut', 'grep'],
    notes: ['<code>$1 $2 …</code> fields · <code>$NF</code> last · <code>$(NF-1)</code> one before · <code>$0</code> whole line · <code>NF</code> number of fields.',
      'Real awk also has <code>BEGIN { }</code> / <code>END { }</code>, variables, <code>sum += $3</code>, <code>printf</code>, conditions like <code>$3 > 100</code>; this trainer supports <code>{print …}</code> with an optional <code>/regex/</code>, <code>!/regex/</code>, <code>$N == "text"</code> / <code>!=</code> or <code>NR</code> (line number) with <code>== != &lt; &lt;= &gt; &gt;=</code>, e.g. <code>NR&gt;1</code>; <code>$N</code> against a number with the same operators, e.g. <code>$3 &gt; 10</code>.',
      'Always single-quote the program: in double quotes the shell replaces <code>$2</code>.'],
  });
})();
