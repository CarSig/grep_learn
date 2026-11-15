// Processes (commands). Levels: intro lesson + tasks (with optional `about` articles) + cheat sheet.

Trainer.module({ id: 'processes', category: 'commands', group: 'Processes', name: 'Processes', commands: ['ps', 'kill', 'pgrep', 'pkill', 'lsof'], blurb: 'See running programs, their files and ports, and stop them.' });

Trainer.level({
  id: 'processes/basics', module: 'processes', name: 'Processes',
  intro: {
    title: 'Processes',
    body: `<p>Every running program is a <b>process</b> with a number, the <b>PID</b>. <code>ps aux</code> lists them all: user, PID, CPU, memory, …, command.</p>
      <p><code>kill PID</code> asks a process to stop; <code>kill -9 PID</code> forces it. <code>pgrep</code> / <code>pkill</code> find or stop by name.</p>
      <p><code>ps aux | grep nginx</code> also shows the grep itself: <code>grep "[n]ginx"</code> avoids that.</p>`,
    examples: [
      ['ps aux', 'All processes.'],
      ['ps aux | grep "[n]ginx"', 'Only nginx.'],
      ['pgrep -l sleep', 'PIDs by name.'],
    ],
  },
  cheatsheet: {
    points: [
      ['ps aux', 'All processes. Column 2 is the PID.'],
      ['ps aux | grep nginx', 'Your own <code>grep nginx</code> shows up too.'],
      ['ps aux | grep nginx | grep -v grep', 'Remove the grep line…'],
      ['ps aux | grep "[n]ginx"', '…or use the <code>[n]</code> trick: the pattern no longer matches its own command line.'],
      ["ps aux | grep \"[n]ode\" | awk '{print $2}'", 'Just the PID.'],
      ['pgrep -l nginx', '<code>pgrep</code> PIDs by name (<code>-l</code> adds the name, <code>-f</code> matches the full command).'],
      ['ps aux | sort -rnk 3 | head -n 3', 'Top CPU users.'],
      ['kill 1388', '<code>kill PID</code> asks a process to stop (TERM).'],
      ['kill -9 1544', '<code>kill -9</code> forces it (KILL, cannot be ignored).'],
      ["ps aux | grep \"[s]leep\" | awk '{print $2}' | xargs kill", 'Find and kill in one line.'],
      ['pkill -f "server.js"', '<code>pkill</code> = pgrep + kill.'],
      ['lsof -i :3000', '<code>lsof</code> (list open files): who uses port 3000.'],
      ['lsof -i TCP', 'Only TCP connections; <code>| grep LISTEN</code> = open ports.'],
      ['lsof -i @api.github.com', 'Who is connected to a website.'],
      ['lsof -t -i :3000 | xargs kill', 'Free a port: <code>-t</code> prints only PIDs.'],
    ],
    tips: ['Try plain <code>kill</code> before <code>kill -9</code>: TERM lets a program clean up.', 'Killing a parent can stop its children (nginx master → workers).', 'Type <code>reset</code> to restore all processes.'],
  },
});

Trainer.tasks('processes/basics', [
  {
    id: 'ps-overview', title: 'List processes (ps aux)',
    prompt: 'Show all running processes. Look at the columns: <code>USER</code>, <code>PID</code>, <code>%CPU</code>, …, <code>COMMAND</code>. The PID is what you need to stop a process.',
    files: ['::ps'],
    hint: '<code>ps aux</code> lists every process.',
    solution: 'ps aux',
  },
  {
    id: 'ps-grep', title: 'Find a process',
    prompt: 'Find the <code>nginx</code> processes. Look closely: an extra line shows up that is not nginx.',
    files: ['::ps'],
    hint: '<code>ps aux | grep nginx</code>. The extra line is your own <code>grep nginx</code>: it runs at the same moment, and its command line contains "nginx".',
    solution: 'ps aux | grep nginx',
  },
  {
    id: 'ps-grep-v-grep', title: 'Hide grep itself',
    prompt: 'Find the nginx processes again, but remove the line of your own grep.',
    files: ['::ps'],
    hint: 'Add <code>| grep -v grep</code>.',
    solution: 'ps aux | grep nginx | grep -v grep',
  },
  {
    id: 'ps-bracket-trick', title: 'The [n]ginx trick',
    prompt: 'Same result with a <b>single</b> grep: use a pattern that matches "nginx" but not its own command line.',
    files: ['::ps'],
    hint: '<code>grep "[n]ginx"</code>: the regex still matches "nginx", but the grep line now reads <code>grep [n]ginx</code>, which the regex does not match.',
    solution: 'ps aux | grep "[n]ginx"',
  },
  {
    id: 'ps-pid-only', title: 'Just the PID',
    prompt: 'Print only the <b>PID</b> of the <code>node</code> server.',
    files: ['::ps'],
    hint: '<code>ps aux | grep "[n]ode"</code> then <code>awk \'{print $2}\'</code> (PID is column 2).',
    solution: 'ps aux | grep "[n]ode" | awk \'{print $2}\'',
  },
  {
    id: 'pgrep', title: 'pgrep: grep for processes',
    prompt: 'Print the PIDs of all <code>nginx</code> processes with one short command.',
    files: ['::ps'],
    hint: '<code>pgrep NAME</code> prints PIDs of processes whose name matches. It never matches itself.',
    solution: 'pgrep nginx',
  },
  {
    id: 'ps-top-cpu', title: 'Who is eating the CPU?',
    prompt: 'Show the 3 processes using the most CPU (column 3), highest first.',
    files: ['::ps'],
    hint: '<code>sort -rnk 3</code> = reverse, numeric, by column 3. Then <code>head -n 3</code>.',
    solution: 'ps aux | sort -rnk 3 | head -n 3',
  },
  {
    id: 'kill-sleep', title: 'Kill a process',
    prompt: 'Stop Ana\'s <code>sleep 3600</code>. Find its PID first, then <code>kill PID</code>.',
    files: ['::ps'],
    hint: 'By hand: <code>ps aux | grep sleep</code> → read the PID in column 2 → <code>kill PID</code>. One line: <code>ps aux | grep "[s]leep 3600" | awk \'{print $2}\' | xargs kill</code>.',
    solution: 'kill 1388',
    check: 'procs',
  },
  {
    id: 'kill-runaway', title: 'Stop a runaway process',
    prompt: 'A <code>python3 src/app.py</code> process is burning ~99% CPU. Kill it (and nothing else).',
    files: ['::ps'],
    hint: 'Find it by CPU or name (<code>ps aux | grep app.py</code>), then <code>kill PID</code>.',
    solution: 'kill 1402',
    check: 'procs',
  },
  {
    id: 'kill-9', title: 'Force kill (kill -9)',
    prompt: 'Ivan\'s <code>train_model.py</code> ignores a normal <code>kill</code>. Try it, check with ps, then force it.',
    files: ['::ps'],
    hint: 'Plain <code>kill</code> sends TERM ("please stop"), which a process can ignore. <code>kill -9 PID</code> sends KILL, which it cannot.',
    solution: 'kill -9 1544',
    check: 'procs',
  },
  {
    id: 'kill-pipeline', title: 'Find and kill in one line',
    prompt: 'Kill <b>every</b> <code>sleep</code> process with a single pipeline, without typing any PID.',
    files: ['::ps'],
    hint: '<code>ps aux | grep "[s]leep" | awk \'{print $2}\' | xargs kill</code>. <code>[s]</code> keeps grep from matching itself; <code>xargs</code> turns the PIDs into arguments of kill.',
    solution: 'ps aux | grep "[s]leep" | awk \'{print $2}\' | xargs kill',
    check: 'procs',
  },
  {
    id: 'pkill', title: 'pkill',
    prompt: 'Kill the <code>node server.js</code> process using its name instead of its PID.',
    files: ['::ps'],
    hint: '<code>pkill NAME</code> = pgrep + kill. <code>-f</code> matches the full command line: <code>pkill -f "server.js"</code>.',
    solution: 'pkill node',
    check: 'procs',
  },
  {
    id: 'lsof-port', title: 'lsof: who uses a port?',
    about: `<p><b>What:</b> <code>lsof</code> = <b>l</b>i<b>s</b>t <b>o</b>pen <b>f</b>iles. For each process it shows what it has open: files, folders, and network connections (on Linux/macOS a network connection is a kind of file too).</p>
<p><b>Columns:</b> <code>COMMAND</code> name, <code>PID</code>, <code>USER</code>, <code>FD</code> (file number; <code>r</code> read, <code>w</code> write, <code>u</code> both, <code>cwd</code> current folder), <code>TYPE</code> (<code>REG</code> file, <code>DIR</code> folder, <code>IPv4</code>/<code>IPv6</code> network), <code>NAME</code>.</p>
<p><b>Network:</b> <code>-i</code> keeps only connections. <code>-i :3000</code> = port 3000, <code>-i TCP</code> = only TCP, <code>-i @github.com</code> = connections to that site. <code>(LISTEN)</code> = waiting for visitors (a server); <code>A->B (ESTABLISHED)</code> = open connection from A to B.</p>
<p><b>When:</b> "Error: port 3000 already in use" → <code>lsof -i :3000</code> tells you which program has it.</p>`,
    demo: ['lsof -p 1403', 'lsof -i TCP'],
    prompt: 'Your app says <i>"port 3000 already in use"</i>. Find which process listens on port <code>3000</code>.',
    files: ['::ps'],
    hint: '<code>lsof -i :PORT</code>',
    solution: 'lsof -i :3000',
  },
  {
    id: 'lsof-listen', title: 'All open ports',
    prompt: 'List every TCP port a server is <b>listening</b> on (lines with <code>LISTEN</code>).',
    files: ['::ps'],
    hint: '<code>lsof -i TCP</code> shows TCP connections; keep the <code>LISTEN</code> lines with grep.',
    solution: 'lsof -i TCP | grep LISTEN',
  },
  {
    id: 'lsof-site', title: 'Who talks to a website?',
    prompt: 'Which process is connected to <code>api.github.com</code>?',
    files: ['::ps'],
    hint: '<code>lsof -i @HOST</code>. Or <code>lsof -i | grep github</code>.',
    solution: 'lsof -i @api.github.com',
  },
  {
    id: 'lsof-file', title: 'Who has a file open?',
    prompt: 'Which processes have <code>logs/server.log</code> open?',
    files: ['::ps'],
    hint: '<code>lsof FILE</code>',
    solution: 'lsof logs/server.log',
  },
  {
    id: 'lsof-kill-port', title: 'Free a port',
    prompt: 'Free port <code>8000</code>: kill whatever listens on it, in one line, without typing the PID.',
    files: ['::ps'],
    hint: '<code>-t</code> makes lsof print only PIDs: <code>lsof -t -i :8000 | xargs kill</code>.',
    solution: 'lsof -t -i :8000 | xargs kill',
    check: 'procs',
  },
  {
    id: 'kill-parent', title: 'Parents and children',
    prompt: 'Stop nginx completely: master <b>and</b> workers, with one <code>kill</code> of a single PID.',
    files: ['::ps'],
    hint: 'Killing the <code>nginx: master</code> process also stops its workers. Find the master PID.',
    solution: 'kill 845',
    check: 'procs',
  },
]);

// ---------- Search and filter ----------
Trainer.level({
  id: 'processes/search', module: 'processes', name: 'Search and filter',
  intro: {
    title: 'Searching the process list',
    body: `<p><code>ps aux</code> is just text, so every text tool works on it: <code>grep</code> by name or user, <code>awk</code> by column, <code>sort</code> by CPU or memory.</p>
      <p>Columns: 1 <code>USER</code> · 2 <code>PID</code> · 3 <code>%CPU</code> · 4 <code>%MEM</code> · 9 <code>START</code> · 11 <code>COMMAND</code>.</p>`,
    examples: [
      ['ps aux | grep "^ivan"', 'Lines that start with a user name.'],
      ["ps aux | awk '$3 > 10'", 'Rows where column 3 (CPU) is above 10.'],
      ['ps aux | sort -rnk 4 | head -n 3', 'Top memory users.'],
    ],
  },
  cheatsheet: {
    points: [
      ['ps aux | grep "^USER"', 'Processes of one user (<code>^</code> = start of the line = the USER column).'],
      ["ps aux | awk '$3 > 10'", 'Filter by a number: CPU above 10.'],
      ["ps aux | awk 'NR>1 {print $1}' | sort | uniq -c", 'Count processes per user (<code>NR&gt;1</code> skips the header).'],
      ['ps aux | sort -rnk 4 | head -n 3', 'Sort by column 4 (memory), biggest first.'],
      ['pgrep -a python3', 'PID and full command line by name.'],
    ],
    tips: ['Column numbers: count the header words of <code>ps aux</code> from 1.', 'The header line is not a process: skip it with <code>NR&gt;1</code> or <code>grep -v PID</code>.'],
  },
});

Trainer.tasks('processes/search', [
  {
    id: 'ps-user', title: 'Processes of one user',
    prompt: 'Show only the processes of user <code>ivan</code>.',
    files: ['::ps'],
    hint: 'The user is the first column: <code>grep "^ivan"</code> matches it at the start of the line.',
    solution: 'ps aux | grep "^ivan"',
  },
  {
    id: 'ps-user-count', title: 'How many processes?',
    prompt: 'How many processes does user <code>lovro</code> run? Print just the number.',
    files: ['::ps'],
    hint: '<code>grep -c</code> counts matching lines.',
    solution: 'ps aux | grep -c "^lovro"',
  },
  {
    id: 'ps-users', title: 'Which users run something?',
    prompt: 'List every user name that owns a process, each once.',
    files: ['::ps'],
    hint: 'Column 1, without the header (<code>NR&gt;1</code>), then <code>sort -u</code>.',
    solution: "ps aux | awk 'NR>1 {print $1}' | sort -u",
  },
  {
    id: 'ps-per-user', title: 'Processes per user',
    prompt: 'Count the processes per user, the user with the most first.',
    files: ['::ps'],
    hint: 'Names of column 1 → <code>sort | uniq -c | sort -rn</code>.',
    solution: "ps aux | awk 'NR>1 {print $1}' | sort | uniq -c | sort -rn",
  },
  {
    id: 'ps-cpu-over', title: 'Busy processes',
    prompt: 'Show the processes that use more than <code>10</code> % CPU.',
    files: ['::ps'],
    hint: 'CPU is column 3: <code>awk \'$3 > 10\'</code>.',
    solution: "ps aux | awk '$3 > 10'",
  },
  {
    id: 'ps-cpu-pids', title: 'PIDs of busy processes',
    prompt: 'Print only the PIDs of the processes that use more than <code>10</code> % CPU.',
    files: ['::ps'],
    hint: 'Add an action: <code>awk \'$3 > 10 {print $2}\'</code>.',
    solution: "ps aux | awk '$3 > 10 {print $2}'",
  },
  {
    id: 'ps-mem-top', title: 'Memory hogs',
    prompt: 'Show the <code>2</code> processes that use the most memory.',
    files: ['::ps'],
    hint: 'Sort numerically on column 4, biggest first: <code>sort -rnk 4</code>, then <code>head</code>.',
    solution: 'ps aux | sort -rnk 4 | head -n 2',
  },
  {
    id: 'ps-started', title: 'Started at…',
    prompt: 'Which processes were started at <code>08:04</code>? (column 9)',
    files: ['::ps'],
    hint: '<code>awk \'$9 == "08:04"\'</code>',
    solution: "ps aux | awk '$9 == \"08:04\"'",
  },
  {
    id: 'ps-python', title: 'Find by command line',
    prompt: 'Which <code>python3</code> programs run, and what scripts? Hide the grep line.',
    files: ['::ps'],
    hint: '<code>grep "[p]ython3"</code>',
    solution: 'ps aux | grep "[p]ython3"',
  },
  {
    id: 'pgrep-full', title: 'PID with full command',
    prompt: 'Print the PID and full command line of the <code>node</code> process.',
    files: ['::ps'],
    hint: '<code>pgrep -a NAME</code>',
    solution: 'pgrep -a node',
  },
]);

// ---------- Ports and network ----------
Trainer.level({
  id: 'processes/network', module: 'processes', name: 'Ports and network',
  intro: {
    title: 'Who is on the network?',
    body: `<p><code>lsof -i</code> lists network connections with the process behind each. <b>TCP</b> is the common protocol for web servers and databases.</p>
      <ul><li><code>(LISTEN)</code>: a server waiting on a port</li><li><code>(ESTABLISHED)</code>: a live connection <code>local->remote</code></li></ul>
      <p>Several selections in one <code>lsof</code> are <b>ORed</b>; add <code>-a</code> to require all of them.</p>`,
    examples: [
      ['lsof -i', 'All network connections.'],
      ['lsof -i | grep ESTABLISHED', 'Live connections.'],
      ['lsof -a -u ivan -i', 'Network connections of one user (<code>-a</code> = AND).'],
    ],
  },
  cheatsheet: {
    points: [
      ['lsof -i', 'All network connections.'],
      ['lsof -i TCP', 'Only TCP.'],
      ['lsof -i :5432', 'One port.'],
      ['lsof -i | grep LISTEN', 'Servers waiting for connections (open ports).'],
      ['lsof -i | grep ESTABLISHED', 'Live connections.'],
      ['lsof -a -u ivan -i', '<code>-a</code>: user <b>and</b> network (without it: user <b>or</b> network).'],
      ['lsof -a -c node -i', 'Network connections of a process name.'],
      ['lsof -t -i :3000', 'Only the PID.'],
      ['lsof -p 1402', 'Everything one PID has open.'],
    ],
    tips: ['<code>localhost:PORT</code> = reachable from this machine only; <code>*:PORT</code> = from everywhere.', 'Port busy? <code>lsof -i :PORT</code>, then <code>kill</code> the PID.'],
  },
});

Trainer.tasks('processes/network', [
  {
    id: 'net-all', title: 'All connections',
    prompt: 'List every network connection with its process.',
    files: ['::ps'],
    hint: '<code>lsof -i</code>',
    solution: 'lsof -i',
  },
  {
    id: 'net-established', title: 'Live connections',
    prompt: 'Show only the connections that are currently <b>established</b> (not just listening).',
    files: ['::ps'],
    hint: '<code>lsof -i | grep ESTABLISHED</code>',
    solution: 'lsof -i | grep ESTABLISHED',
  },
  {
    id: 'net-listen-count', title: 'How many open ports?',
    prompt: 'How many <code>LISTEN</code> lines are there? Print just the number.',
    files: ['::ps'],
    hint: '<code>grep -c</code> counts lines.',
    solution: 'lsof -i | grep -c LISTEN',
  },
  {
    id: 'net-port', title: 'Who is on port 5432?',
    prompt: 'Which process uses port <code>5432</code>?',
    files: ['::ps'],
    hint: '<code>lsof -i :5432</code>',
    solution: 'lsof -i :5432',
  },
  {
    id: 'net-pid', title: 'Only the PID',
    prompt: 'Print only the PID of the process listening on port <code>3000</code>.',
    files: ['::ps'],
    hint: '<code>-t</code> prints PIDs only.',
    solution: 'lsof -t -i :3000',
  },
  {
    id: 'net-local', title: 'Local-only servers',
    prompt: 'Which servers listen on <code>localhost</code> only (not reachable from outside)? Show the <code>LISTEN</code> lines that contain <code>localhost</code>.',
    files: ['::ps'],
    hint: '<code>lsof -i TCP | grep LISTEN | grep localhost</code>',
    solution: 'lsof -i TCP | grep LISTEN | grep localhost',
  },
  {
    id: 'net-user', title: 'One user’s connections',
    prompt: 'Show only the <b>network</b> connections of user <code>ivan</code> (not his other open files).',
    files: ['::ps'],
    hint: 'Two selections, both must hold: <code>lsof -a -u USER -i</code>. Without <code>-a</code> they are ORed.',
    solution: 'lsof -a -u ivan -i',
  },
  {
    id: 'net-cmd', title: 'One program’s connections',
    prompt: 'Show only the network connections of the program named <code>node</code>.',
    files: ['::ps'],
    hint: '<code>lsof -a -c node -i</code>',
    solution: 'lsof -a -c node -i',
  },
  {
    id: 'net-hosts', title: 'Which sites?',
    prompt: 'List the remote <code>host:443</code> addresses we are connected to, each once.',
    files: ['::ps'],
    hint: 'Take the <code>ESTABLISHED</code> lines, cut out the host with <code>grep -oE "[a-z]+\\.[a-z.]+:443"</code>, then <code>sort -u</code>.',
    solution: 'lsof -i | grep ESTABLISHED | grep -oE "[a-z]+\\.[a-z.]+:443" | sort -u',
  },
  {
    id: 'net-pid-files', title: 'Everything one process has open',
    prompt: 'Show every file and connection that PID <code>1402</code> has open.',
    files: ['::ps'],
    hint: '<code>lsof -p PID</code>',
    solution: 'lsof -p 1402',
  },
  {
    id: 'net-stop-board', title: 'Stop what listens on 6006',
    prompt: 'Stop whatever listens on port <code>6006</code> without typing its PID. It ignores a plain <code>kill</code>.',
    files: ['::ps'],
    hint: '<code>lsof -t -i :6006 | xargs kill -9</code>',
    solution: 'lsof -t -i :6006 | xargs kill -9',
    check: 'procs',
  },
]);
