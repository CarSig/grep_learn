// Explains a command line piece by piece. Exposes window.Help.
(function () {
  'use strict';

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const code = (s) => `<code>${esc(s)}</code>`;

  // All tables below come from the command reference data (Shell.doc in js/commands/*.js).
  const DOCS = Shell.docs();
  const flagText = (f) => f.f + (f.arg ? ' ' + f.arg : '');
  // grep: parse key -> [short form, long form, name, description]
  const FLAGS = Object.fromEntries((DOCS.grep.flags || []).filter((f) => f.key)
    .map((f) => [f.key, [f.f.startsWith('--') ? `${f.f}=${f.arg}` : flagText(f), f.long || '', f.name || '', f.d]]));

  function flagDesc(key, v) {
    switch (key) {
      case 'after': return `Also print <b>${esc(v)}</b> line(s) after each match.`;
      case 'before': return `Also print <b>${esc(v)}</b> line(s) before each match.`;
      case 'context': return `Print <b>${esc(v)}</b> line(s) before and after each match.`;
      case 'max': return `Stop after <b>${esc(v)}</b> matching line(s) per file.`;
      case 'include': return `Only search files whose name matches ${code(v)}.`;
      case 'exclude': return `Skip files whose name matches ${code(v)}.`;
      default: return FLAGS[key] ? FLAGS[key][3] : 'Unknown option.';
    }
  }

  const COMMAND_DOCS = Object.fromEntries(Object.values(DOCS).map((d) => [d.name, d.summary]));

  const GIT_SUBS = DOCS.git.subcommands || [];
  const GIT_SUB = Object.fromEntries(GIT_SUBS.map((x) => [x.name, x.d + (x.real ? ' <span class="dim">(real git only, not in this trainer)</span>' : '')]));
  // git option -> description: from the subcommand's flags, falling back to any subcommand's.
  const gitFlag = (sub, name) => {
    const find = (x) => (x.flags || []).find((f) => f.f.split(/\s*\/\s*|\s+/).includes(name));
    const own = GIT_SUBS.find((x) => x.name === sub);
    const hit = (own && find(own)) || GIT_SUBS.map(find).find(Boolean);
    return hit ? hit.d : null;
  };

  // git: subcommand, then its options and arguments.
  function gitRows(seg) {
    const rows = [{ tok: 'git', kind: 'cmd', desc: COMMAND_DOCS.git }];
    const toks = seg.slice(1);
    if (!toks.length) return rows;
    const sub = toks[0].text;
    rows.push({ tok: sub, kind: 'cmd', desc: GIT_SUB[sub] || '⚠ Subcommand not available in this trainer.' });
    let paths = false;
    for (let i = 1; i < toks.length; i++) {
      const t = toks[i];
      const x = t.text;
      if (x === '--') { paths = true; rows.push({ tok: x, kind: 'flag', desc: 'End of options: what follows are file paths.' }); continue; }
      if (!paths && x.startsWith('-')) {
        const name = x.split('=')[0];
        const short = /^-[A-Za-z]{2,}$/.test(x) ? x.slice(1).split('').map((c) => `<code>-${c}</code> ${gitFlag(sub, '-' + c) || 'option'}`).join('; ') : null;
        const val = x.includes('=') ? ` = <code>${esc(x.slice(x.indexOf('=') + 1))}</code>` : '';
        rows.push({ tok: x, kind: 'flag', desc: (gitFlag(sub, name) || short || 'Option.') + val });
        continue;
      }
      const prev = toks[i - 1].text;
      let desc;
      if (['-m', '--message'].includes(prev) && sub !== 'branch') desc = 'The message.';
      else if (/^-[nLSG]$|^--(author|grep|format|pretty|since|until)$/.test(prev)) desc = 'Value of the option before.';
      else if (/^stash@\{\d+\}$/.test(x)) desc = 'A stash entry (<code>stash@{0}</code> = newest).';
      else if (sub === 'stash' && i === 1) desc = GIT_SUB.stash;
      else if (x.includes(':') && Git.isRev(x.split(':')[0])) desc = `File <code>${esc(x.split(':')[1])}</code> as it was in <code>${esc(x.split(':')[0])}</code>.`;
      else if (!paths && x.includes('..')) desc = `Range: commits reachable from <code>${esc(x.split(/\.{2,3}/)[1] || 'HEAD')}</code> but not from <code>${esc(x.split(/\.{2,3}/)[0] || 'HEAD')}</code>.`;
      else if (!paths && Git.isRev(x)) desc = /[~^]/.test(x) ? 'Commit: <code>~N</code> = N parents back, <code>^</code> = parent.' : Git.branches().includes(x) ? 'Branch.' : 'Commit (hash, tag, branch or <code>HEAD</code>).';
      else if (Shell.isFile(x) || Shell.isDir(x) || x === '.') desc = 'Path (file or directory).';
      else desc = ['branch', 'switch', 'checkout', 'tag'].includes(sub) ? 'Name.' : 'Argument.';
      rows.push({ tok: t.quoted ? `"${x}"` : x, kind: /Path|Range|Commit|Branch|File/.test(desc) ? 'file' : 'pattern', desc });
    }
    return rows;
  }

  // aws: service, operation, then options (with their values) and arguments.
  const AWS = DOCS.aws || { subcommands: [], flags: [], services: {} };
  function awsRows(seg) {
    const rows = [{ tok: 'aws', kind: 'cmd', desc: COMMAND_DOCS.aws }];
    const words = [];
    const toks = seg.slice(1);
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      const x = t.text;
      const shown = t.quoted ? `'${x}'` : x;
      if (x.startsWith('--')) {
        const name = x.split('=')[0];
        const sub = AWS.subcommands.find((s) => s.name === words.slice(0, 2).join(' '));
        const f = [...((sub && sub.flags) || []), ...AWS.flags, ...AWS.subcommands.flatMap((s) => s.flags || [])]
          .find((g) => g.f.split(/\s*\/\s*/).includes(name));
        rows.push({ tok: x, kind: 'flag', desc: f ? f.d + (f.real ? ' <span class="dim">(real aws only)</span>' : '') : 'Option.' });
        if (f && f.arg && !x.includes('=')) {
          const vals = [];
          while (toks[i + 1] && !toks[i + 1].text.startsWith('--') && (name === '--instance-ids' || name === '--filters' || !vals.length)) vals.push(toks[++i]);
          vals.forEach((v) => {
            let desc = 'Value of the option before.';
            if (name === '--query') desc = 'JMESPath expression: <code>a.b</code> field, <code>[]</code> every element (flattened), <code>[?x==\'v\']</code> filter, <code>[a,b]</code> several fields, <code>|</code> then. Quoted so the shell leaves <code>[ ] ? *</code> alone.';
            else if (name === '--filters') desc = '<code>Name=</code> the field, <code>Values=</code> accepted values (comma-separated, <code>*</code> wildcard).';
            else if (name === '--instance-ids') desc = 'Instance ID.';
            rows.push({ tok: v.quoted ? `'${v.text}'` : v.text, kind: 'pattern', desc });
          });
        }
        continue;
      }
      if (words.length === 0) {
        words.push(x);
        rows.push({ tok: x, kind: 'cmd', desc: AWS.services[x] ? `Service — ${AWS.services[x]}` : '⚠ Service not available in this trainer.' });
      } else if (words.length === 1) {
        words.push(x);
        const sub = AWS.subcommands.find((s) => s.name === `${words[0]} ${x}`);
        rows.push({ tok: x, kind: 'cmd', desc: sub ? `Operation — ${sub.d}${sub.real ? ' <span class="dim">(real aws only)</span>' : ''}` : '⚠ Operation not available in this trainer.' });
      } else if (Aws.isS3(x)) {
        const m = /^s3:\/\/([^/]+)\/?(.*)$/.exec(x);
        rows.push({ tok: shown, kind: 'file', desc: `S3 address: bucket <code>${esc(m[1])}</code>${m[2] ? `, key / prefix <code>${esc(m[2])}</code>` : ''}.` });
      } else {
        rows.push({ tok: shown, kind: 'file', desc: Shell.isFile(x) || Shell.isDir(x) || x === '.' ? 'Local path (file or directory).' : 'Argument.' });
      }
    }
    return rows;
  }

  // Per-command short options: letter -> description; VALUED: letters that take a value.
  const CMD_FLAGS = {};
  const VALUED = {};
  Object.values(DOCS).forEach((d) => {
    CMD_FLAGS[d.name] = {};
    VALUED[d.name] = '';
    (d.flags || []).filter((f) => /^-[A-Za-z0-9]+$/.test(f.f)).forEach((f) => {
      const k = f.f.slice(1);
      CMD_FLAGS[d.name][k] = f.d + (f.real ? ' <span class="dim">(not in this trainer)</span>' : '');
      if (f.arg && k.length === 1) VALUED[d.name] += k;
    });
  });

  function explainShortFlag(cmd, text) {
    const docs = CMD_FLAGS[cmd] || {};
    if (/^-\d+$/.test(text)) {
      if (docs[text.slice(1)]) return docs[text.slice(1)];
      if (cmd === 'head' || cmd === 'tail') return `${text.slice(1)} lines`;
    }
    if (/^-[A-Z]+$/.test(text) && (cmd === 'kill' || cmd === 'pkill')) return `signal ${text.slice(1)}`;
    const out = [];
    for (let j = 1; j < text.length; j++) {
      const ch = text[j];
      out.push(`<code>-${esc(ch)}</code> ${docs[ch] || 'unknown option'}`);
      if ((VALUED[cmd] || '').includes(ch)) {
        const rest = text.slice(j + 1);
        if (rest) out[out.length - 1] += ` = <code>${esc(rest)}</code>`;
        break;
      }
    }
    return out.join('; ');
  }

  function explainAwkProgram(p) {
    const m = p.match(/^\s*(?:\/(.*)\/)?\s*(?:\{\s*print\s*(.*?)\s*\})?\s*$/);
    if (!m) return 'awk program.';
    const what = (m[2] || '$0').split(',').map((s) => s.trim()).map((s) => (
      s === '$0' ? 'the whole line' : s === '$NF' ? 'the last column' : /^\$\d+$/.test(s) ? `column ${s.slice(1)}` : code(s)
    ));
    return `awk program: ${m[1] != null ? `for lines matching ${code(m[1])}, ` : 'for every line, '}print ${what.join(' and ')}. Single quotes keep the shell from touching <code>$</code>.`;
  }

  // ---------- regex explanation ----------
  function describeBracket(src) {
    let inner = src.slice(1, -1);
    const neg = inner[0] === '^';
    if (neg) inner = inner.slice(1);
    const items = [];
    let i = 0;
    while (i < inner.length) {
      if (inner.startsWith('[:', i)) {
        const k = inner.indexOf(':]', i);
        items.push(`any ${inner.slice(i + 2, k)} character`);
        i = k + 2;
      } else if (inner[i + 1] === '-' && i + 2 < inner.length) {
        const range = inner.slice(i, i + 3);
        const named = { '0-9': 'a digit 0–9', 'a-z': 'a lowercase letter', 'A-Z': 'an uppercase letter' }[range];
        items.push(named || `${code(inner[i])} to ${code(inner[i + 2])}`);
        i += 3;
      } else {
        items.push(code(inner[i]));
        i++;
      }
    }
    return `ONE character that is ${neg ? '<b>not</b> ' : ''}${items.join(' or ')}`;
  }

  function findBracketEnd(p, i) {
    let j = i + 1;
    if (p[j] === '^') j++;
    if (p[j] === ']') j++;
    while (j < p.length && p[j] !== ']') {
      if (p[j] === '[' && p[j + 1] === ':') { const k = p.indexOf(':]', j + 2); if (k < 0) return -1; j = k + 2; continue; }
      j++;
    }
    return j < p.length ? j : -1;
  }

  function repeatDesc(body) {
    const m = body.match(/^(\d*)(,?)(\d*)$/);
    if (!m) return 'repeat';
    const [, a, comma, b] = m;
    if (!comma) return `exactly <b>${a}</b> times`;
    if (a && b) return `<b>${a}</b> to <b>${b}</b> times`;
    if (a) return `at least <b>${a}</b> times`;
    return `at most <b>${b}</b> times`;
  }

  function explainPattern(p, mode) {
    if (mode === 'fixed') return [{ piece: p, desc: 'Plain text (because of <code>-F</code>): every character is literal.' }];
    if (p === '') return [{ piece: '""', desc: 'Empty pattern: matches every line.' }];
    const ere = mode === 'extended';
    const out = [];
    let lit = '';
    const flush = () => { if (lit) { out.push({ piece: lit, desc: `the literal text ${code(lit)}` }); lit = ''; } };
    const add = (piece, desc) => { flush(); out.push({ piece, desc }); };
    // Quantifier binds to the previous single item: split one char off a literal run.
    const quant = (sym, what) => {
      if (lit) {
        const ch = lit.slice(-1);
        lit = lit.slice(0, -1);
        add(ch + sym, `${code(ch)} ${what}`);
      } else if (out.length) {
        const prev = out.pop();
        out.push({ piece: prev.piece + sym, desc: `${prev.desc} — ${what}` });
      } else lit += sym;
    };

    for (let i = 0; i < p.length; i++) {
      const c = p[i];
      if (c === '\\' && i + 1 < p.length) {
        const n = p[++i];
        const pc = '\\' + n;
        if (!ere && n === '|') add(pc, '<b>OR</b>: match what is on the left or on the right (with <code>-E</code> just write <code>|</code>)');
        else if (!ere && n === '+') quant(pc, 'repeated <b>1 or more</b> times (with <code>-E</code> just write <code>+</code>)');
        else if (!ere && n === '?') quant(pc, 'is <b>optional</b> (0 or 1 time; with <code>-E</code> just write <code>?</code>)');
        else if (!ere && n === '(') add(pc, 'start of a group');
        else if (!ere && n === ')') add(pc, 'end of a group');
        else if (!ere && n === '{') {
          const k = p.indexOf('\\}', i);
          if (k < 0) { add(pc, 'unclosed <code>\\{</code>'); continue; }
          quant(p.slice(i - 1, k + 2), 'repeated ' + repeatDesc(p.slice(i + 1, k)));
          i = k + 1;
        } else if (n === '<') add(pc, 'start of a word');
        else if (n === '>') add(pc, 'end of a word');
        else if (n === 'b') add(pc, 'word boundary');
        else if (n === 'w') add(pc, 'one word character (letter, digit or _)');
        else if (n === 'W') add(pc, 'one non-word character');
        else if (n === 's') add(pc, 'one whitespace character');
        else if (n === 'S') add(pc, 'one non-whitespace character');
        else if (/[1-9]/.test(n)) add(pc, `back-reference: the same text that group ${n} matched`);
        else if (n === 'd' || n === 'D') add(pc, '⚠ <code>\\d</code> is not supported by grep (only <code>grep -P</code>). Use <code>[0-9]</code> or <code>[[:digit:]]</code>.');
        else add(pc, `a literal ${code(n)} (the backslash removes its special meaning)`);
        continue;
      }
      if (c === '[') {
        const end = findBracketEnd(p, i);
        if (end < 0) { add(p.slice(i), '⚠ unclosed <code>[</code>'); break; }
        const piece = p.slice(i, end + 1);
        add(piece, describeBracket(piece));
        i = end;
        continue;
      }
      if (c === '^' && i === 0) { add('^', 'anchor: <b>start of the line</b>'); continue; }
      if (c === '$' && i === p.length - 1) { add('$', 'anchor: <b>end of the line</b>'); continue; }
      if (c === '.') { add('.', '<b>any single character</b>'); continue; }
      if (c === '*') { if (!lit && !out.length) lit += c; else quant('*', 'repeated <b>0 or more</b> times'); continue; }
      if (ere) {
        if (c === '+') { quant('+', 'repeated <b>1 or more</b> times'); continue; }
        if (c === '?') { quant('?', 'is <b>optional</b> (0 or 1 time)'); continue; }
        if (c === '|') { add('|', '<b>OR</b>: match what is on the left or on the right'); continue; }
        if (c === '(') { add('(', 'start of a group'); continue; }
        if (c === ')') { add(')', 'end of a group (a quantifier after it applies to the whole group)'); continue; }
        if (c === '{') {
          const k = p.indexOf('}', i);
          if (k > 0 && /^\{\d*,?\d*\}$/.test(p.slice(i, k + 1))) {
            quant(p.slice(i, k + 1), 'repeated ' + repeatDesc(p.slice(i + 1, k)));
            i = k;
            continue;
          }
        }
      } else if ('+?|(){}'.includes(c)) {
        lit += c;
        continue;
      }
      lit += c;
    }
    flush();
    // Note when basic mode would treat extended syntax literally.
    if (!ere && /[+?|]|\{\d/.test(p.replace(/\\./g, ''))) {
      out.push({ piece: 'note', desc: '⚠ Without <code>-E</code>, <code>+ ? | { }</code> are plain characters. Add <code>-E</code> or backslash them.' });
    }
    return out;
  }

  // ---------- summary sentence ----------
  function summarize(P, stdinPiped) {
    const o = P.opts;
    const pats = P.patterns.map((p) => code(p)).join(' or ');
    let s;
    if (o.quiet) s = `Check silently whether any line matches ${pats}`;
    else if (o.count) s = `Count the lines that ${o.invert ? '<b>don\'t</b> match' : 'match'} ${pats}`;
    else if (o.filesWith) s = `List the files that have lines ${o.invert ? 'not matching' : 'matching'} ${pats}`;
    else if (o.filesWithout) s = `List the files with <b>no</b> lines matching ${pats}`;
    else if (o.only) s = `Print only the parts of lines that match ${pats}`;
    else s = `Print the lines that ${o.invert ? '<b>don\'t</b> match' : 'match'} ${pats}`;

    let where;
    if (P.operands.length) where = P.operands.map(code).join(', ');
    else if (o.recursive) where = 'every file under the current directory';
    else if (stdinPiped) where = 'the output of the previous command';
    else where = '<i>(no file given!)</i>';
    s += ` in ${where}`;

    const mods = [];
    if (o.mode === 'extended') mods.push('using extended regex');
    if (o.mode === 'fixed') mods.push('as plain text');
    if (o.ignoreCase) mods.push('ignoring case');
    if (o.word) mods.push('as whole words');
    if (o.line) mods.push('as whole lines');
    if (o.recursive && P.operands.length) mods.push('searching directories recursively');
    if (o.lineNumber) mods.push('showing line numbers');
    const A = o.after != null ? o.after : o.context;
    const B = o.before != null ? o.before : o.context;
    if (A) mods.push(`with ${A} line(s) after`);
    if (B) mods.push(`with ${B} line(s) before`);
    if (o.max != null) mods.push(`stopping after ${o.max} match(es) per file`);
    if (o.noFilename) mods.push('without file names');
    if (o.withFilename) mods.push('always with file names');
    if (mods.length) s += ', ' + mods.join(', ');
    return s + '.';
  }

  // ---------- render ----------
  function explainFile(tok, o) {
    const t = tok.text;
    if (tok.brace) {
      const words = Shell.expandBraces(t);
      if (words.length > 1) {
        const final = tok.glob ? words.flatMap((w) => Shell.expandGlob({ text: w, glob: true })) : words;
        return `Brace expansion: the <b>shell</b> turns this into ${words.length} words${tok.glob ? ', then expands globs' : ''}: ${final.map(code).join(' ')}. Braces expand even when no such file exists.`;
      }
    }
    if (tok.glob) {
      const hits = Shell.expandGlob(tok);
      if (hits.length === 1 && hits[0] === t) return `Glob ${code(t)} matches nothing, so it stays as typed — ⚠ no such file.`;
      const parts = [];
      if (t.includes('*')) parts.push('<code>*</code> any characters');
      if (t.includes('?')) parts.push('<code>?</code> exactly one character');
      if (/\[!|\[\^/.test(t)) parts.push('<code>[!…]</code> one character NOT in the set');
      else if (t.includes('[')) parts.push('<code>[…]</code> one character from the set');
      return `Glob (${parts.join(', ')}): the <b>shell</b> expands this before the command runs, into ${hits.map(code).join(' ')}.`;
    }
    if (Shell.isFile(t)) return 'File to search.';
    if (Shell.isDir(t)) {
      return o.recursive
        ? `Directory${t === '.' ? ' (<code>.</code> = the current directory)' : ''} — searched recursively.`
        : '⚠ This is a directory. grep needs <code>-r</code> to search inside directories.';
    }
    return '⚠ No such file or directory. Check the Files panel for valid paths (Tab completes them).';
  }

  function grepRows(seg, cmd, piped) {
    const argv = seg.slice(1).map((t) => t.text);
    const P = Shell.parseGrep(argv, cmd);
    const rows = [{ tok: cmd, kind: 'cmd', desc: COMMAND_DOCS[cmd] }];
    P.parts.forEach((part) => {
      const tok = seg[part.idx + 1];
      if (part.kind === 'flag') {
        const sub = part.keys.map((k) => {
          const f = FLAGS[k];
          return { piece: f ? (part.keys.length > 1 ? f[0].split(' ')[0] : part.text) : k, desc: flagDesc(k, part.value) };
        });
        if (part.keys.length === 1 && part.keys[0] === 'regexp') {
          rows.push({ tok: part.text, kind: 'flag', desc: 'Pattern given with <code>-e</code>:', sub: explainPattern(part.value, P.opts.mode) });
        } else if (sub.length === 1) {
          rows.push({ tok: part.text, kind: 'flag', desc: sub[0].desc });
        } else {
          rows.push({ tok: part.text, kind: 'flag', desc: `${sub.length} flags written together:`, sub });
        }
      } else if (part.kind === 'pattern') {
        rows.push({
          tok: tok.quoted ? (tok.text.includes("'") ? `"${tok.text}"` : `'${tok.text}'`) : tok.text,
          kind: 'pattern',
          desc: `<b>Pattern</b> — what to look for${tok.quoted ? ' (quoted, so the shell passes it unchanged)' : ''}.` + (P.opts.mode === 'fixed' ? '' : ' Reading it piece by piece:'),
          sub: explainPattern(part.text, P.opts.mode),
        });
      } else if (part.kind === 'file') {
        rows.push({ tok: tok.text, kind: 'file', desc: explainFile(tok, P.opts) });
      } else if (part.kind === 'endopts') {
        rows.push({ tok: '--', kind: 'flag', desc: 'End of options: everything after this is a pattern or file, even if it starts with <code>-</code>.' });
      }
    });
    if (!P.operands.length && !P.opts.recursive && piped) {
      rows.push({ tok: '(stdin)', kind: 'file', desc: 'No file given, so grep reads the output of the previous command.' });
    }
    return { rows, P };
  }

  function otherRows(seg, cmd) {
    const rows = [{ tok: cmd, kind: 'cmd', desc: COMMAND_DOCS[cmd] || '⚠ Command not available in this trainer.' }];
    const toks = seg.slice(1);
    // xargs: the rest is a command of its own.
    if (cmd === 'xargs' && toks.length) {
      const inner = otherRows(toks, toks[0].text);
      inner[0].desc += ' <span class="dim">(run by xargs, with the input words appended as arguments)</span>';
      return rows.concat(inner);
    }
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      const x = t.text;
      if (x.startsWith('-') && x !== '-') {
        let tok = x;
        const last = x[x.length - 1];
        if (x.length === 2 && (VALUED[cmd] || '').includes(last) && toks[i + 1]) tok += ' ' + toks[++i].text;
        rows.push({ tok, kind: 'flag', desc: explainShortFlag(cmd, tok.split(' ')[0]) + (tok.includes(' ') ? ` = <code>${esc(tok.split(' ').slice(1).join(' '))}</code>` : '') });
      } else if (cmd === 'awk' && /print|^\s*\//.test(x)) {
        rows.push({ tok: `'${x}'`, kind: 'pattern', desc: explainAwkProgram(x) });
      } else if (cmd === 'ps') {
        rows.push({ tok: x, kind: 'flag', desc: '<code>a</code> all users, <code>u</code> user-oriented columns, <code>x</code> include processes without a terminal.' });
      } else if ((cmd === 'kill') && /^\d+$/.test(x)) {
        rows.push({ tok: x, kind: 'file', desc: 'PID of the process to signal (column 2 of <code>ps aux</code>).' });
      } else if (cmd === 'pgrep' || cmd === 'pkill') {
        rows.push({ tok: x, kind: 'pattern', desc: 'Pattern (extended regex) matched against the process name (full command line with <code>-f</code>).' });
      } else {
        let desc = Shell.isFile(x) || Shell.isDir(x) ? 'File or directory.' : 'Argument.';
        if (t.glob || t.brace) desc = explainFile(t, {});
        else if (t.quoted && /[*?[{]/.test(x)) desc = 'Quoted, so the shell does <b>not</b> expand <code>* ? [ ] { }</code>: the command gets this text as is.';
        rows.push({ tok: t.quoted ? `"${x}"` : x, kind: 'file', desc });
      }
    }
    return rows;
  }

  function rowsHtml(rows) {
    return rows.map((r) => {
      const sub = r.sub && r.sub.length
        ? `<ul class="pieces">${r.sub.map((s) => `<li>${s.piece === 'note' ? '' : `<code class="piece">${esc(s.piece)}</code>`}<span>${s.desc}</span></li>`).join('')}</ul>`
        : '';
      return `<div class="xrow"><code class="tok k-${r.kind}">${esc(r.tok)}</code><div class="xdesc">${r.desc}${sub}</div></div>`;
    }).join('');
  }

  function referenceHtml() {
    const order = ['ignoreCase', 'invert', 'word', 'line', 'lineNumber', 'count', 'filesWith', 'filesWithout', 'only', 'max',
      'after', 'before', 'context', 'recursive', 'include', 'exclude', 'withFilename', 'noFilename', 'extended', 'fixed', 'regexp', 'quiet'];
    const flagRows = order.map((k) => {
      const [s, l, name, d] = FLAGS[k];
      return `<tr><td><code>${esc(s)}</code>${l ? `<br><code class="dim">${esc(l)}</code>` : ''}</td><td><b>${name}</b><br>${d}</td></tr>`;
    }).join('');
    const rx = [
      ['.', 'any single character'], ['^', 'start of line'], ['$', 'end of line'],
      ['*', 'previous item 0+ times'], ['[abc]', 'one of a, b, c'], ['[^abc]', 'any char except a, b, c'],
      ['[0-9]', 'a digit (also <code>[[:digit:]]</code>)'], ['\\.', 'a literal dot'],
      ['\\< \\>', 'start / end of a word'], ['+  (BRE: \\+)', 'previous item 1+ times'],
      ['?  (BRE: \\?)', 'previous item optional'], ['a|b  (BRE: a\\|b)', 'a or b'],
      ['{n}  {n,m}', 'exactly n / n to m times'], ['( )', 'group, e.g. <code>(ab)+</code>'],
    ].map(([a, b]) => `<tr><td><code>${esc(a)}</code></td><td>${b}</td></tr>`).join('');
    return `
      <p><button class="btn small" data-nav="reference">≡ Open the full command reference</button></p>
      <details class="ref"><summary>All grep options</summary><table>${flagRows}</table></details>
      <details class="ref"><summary>Regex cheat sheet</summary>
        <p class="dim">BRE = basic regex (default). With <code>-E</code> you can drop the backslashes.</p>
        <table>${rx}</table></details>
      <details class="ref"><summary>Shell tips</summary><ul class="tips">
        <li>Quote patterns with spaces or special characters: <code>"Failed password"</code>, <code>"^#"</code>.</li>
        <li><code>*.log</code> unquoted is expanded by the shell into file names; quoted, it reaches grep unchanged.</li>
        <li><code>|</code> pipes output into the next command: <code>grep ERROR f | wc -l</code>.</li>
        <li>Commands here: <code>${Shell.commands().join(' ')}</code>. <code>reset</code> restores processes, files and the git repository.</li>
        <li>Terminal: <kbd>↑</kbd>/<kbd>↓</kbd> history, <kbd>Tab</kbd> completes file names, <code>clear</code> clears.</li>
      </ul></details>`;
  }

  // Piece-by-piece rows for every pipeline segment.
  function segsHtml(segs) {
    let html = '';
    segs.forEach((seg, i) => {
      if (i > 0) html += `<div class="xrow"><code class="tok k-pipe">|</code><div class="xdesc"><b>Pipe</b>: the output of the left command becomes the input of the right one.</div></div>`;
      const cmd = seg[0].text;
      if (cmd === 'grep' || cmd === 'egrep' || cmd === 'fgrep') {
        const { rows, P } = grepRows(seg, cmd, i > 0);
        if (!P.error) html += `<p class="summary">${summarize(P, i > 0)}</p>`;
        html += rowsHtml(rows);
        if (P.error) html += `<p class="err">${esc(P.error)}</p>`;
      } else if (cmd === 'git') {
        html += rowsHtml(gitRows(seg));
      } else if (cmd === 'aws') {
        html += rowsHtml(awsRows(seg));
      } else {
        html += rowsHtml(otherRows(seg, cmd));
      }
    });
    return html;
  }

  function render(line) {
    const syntax = `<p class="syntax"><code class="tok k-cmd">grep</code> <code class="tok k-flag">[OPTIONS]</code> <code class="tok k-pattern">PATTERN</code> <code class="tok k-file">[FILE...]</code></p>`;
    if (!line || !line.trim()) {
      return `<section><h3>How grep commands are built</h3>${syntax}
        <p class="dim">Type a command in the terminal and press Help to get it explained piece by piece.</p></section>${referenceHtml()}`;
    }
    let segs;
    try {
      segs = Shell.splitPipes(Shell.tokenize(line));
    } catch (e) {
      return `<section><h3>Your command</h3><pre class="cmdline">${esc(line)}</pre><p class="err">${esc(e.message)}</p></section>${referenceHtml()}`;
    }
    let html = `<section><h3>Your command</h3><pre class="cmdline">${esc(line)}</pre>${segsHtml(segs)}`;
    html += `</section><section><h3>General form</h3>${syntax}</section>`;
    return html + referenceHtml();
  }

  // Options a command line does not use (subcommand options for git), most important first (doc order).
  // Up to SHOWN_FLAGS are listed, counting the used ones; the rest collapse under "Other".
  const SHOWN_FLAGS = 6;
  function moreFlags(words) {
    const d = Shell.docs()[words[0]];
    if (!d) return '';
    let flags = d.flags || [], label = d.name;
    const sub = d.subcommands && words[1] && d.subcommands.find((x) => x.name === words[1] || x.name === words.slice(1, 3).join(' '));
    if (sub) { flags = sub.flags || []; label += ' ' + sub.name; }
    const used = (f) => words.slice(1).some((w) => {
      if (f.long && w.split('=')[0] === f.long.split(/[ =]/)[0]) return true;
      if (!/^-[A-Za-z]$/.test(f.f) || !/^-[^-]/.test(w)) return w === f.f;
      return w[1] === f.f[1] || (/^-[A-Za-z]+$/.test(w) && w.includes(f.f[1]));
    });
    const rest = flags.filter((f) => !used(f));
    if (!rest.length) return '';
    const usedN = flags.length - rest.length;
    const shown = rest.slice(0, Math.max(0, SHOWN_FLAGS - usedN));
    const hidden = rest.slice(shown.length);
    const row = (f) => `
      <div class="pop-row"><code>${esc(f.f)}${f.arg ? ' ' + esc(f.arg) : ''}</code>${f.long ? ` <code>${esc(f.long)}</code>` : ''}${f.real ? ' <span class="badge real">real only</span>' : ''}<div>${f.d}</div></div>`;
    return (shown.length ? `<div class="pop-flags"><div class="pop-label">${usedN ? 'More' : 'Main'} <code>${esc(label)}</code> options</div>${shown.map(row).join('')}</div>` : '')
      + (hidden.length ? `<details class="pop-more"><summary>Other <code>${esc(label)}</code> options (${hidden.length})</summary>${hidden.map(row).join('')}</details>` : '');
  }

  // Short explanation for the right-click popover: a bare flag, a command name or a whole command line.
  // prefer: command names to list first for a bare flag. Returns null when the text is not a command.
  function quick(text, prefer) {
    const t = text.trim().replace(/^\$\s*/, '');
    if (!t || t.length > 300) return null;
    const docs = Shell.docs();
    const refBtn = (n) => `<button class="crumb-link" data-ref="${esc(n)}">Reference: ${esc(n)}</button>`;
    if (/^--?[\w-]+$/.test(t)) {
      const hits = [];
      const same = (f) => f.f === t || (f.long && f.long.split(/[ =]/)[0] === t);
      Object.values(docs).forEach((d) => {
        (d.flags || []).forEach((f) => { if (same(f)) hits.push({ cmd: d.name, what: `${d.name} ${f.f}`, f }); });
        (d.subcommands || []).forEach((s) => (s.flags || []).forEach((f) => { if (same(f)) hits.push({ cmd: d.name, what: `${d.name} ${s.name} ${f.f}`, f }); }));
      });
      if (!hits.length) return null;
      const rank = (h) => ((prefer || []).includes(h.cmd) ? 0 : 1);
      hits.sort((a, b) => rank(a) - rank(b));
      return hits.slice(0, 4).map((h) => `<div class="pop-row"><code>${esc(h.what)}${h.f.arg ? ' ' + esc(h.f.arg) : ''}</code>${h.f.long ? ` <code class="dim">${esc(h.f.long)}</code>` : ''}<div>${h.f.d}</div></div>`).join('')
        + (hits.length > 4 ? `<p class="dim small">…and ${hits.length - 4} more — search the Reference.</p>` : '');
    }
    if (docs[t]) return `<p class="syntax"><code>${esc(docs[t].synopsis)}</code></p><p>${docs[t].summary}</p>${moreFlags([t])}${refBtn(t)}`;
    let segs;
    try { segs = Shell.splitPipes(Shell.tokenize(t)); } catch (e) { return null; }
    if (!segs.length || !segs.every((seg) => seg.length && (Shell.has(seg[0].text) || docs[seg[0].text]))) return null;
    const more = segs.map((seg) => moreFlags(seg.map((x) => x.text))).filter((h, i, a) => h && a.indexOf(h) === i).join('');
    return `<div class="pop-rows">${segsHtml(segs)}</div>${more}<button class="crumb-link" data-explain="${esc(t)}">Full explanation</button>`;
  }

  window.Help = { render, quick };
})();
