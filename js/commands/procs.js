// Mock process table (window.MOCK_PROCS): ps kill pgrep pkill lsof. reset restores it.
(function () {
  'use strict';

  const { ShellError, parseFlags, txt } = Shell;
  const { posixToJs } = window.Regex;

  // ---------- processes ----------
  const clone = (o) => JSON.parse(JSON.stringify(o));
  let PROCS = clone(window.MOCK_PROCS || []);
  const PS_USER = 'lovro';
  const resetProcs = () => { PROCS = clone(window.MOCK_PROCS || []); };
  const procSnapshot = () => PROCS.map((p) => p.pid).sort((a, b) => a - b).join(',');

  const PS_HEADER = 'USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND';
  const psLine = (p) => [
    p.user.slice(0, 8).padEnd(8), String(p.pid).padStart(7), p.cpu.toFixed(1).padStart(4), p.mem.toFixed(1).padStart(4),
    String(p.vsz).padStart(6), String(p.rss).padStart(5), ' ' + p.tty.padEnd(8), p.stat.padEnd(4), p.start.padEnd(5),
    p.time.padStart(6), p.cmd,
  ].join(' ');

  // Other commands of the same pipeline run at the same time, so ps lists them too (the classic `grep` line).
  function pipelineProcs(ctx) {
    if (!ctx || !ctx.pipeline) return [];
    return ctx.pipeline
      .map((text, i) => ({ text, i }))
      .filter((s) => s.i !== ctx.index)
      .map((s) => ({
        user: PS_USER, pid: 2400 + s.i, cpu: 0, mem: 0, vsz: 6480, rss: 2200, tty: 'pts/0', stat: s.i < ctx.index ? 'S+' : 'R+',
        start: '08:30', time: '0:00', comm: s.text.split(' ')[0], cmd: s.text, transient: true,
      }));
  }

  const SIGNALS = { 9: 'KILL', 15: 'TERM', 1: 'HUP', 2: 'INT', KILL: 'KILL', TERM: 'TERM', HUP: 'HUP', INT: 'INT' };
  function parseSignal(s) {
    const name = SIGNALS[s.replace(/^SIG/, '')];
    if (!name) throw new ShellError(`kill: ${s}: invalid signal specification (try -9 or -TERM)`);
    return name;
  }

  // Returns error message or null.
  function signalPid(pid, sig, cmd) {
    const p = PROCS.find((x) => x.pid === pid);
    if (!p) return `${cmd}: (${pid}) - No such process`;
    if (pid === 1) return `${cmd}: (1) - Operation not permitted`;
    if (sig !== 'KILL' && p.ignoresTerm) return null; // process ignores the signal and keeps running
    const dead = new Set([pid]);
    let grew = true;
    while (grew) {
      grew = false;
      PROCS.forEach((x) => { if (x.ppid != null && dead.has(x.ppid) && !dead.has(x.pid)) { dead.add(x.pid); grew = true; } });
    }
    PROCS = PROCS.filter((x) => !dead.has(x.pid));
    return null;
  }

  function procMatcher(flags, pattern, cmd) {
    let re;
    try { re = new RegExp(posixToJs(pattern, true), flags.i ? 'i' : ''); } catch (e) { throw new ShellError(`${cmd}: invalid pattern`); }
    return (p) => re.test(flags.f ? p.cmd : p.comm) && (!flags.u || p.user === flags.u);
  }


  Shell.onReset(resetProcs);
  Shell.procSnapshot = procSnapshot;

  Shell.register('ps', function ps(args, stdin, ctx) {
    const opts = args.join(' ').replace(/^-/, '');
    if (args.length && !['aux', 'ax', 'au', 'ef', 'e', 'A'].includes(opts)) {
      throw new ShellError(`ps: this trainer supports 'ps aux' (got 'ps ${args.join(' ')}')`);
    }
    const rows = [...PROCS, ...pipelineProcs(ctx)].sort((a, b) => a.pid - b.pid);
    return { out: txt([PS_HEADER, ...rows.map(psLine)]), err: [], status: 0 };
  });

  Shell.register('kill', function kill(args) {
    if (!args.length) throw new ShellError('kill: usage: kill [-9 | -s SIGNAL] PID...');
    let sig = 'TERM';
    const pids = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-s') { sig = parseSignal(args[++i] || ''); continue; }
      if (a === '-l') return { out: txt(['1) SIGHUP  2) SIGINT  9) SIGKILL  15) SIGTERM']), err: [], status: 0 };
      if (/^-/.test(a) && !pids.length) { sig = parseSignal(a.slice(1)); continue; }
      pids.push(a);
    }
    if (!pids.length) throw new ShellError('kill: no process ID given');
    const err = [];
    pids.forEach((a) => {
      if (!/^\d+$/.test(a)) { err.push(`kill: ${a}: arguments must be process IDs`); return; }
      const e = signalPid(+a, sig, 'kill');
      if (e) err.push(e);
    });
    return { out: [], err, status: err.length ? 1 : 0 };
  });

  Shell.register('pgrep', function pgrep(args) {
    const { flags, files } = parseFlags(args, 'pgrep', 'flai', { u: 'str' });
    if (files.length !== 1) throw new ShellError('pgrep: give exactly one pattern, e.g. pgrep nginx');
    const match = procMatcher(flags, files[0], 'pgrep');
    const hits = PROCS.filter(match);
    const out = hits.map((p) => String(p.pid) + (flags.a ? ' ' + p.cmd : flags.l ? ' ' + p.comm : ''));
    return { out: txt(out), err: [], status: hits.length ? 0 : 1 };
  });

  Shell.register('pkill', function pkill(args) {
    let sig = 'TERM';
    const rest = args.filter((a) => {
      if (/^-(\d+|[A-Z]+)$/.test(a)) { sig = parseSignal(a.slice(1)); return false; }
      return true;
    });
    const { flags, files } = parseFlags(rest, 'pkill', 'fi', { u: 'str' });
    if (files.length !== 1) throw new ShellError('pkill: give exactly one pattern, e.g. pkill sleep');
    const match = procMatcher(flags, files[0], 'pkill');
    const hits = PROCS.filter(match).map((p) => p.pid);
    hits.forEach((pid) => signalPid(pid, sig, 'pkill'));
    return { out: [], err: [], status: hits.length ? 0 : 1 };
  });

  // lsof: selections (-i -p -c -u FILE) are ORed, ANDed with -a. -n/-P accepted (names are never resolved here).
  const LSOF_HEADER = 'COMMAND    PID     USER   FD   TYPE NODE NAME';
  function inetMatch(spec) {
    const m = /^(tcp|udp)?(?:@([\w.-]+))?(?::(\d+))?$/i.exec(spec || '');
    if (!m) throw new ShellError(`lsof: unsupported -i spec '${spec}' (try -i, -i :3000, -i TCP:80 or -i @github.com)`);
    const host = m[2] && new RegExp(`(^|->)${m[2].replace(/\./g, '\\.')}:`);
    return (r) => r[2] !== '' && (!m[1] || r[2] === m[1].toUpperCase()) && (!host || host.test(r[3])) && (!m[3] || new RegExp(`:${m[3]}\\b`).test(r[3]));
  }
  Shell.register('lsof', function lsof(args) {
    const sel = [];
    let terse = false, and = false;
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      const next = () => { if (i + 1 >= args.length) throw new ShellError(`lsof: ${a} needs a value`); return args[++i]; };
      if (/^-[nPta]+$/.test(a) && !/^-i/.test(a)) { if (a.includes('t')) terse = true; if (a.includes('a')) and = true; continue; }
      if (/^-[nPt]*i/.test(a)) {
        if (a.includes('t')) terse = true;
        const inl = a.replace(/^-[nPt]*i/, '');
        const spec = inl || (/^(:|@|tcp|udp)/i.test(args[i + 1] || '') ? args[++i] : '');
        const m = inetMatch(spec);
        sel.push((p, r) => m(r));
        continue;
      }
      if (a === '-p') { const pids = next().split(',').map(Number); sel.push((p) => pids.includes(p.pid)); continue; }
      if (a === '-c') { const c = next(); sel.push((p) => p.comm.startsWith(c)); continue; }
      if (a === '-u') { const u = next(); sel.push((p) => p.user === u); continue; }
      if (/^-/.test(a)) throw new ShellError(`lsof: unsupported option ${a} (supported here: -i -t -p -c -u -a -n -P)`);
      const f = a.replace(/^\.\//, '');
      sel.push((p, r) => r[3] === f);
    }
    const rows = [];
    PROCS.forEach((p) => (p.open || []).forEach((r) => {
      const ok = !sel.length || (and ? sel.every((s) => s(p, r)) : sel.some((s) => s(p, r)));
      if (ok) rows.push([p, r]);
    }));
    if (!rows.length) return { out: [], err: [], status: 1 };
    if (terse) return { out: txt([...new Set(rows.map(([p]) => p.pid))].map(String)), err: [], status: 0 };
    const line = ([p, r]) => [p.comm.slice(0, 9).padEnd(9), String(p.pid).padStart(5), p.user.slice(0, 8).padStart(8), r[0].padStart(4), r[1].padStart(6), r[2].padStart(4), r[3]].join(' ');
    return { out: txt([LSOF_HEADER, ...rows.map(line)]), err: [], status: 0 };
  });


  // ---------- reference ----------
  Shell.doc('ps', {
    group: 'Processes', synopsis: 'ps aux', summary: 'List running processes: user, PID, CPU, memory, …, command.',
    flags: [
      { f: 'aux', d: '<code>a</code> all users, <code>u</code> user-oriented columns, <code>x</code> also processes without a terminal.', ex: 'ps aux' },
      { f: '-ef', d: 'All processes, System V style columns (UID PID PPID … CMD).', real: true },
      { f: '-o', arg: 'COLS', d: 'Choose columns, e.g. <code>-o pid,ppid,cmd</code>.', real: true },
    ],
    recipes: [['ps aux | grep "[n]ginx"', 'Find by name (bracket trick hides grep).'], ['ps aux | sort -rnk 3 | head -n 3', 'Top CPU users.']],
    seeAlso: ['pgrep', 'kill', 'lsof'],
  });
  Shell.doc('kill', {
    group: 'Processes', synopsis: 'kill [-SIGNAL] PID…', summary: 'Send a signal to processes by PID. Default TERM ("please stop").',
    flags: [
      { f: '-9', d: 'KILL: forced, cannot be ignored or cleaned up after.', ex: 'kill -9 1544' },
      { f: '-15', d: 'TERM: the default, lets the program finish cleanly.', ex: 'kill -15 1388' },
      { f: '-s', arg: 'NAME', d: 'Signal by name: <code>-s KILL</code>.', ex: 'kill -s TERM 1388' },
      { f: '-l', d: 'List signal names.', ex: 'kill -l' },
      { f: '-HUP', d: 'HUP: many servers reload their config on it.', ex: 'kill -HUP 845' },
    ],
    recipes: [["ps aux | grep \"[s]leep\" | awk '{print $2}' | xargs kill", 'Find and stop in one line.']],
    seeAlso: ['pkill', 'ps'],
  });
  Shell.doc('pgrep', {
    group: 'Processes', synopsis: 'pgrep [OPTIONS] PATTERN', summary: 'Print the PIDs of processes whose name matches a pattern.',
    flags: [
      { f: '-l', d: 'Also print the name.', ex: 'pgrep -l nginx' },
      { f: '-a', d: 'Also print the full command line.', ex: 'pgrep -a node' },
      { f: '-f', d: 'Match against the full command line, not just the name.', ex: 'pgrep -f server.js' },
      { f: '-i', d: 'Ignore case.' },
      { f: '-u', arg: 'USER', d: 'Only processes of this user.', ex: 'pgrep -u lovro sleep' },
    ],
    recipes: [['pgrep -l sleep', 'Which sleep processes run.']],
    seeAlso: ['pkill', 'ps'],
  });
  Shell.doc('pkill', {
    group: 'Processes', synopsis: 'pkill [-SIGNAL] [OPTIONS] PATTERN', summary: 'Signal (default TERM) every process whose name matches a pattern.',
    flags: [
      { f: '-f', d: 'Match the full command line.', ex: 'pkill -f "server.js"' },
      { f: '-9', d: 'Signal KILL (forced).' },
      { f: '-i', d: 'Ignore case.' },
      { f: '-u', arg: 'USER', d: 'Only processes of this user.' },
    ],
    recipes: [['pkill sleep', 'Stop every sleep.']],
    seeAlso: ['pgrep', 'kill'],
    notes: ['Check first with <code>pgrep -l PATTERN</code>: pkill stops <b>all</b> matches.'],
  });
  Shell.doc('lsof', {
    group: 'Processes', synopsis: 'lsof [OPTIONS] [FILE]', summary: '<b>L</b>i<b>s</b>t <b>o</b>pen <b>f</b>iles: which process has which file, port or socket open.',
    flags: [
      { f: '-i', arg: '[@HOST][:PORT]', d: 'Network connections only; <code>-i :3000</code> = who uses port 3000, <code>-i @github.com</code> = who talks to that site.', ex: 'lsof -i :3000' },
      { f: '-t', d: 'Terse: print only PIDs (ready for <code>xargs kill</code>).', ex: 'lsof -t -i :8000' },
      { f: '-p', arg: 'PID', d: 'Files of one process.', ex: 'lsof -p 1402' },
      { f: '-c', arg: 'NAME', d: 'Processes whose name starts with NAME.', ex: 'lsof -c nginx' },
      { f: '-u', arg: 'USER', d: 'Processes of one user.', ex: 'lsof -u mila' },
      { f: '-a', d: 'AND the selections (default is OR).', ex: 'lsof -a -u lovro -i' },
      { f: '-n', d: "Don't turn IPs into host names (faster)." },
      { f: '-P', d: "Don't turn port numbers into names (<code>80</code>, not <code>http</code>)." },
      { f: 'FILE', d: 'Who has this file open.', ex: 'lsof logs/server.log' },
    ],
    recipes: [['lsof -i :3000', '"Port already in use": who has it?'], ['lsof -i @api.github.com', 'Who is connected to a website.'], ['lsof -t -i :3000 | xargs kill', 'Free the port.'], ['lsof -i | grep LISTEN', 'All listening ports.']],
    seeAlso: ['ps', 'kill', 'pgrep'],
    notes: ['On a real machine you often need <code>sudo</code> to see other users\' processes.', 'Columns here are trimmed: real lsof also prints DEVICE and SIZE/OFF.'],
  });
})();
