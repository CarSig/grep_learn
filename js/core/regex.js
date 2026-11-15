// Regex helpers shared by commands: POSIX BRE/ERE -> JS, globs -> JS. Exposes window.Regex.
(function () {
  'use strict';

  // Glob -> RegExp. slash = true lets * and ? match "/" (grep --include, git pathspecs).
  function globToRe(g, slash) {
    const any = slash ? '.' : '[^/]';
    let r = '^';
    for (let i = 0; i < g.length; i++) {
      const c = g[i];
      if (c === '*') r += any + '*';
      else if (c === '?') r += any;
      else if (c === '[') {
        const j = g.indexOf(']', i + 2);
        if (j > 0) {
          let cls = g.slice(i + 1, j);
          if (cls[0] === '!') cls = '^' + cls.slice(1);
          r += '[' + cls.replace(/\\/g, '\\\\') + ']';
          i = j;
        } else r += '\\[';
      } else r += c.replace(/[.+^${}()|\\/]/g, '\\$&');
    }
    return new RegExp(r + '$');
  }


  // ---------- POSIX regex -> JS regex ----------
  const CLASSES = {
    alpha: 'A-Za-z', digit: '0-9', alnum: 'A-Za-z0-9', upper: 'A-Z', lower: 'a-z',
    space: ' \\t\\n\\r\\f\\v', blank: ' \\t', punct: '!-\\/:-@\\[-`{-~', xdigit: '0-9A-Fa-f',
  };

  // p[i] === '['. Returns {src, end} where end is index of the closing ']'.
  function parseBracket(p, i) {
    let j = i + 1;
    let out = '[';
    if (p[j] === '^') { out += '^'; j++; }
    if (p[j] === ']') { out += '\\]'; j++; }
    const start = j;
    while (j < p.length && p[j] !== ']') {
      if (p[j] === '[' && p[j + 1] === ':') {
        const k = p.indexOf(':]', j + 2);
        if (k < 0) throw new Error('Unmatched [, [^, [:, [., or [=');
        const name = p.slice(j + 2, k);
        if (!CLASSES[name]) throw new Error('Invalid character class name');
        out += CLASSES[name];
        j = k + 2;
        continue;
      }
      if (p[j] === '\\') out += '\\\\';
      else if (p[j] === '[') out += '\\[';
      else out += p[j];
      j++;
    }
    if (j >= p.length) throw new Error('Unmatched [, [^, [:, [., or [=');
    const inner = p.slice(start, j);
    if (inner.length > 1 && inner[0] === ':' && inner[inner.length - 1] === ':') {
      throw new Error('character class syntax is [[:space:]], not [:space:]');
    }
    return { src: out + ']', end: j };
  }

  function posixToJs(p, ere) {
    let out = '';
    const atStart = () => out === '' || out.endsWith('^') || out.endsWith('(') || out.endsWith('|');
    for (let i = 0; i < p.length; i++) {
      const c = p[i];
      if (c === '\\') {
        if (i + 1 >= p.length) throw new Error('Trailing backslash');
        const n = p[++i];
        if (!ere && '+?|(){}'.includes(n)) out += n;
        else if (n === '<' || n === '>') out += '\\b';
        else if ('wWsSbB'.includes(n)) out += '\\' + n;
        else if (/[1-9]/.test(n)) out += '\\' + n;
        else out += n.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&');
        continue;
      }
      if (c === '[') {
        const b = parseBracket(p, i);
        out += b.src;
        i = b.end;
        continue;
      }
      if (c === '*' && atStart()) { out += '\\*'; continue; }
      if ('+?|(){}'.includes(c)) {
        if (!ere) { out += '\\' + c; continue; }
        if (c === '{' && !/^\{\d*(,\d*)?\}/.test(p.slice(i))) { out += '\\{'; continue; }
        if ((c === '+' || c === '?') && atStart()) { out += '\\' + c; continue; }
        out += c;
        continue;
      }
      if (c === '/') { out += '\\/'; continue; }
      out += c;
    }
    return out;
  }

  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

  function buildRegex(patterns, o) {
    const srcs = patterns.map((p) => (o.mode === 'fixed' ? escapeRe(p) : o.mode === 'perl' ? p : posixToJs(p, o.mode === 'extended')));
    let src = srcs.map((s) => '(?:' + s + ')').join('|');
    if (o.line) src = '^(?:' + src + ')$';
    else if (o.word) src = '(?<![A-Za-z0-9_])(?:' + src + ')(?![A-Za-z0-9_])';
    try {
      return new RegExp(src, o.ignoreCase ? 'gi' : 'g');
    } catch (e) {
      throw new Error('Invalid regular expression');
    }
  }

  function testLine(re, s) { re.lastIndex = 0; return re.test(s); }

  function findAll(re, s) {
    const out = [];
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(s)) !== null) {
      if (m[0] === '') { re.lastIndex++; if (re.lastIndex > s.length) break; continue; }
      out.push([m.index, m.index + m[0].length]);
    }
    return out;
  }

  window.Regex = { globToRe, posixToJs, buildRegex, escapeRe, testLine, findAll };
})();
