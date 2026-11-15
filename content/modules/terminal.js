// Terminal tour (basics). Levels: intro lesson + tasks (with optional `about` articles) + cheat sheet.

Trainer.module({ id: 'terminal', category: 'basics', name: 'Terminal tour', commands: [], blurb: 'One easy task per command: a first look at everything.' });

Trainer.level({
  id: 'terminal/tour', module: 'terminal', name: 'Command tour',
  intro: {
    title: 'The terminal in 2 minutes',
    body: `<p>You type a <b>command</b>, then <b>arguments</b> separated by spaces: <code>grep TODO notes/todo.txt</code> = run <code>grep</code> with <code>TODO</code> and <code>notes/todo.txt</code>.</p>
      <p>Arguments starting with <code>-</code> are <b>options</b> (flags): <code>head -n 3</code>. Arguments with spaces or special characters go in quotes: <code>"Failed password"</code>.</p>
      <p>Each command does one small job. <code>|</code> connects them: the output of the left one becomes the input of the right one.</p>`,
    examples: [
      ['cat notes/todo.txt', 'Look at a file.'],
      ['grep TODO notes/todo.txt', 'Only the lines containing TODO.'],
      ['grep TODO notes/todo.txt | wc -l', '…and count them.'],
    ],
  },
  cheatsheet: {
    points: [
      ['cat notes/todo.txt', '<code>cat</code> print a file.'],
      ['ls src', '<code>ls</code> list a directory.'],
      ['grep TODO notes/todo.txt', '<code>grep</code> lines that match.'],
      ['egrep "TODO|FIXME" notes/todo.txt', '<code>egrep</code> = <code>grep -E</code>, extended regex.'],
      ['fgrep "[db]" logs/server.log', '<code>fgrep</code> = <code>grep -F</code>, literal text.'],
      ['head -n 3 users.csv', '<code>head</code> / <code>tail</code> first / last lines.'],
      ['wc -l users.csv', '<code>wc -l</code> count lines.'],
      ['grep ERROR logs/server.log | wc -l', '<code>|</code> output of one command → input of the next.'],
      ['cut -d, -f2 users.csv', '<code>cut</code> a column by delimiter.'],
      ["awk '{print $3}' logs/server.log", '<code>awk</code> a column split on whitespace.'],
      ['cut -d, -f5 users.csv | sort | uniq', '<code>sort | uniq</code> distinct values.'],
      ['echo src/*.py', '<code>echo</code> print arguments (after glob expansion).'],
      ['grep -l TODO src/*.py | xargs wc -l', '<code>xargs</code> input → arguments.'],
      ['code -g src/app.py:11', '<code>code -g</code> open in VS Code at a line.'],
      ['ps aux', '<code>ps aux</code> all processes; <code>pgrep</code> PIDs by name.'],
      ['kill 1388', '<code>kill PID</code>; <code>pkill NAME</code> by name.'],
      ['git status', '<code>git</code> what changed since the last commit.'],
    ],
    tips: ['<code>clear</code> empties the terminal; <code>help</code> or <kbd>F1</kbd> explains any command; <code>reset</code> restores killed processes.'],
  },
});

Trainer.tasks('terminal/tour', [
  {
    id: 'tour-cat', title: 'cat: print a file',
    about: `<p><b>What:</b> <code>cat</code> (from con<b>cat</b>enate) prints a file's text to the terminal, from the first line to the last. It does not change the file. It's the simplest way to see what's inside.</p>
<p><b>How to write it:</b> <code>cat FILE</code>. Several files: <code>cat A B</code> prints A, then B right after.</p>
<p><b>Options:</b> <code>-n</code> puts a line number in front of each line.</p>
<p><b>When:</b> before searching a file, to see what its lines look like. For long files use <code>head</code> instead.</p>`,
    demo: ['cat src/test_utils.py', 'cat -n src/test_utils.py'],
    prompt: '<code>cat FILE</code> prints the whole file. Print <code>notes/todo.txt</code>.',
    files: ['notes/todo.txt'],
    hint: '<code>cat notes/todo.txt</code>',
    solution: 'cat notes/todo.txt',
  },
  {
    id: 'tour-ls', title: 'ls: list a directory',
    about: `<p><b>What:</b> <code>ls</code> (<b>l</b>i<b>s</b>t) shows what is inside a folder (directory): files and other folders.</p>
<p><b>How to write it:</b> <code>ls</code> alone lists the folder you are in. <code>ls DIR</code> lists another one, e.g. <code>ls logs</code>.</p>
<p><b>Paths:</b> <code>logs/server.log</code> means "file server.log inside folder logs". <code>.</code> means the current folder.</p>
<p><b>Options:</b> <code>-a</code> also shows hidden files (names starting with a dot, like <code>.env</code>).</p>`,
    demo: ['ls', 'ls logs'],
    prompt: '<code>ls DIR</code> lists what is inside. List <code>src</code>.',
    files: ['src'],
    hint: '<code>ls src</code>',
    solution: 'ls src',
  },
  {
    id: 'tour-grep', title: 'grep: matching lines',
    about: `<p><b>What:</b> <code>grep</code> searches text. It reads a file line by line and prints only the lines that contain your pattern. Lines without it are skipped. The file is not changed.</p>
<p><b>How to write it:</b> <code>grep PATTERN FILE</code>: first what to look for, then where. Pattern with spaces → quotes: <code>grep "Failed password" logs/auth.log</code>.</p>
<p><b>Watch out:</b> it is case-sensitive (<code>todo</code> ≠ <code>TODO</code>; add <code>-i</code> to ignore case), and it matches inside words (<code>admin</code> also finds <code>sysadmin</code>).</p>`,
    demo: ['grep admin users.csv'],
    prompt: '<code>grep PATTERN FILE</code> prints only the lines containing PATTERN. Find <code>TODO</code> in <code>notes/todo.txt</code>.',
    files: ['notes/todo.txt'],
    hint: '<code>grep TODO notes/todo.txt</code>',
    solution: 'grep TODO notes/todo.txt',
  },
  {
    id: 'tour-egrep', title: 'egrep: this OR that',
    about: `<p><b>What:</b> <code>egrep</code> = <code>grep -E</code>: grep with <b>e</b>xtended patterns. The pattern can contain special symbols:</p>
<ul><li><code>A|B</code> A <b>or</b> B</li><li><code>+</code> the previous character one or more times</li><li><code>?</code> the previous character is optional</li></ul>
<p><b>How to write it:</b> <code>egrep "A|B" FILE</code>. <b>Always quote</b> the pattern: without quotes the shell reads <code>|</code> as a pipe.</p>`,
    demo: ['egrep "admin|intern" users.csv'],
    prompt: '<code>egrep</code> = <code>grep -E</code>: extended regex, so <code>|</code> means "or". Find lines with <code>TODO</code> or <code>FIXME</code>.',
    files: ['notes/todo.txt'],
    hint: 'Quote the pattern: <code>"TODO|FIXME"</code>.',
    solution: 'egrep "TODO|FIXME" notes/todo.txt',
  },
  {
    id: 'tour-fgrep', title: 'fgrep: literal text',
    about: `<p><b>What:</b> <code>fgrep</code> = <code>grep -F</code>: grep with <b>f</b>ixed text. Every character means itself.</p>
<p><b>Why it exists:</b> in normal grep some characters are special: <code>.</code> = any character, <code>[db]</code> = "the letter d or the letter b", <code>*</code> = repeat. So <code>grep "[db]"</code> matches almost every line that has a d or b in it.</p>
<p><b>When:</b> searching for text with <code>[ ] . * ?</code> in it, like <code>[db]</code>, <code>1.5</code> or <code>a*b</code>.</p>`,
    demo: ['grep -c "[db]" logs/server.log', 'fgrep -c "[db]" logs/server.log'],
    prompt: '<code>fgrep</code> = <code>grep -F</code>: no regex, every character is literal. Find the <code>[db]</code> lines in the server log (plain grep reads <code>[db]</code> as "d or b").',
    files: ['logs/server.log'],
    hint: '<code>fgrep "[db]" logs/server.log</code>',
    solution: 'fgrep "[db]" logs/server.log',
  },
  {
    id: 'tour-head', title: 'head: first lines',
    about: `<p><b>What:</b> <code>head</code> prints only the <b>beginning</b> of a file: the first 10 lines unless you say otherwise.</p>
<p><b>How to write it:</b> <code>head FILE</code> · <code>head -n 3 FILE</code> = first 3 lines.</p>
<p><b>When:</b> peeking into big files (see the header row of a CSV), and after sorting to keep only the top results: <code>… | sort -rn | head -n 3</code>.</p>`,
    demo: ['head -n 2 logs/server.log'],
    prompt: '<code>head -n N</code> prints the first N lines. Show the first 3 lines of <code>users.csv</code>.',
    files: ['users.csv'],
    hint: '<code>head -n 3 users.csv</code>',
    solution: 'head -n 3 users.csv',
  },
  {
    id: 'tour-tail', title: 'tail: last lines',
    about: `<p><b>What:</b> <code>tail</code> prints only the <b>end</b> of a file: the last 10 lines by default.</p>
<p><b>How to write it:</b> <code>tail FILE</code> · <code>tail -n 2 FILE</code> = last 2 lines.</p>
<p><b>When:</b> logs are written at the bottom, so the newest events are at the end. On a real server <code>tail -f FILE</code> keeps showing new lines as they arrive (not in this trainer).</p>`,
    demo: ['tail -n 3 users.csv'],
    prompt: '<code>tail -n N</code> prints the last N lines. Show the last 2 lines of <code>logs/auth.log</code>.',
    files: ['logs/auth.log'],
    hint: '<code>tail -n 2 logs/auth.log</code>',
    solution: 'tail -n 2 logs/auth.log',
  },
  {
    id: 'tour-wc', title: 'wc: count lines',
    about: `<p><b>What:</b> <code>wc</code> (<b>w</b>ord <b>c</b>ount) counts. Without options it prints three numbers: lines, words, characters, then the file name.</p>
<p><b>Options:</b> <code>-l</code> only lines (the one you'll use most) · <code>-w</code> only words · <code>-c</code> only characters.</p>
<p><b>When:</b> "how many?" questions. On its own, or at the end of a pipe: <code>grep ERROR log | wc -l</code> = how many error lines.</p>`,
    demo: ['wc notes/todo.txt', 'wc -l notes/todo.txt'],
    prompt: '<code>wc -l</code> counts lines. How many lines does <code>users.csv</code> have?',
    files: ['users.csv'],
    hint: '<code>wc -l users.csv</code>',
    solution: 'wc -l users.csv',
  },
  {
    id: 'tour-pipe', title: '| : chain commands',
    aboutTitle: 'What is a pipe (|)?',
    about: `<p><b>What:</b> <code>|</code> (the pipe, Shift + \\ on most keyboards) connects two commands. What the left command would print to the screen is sent into the right command instead.</p>
<p><b>How it reads:</b> <code>grep developer users.csv | wc -l</code> = "find the developer lines, <b>then</b> count them". The right command gets no file name: it works on the text coming through the pipe.</p>
<p><b>Why:</b> each command does one small thing; pipes chain them into a bigger job. You can chain many: <code>A | B | C</code>.</p>`,
    demo: ['grep developer users.csv', 'grep developer users.csv | wc -l'],
    prompt: '<code>A | B</code> feeds the output of A into B. Count the <code>ERROR</code> lines in the server log with <code>grep</code> + <code>wc -l</code>.',
    files: ['logs/server.log'],
    hint: '<code>grep ERROR logs/server.log | wc -l</code>',
    solution: 'grep ERROR logs/server.log | wc -l',
  },
  {
    id: 'tour-cut', title: 'cut: pick a column',
    about: `<p><b>What:</b> <code>cut</code> keeps only some <b>columns</b> of each line and drops the rest.</p>
<p><b>How to write it:</b> <code>cut -d, -f2 FILE</code>. <code>-d,</code> (<b>d</b>elimiter) = columns are separated by commas. <code>-f2</code> (<b>f</b>ield) = keep column 2. Columns count from 1.</p>
<p><b>Example:</b> a line of <code>users.csv</code> is <code>1,Ana Kovac,ana.kovac@example.com,admin,HR</code> → column 1 = <code>1</code>, 2 = <code>Ana Kovac</code>, 3 = the email, 4 = the role, 5 = the country.</p>
<p><b>Options:</b> <code>-f2,5</code> columns 2 and 5 · <code>-f2-4</code> columns 2 to 4.</p>`,
    demo: ['head -n 3 users.csv', 'head -n 3 users.csv | cut -d, -f3'],
    prompt: '<code>cut -d, -f N</code> keeps field N of comma-separated lines. Print the names (column 2) from <code>users.csv</code>.',
    files: ['users.csv'],
    hint: '<code>cut -d, -f2 users.csv</code>',
    solution: 'cut -d, -f2 users.csv',
  },
  {
    id: 'tour-awk', title: 'awk: pick a word',
    about: `<p><b>What:</b> <code>awk</code> splits each line into <b>words</b> (fields) and lets you print the ones you want. Field 1 is <code>$1</code>, field 2 is <code>$2</code>, the last one is <code>$NF</code>.</p>
<p><b>How to write it:</b> <code>awk '{print $3}' FILE</code>. The part in single quotes is a tiny program: "for every line, print field 3". Keep the single quotes.</p>
<p><b>awk vs cut:</b> awk splits on spaces, however many there are, so it suits logs like <code>2026-10-01 08:00:01 INFO  [web] GET …</code> ($1 = date, $2 = time, $3 = level, $4 = component). cut is for one exact separator like a comma.</p>`,
    demo: ['head -n 2 logs/server.log', "head -n 2 logs/server.log | awk '{print $2}'"],
    prompt: '<code>awk \'{print $N}\'</code> prints the Nth whitespace-separated word. Print the log level (3rd word) of every server log line.',
    files: ['logs/server.log'],
    hint: '<code>awk \'{print $3}\' logs/server.log</code>',
    solution: 'awk \'{print $3}\' logs/server.log',
  },
  {
    id: 'tour-sort', title: 'sort: order lines',
    about: `<p><b>What:</b> <code>sort</code> puts lines in order, alphabetically (A→Z) by default. It doesn't change the file, it prints the sorted lines.</p>
<p><b>Options:</b> <code>-r</code> reverse (Z→A) · <code>-n</code> compare as numbers, so <code>9</code> comes before <code>10</code> · <code>-u</code> drop repeated lines.</p>
<p><b>When:</b> mostly in pipes: get a column with <code>cut</code>, then sort it. Also the first step before <code>uniq</code>.</p>`,
    demo: ['head -n 5 users.csv | cut -d, -f2', 'head -n 5 users.csv | cut -d, -f2 | sort -r'],
    prompt: '<code>sort</code> orders lines alphabetically. Print the countries (column 5) of <code>users.csv</code>, sorted.',
    files: ['users.csv'],
    hint: '<code>cut -d, -f5 users.csv | sort</code>',
    solution: 'cut -d, -f5 users.csv | sort',
  },
  {
    id: 'tour-uniq', title: 'uniq: drop repeats',
    about: `<p><b>What:</b> <code>uniq</code> removes repeated lines, so each value appears once.</p>
<p><b>Watch out:</b> it only removes repeats that are <b>right next to each other</b>. <code>HR, HR, SI, HR</code> becomes <code>HR, SI, HR</code>. That's why you <code>sort</code> first: sorting puts all equal lines together.</p>
<p><b>Options:</b> <code>-c</code> also prints how many times each value appeared: <code>sort | uniq -c</code> is the classic "count each value".</p>`,
    demo: ['cut -d, -f4 users.csv | uniq', 'cut -d, -f4 users.csv | sort | uniq -c'],
    prompt: '<code>uniq</code> merges identical <i>neighbouring</i> lines, so sort first. Print each country once.',
    files: ['users.csv'],
    hint: 'Add <code>| uniq</code> to the previous command.',
    solution: 'cut -d, -f5 users.csv | sort | uniq',
  },
  {
    id: 'tour-echo', title: 'echo: print text',
    about: `<p><b>What:</b> <code>echo</code> prints back whatever you give it: <code>echo hello</code> prints <code>hello</code>.</p>
<p><b>Why it's useful:</b> before running any command, the shell rewrites your arguments. <code>*</code> means "any characters", so <code>src/*.py</code> is replaced by every matching file name. <code>echo</code> lets you see the result of that rewriting.</p>
<p><b>Watch out:</b> in quotes, <code>"src/*.py"</code> is not rewritten.</p>`,
    demo: ['echo hello world', 'echo logs/*'],
    prompt: '<code>echo</code> prints its arguments. The shell expands globs first: print every <code>.py</code> file in <code>src</code> with <code>echo</code>.',
    files: ['src'],
    hint: '<code>echo src/*.py</code>',
    solution: 'echo src/*.py',
  },
  {
    id: 'tour-xargs', title: 'xargs: lines → arguments',
    about: `<p><b>What:</b> <code>xargs</code> takes the text coming through a pipe and places it at the end of another command, as <b>arguments</b>.</p>
<p><b>Why:</b> grep, sort and wc can read piped text. But some commands need things written <i>after</i> them: <code>kill 1388</code>, <code>wc -l file1 file2</code>, <code>code -g file:line</code>. A pipe can't do that; xargs can.</p>
<p><b>How it reads:</b> <code>grep -l TODO src/*.py | xargs wc -l</code>: grep prints file names → xargs runs <code>wc -l src/app.py src/utils.py</code>.</p>`,
    demo: ['grep -l TODO src/*.py', 'grep -l TODO src/*.py | xargs grep -c def'],
    prompt: '<code>xargs CMD</code> turns its input into arguments of CMD. Count the lines of each <code>src</code> file containing <code>TODO</code>.',
    files: ['src'],
    hint: '<code>grep -l TODO src/*.py</code> prints file names; add <code>| xargs wc -l</code>.',
    solution: 'grep -l TODO src/*.py | xargs wc -l',
  },
  {
    id: 'tour-code', title: 'code: open in VS Code',
    about: `<p><b>What:</b> <code>code</code> is the terminal command of VS Code: it opens files in the editor.</p>
<p><b>How to write it:</b> <code>code FILE</code> opens a file · <code>code -g FILE:LINE</code> (<b>g</b>oto) opens it with the cursor on that line · <code>code .</code> opens the current folder.</p>
<p><b>In this trainer:</b> no editor can open, so it prints the lines around the target; <code>:</code> marks the target line.</p>
<p><b>On your Mac:</b> VS Code → Cmd+Shift+P → "Shell Command: Install 'code' command in PATH".</p>`,
    demo: ['code -g src/utils.py:20'],
    prompt: '<code>code -g FILE:LINE</code> opens VS Code at that line (here: a preview). Open <code>src/app.py</code> at line 11.',
    files: ['src/app.py'],
    hint: '<code>code -g src/app.py:11</code>',
    solution: 'code -g src/app.py:11',
  },
  {
    id: 'tour-ps', title: 'ps: running processes',
    about: `<p><b>What:</b> every running program (a browser, a web server, a script) is a <b>process</b>. Each gets a unique number, the <b>PID</b> (process ID). <code>ps</code> (<b>p</b>rocess <b>s</b>tatus) lists them.</p>
<p><b>How to write it:</b> <code>ps aux</code> = all processes, from all users, with details.</p>
<p><b>Columns:</b> USER = who started it · PID = its number · %CPU / %MEM = how much processor / memory it uses · COMMAND = what was started.</p>`,
    demo: ['ps aux | head -n 4'],
    prompt: '<code>ps aux</code> lists every running process. Column 2 is the PID.',
    files: ['::ps'],
    hint: '<code>ps aux</code>',
    solution: 'ps aux',
  },
  {
    id: 'tour-pgrep', title: 'pgrep: PIDs by name',
    about: `<p><b>What:</b> <code>pgrep</code> (<b>p</b>rocess grep) finds processes by name and prints only their PIDs, one per line. Shorter than reading through <code>ps aux</code>.</p>
<p><b>Options:</b> <code>-l</code> also prints the name · <code>-f</code> searches the full command line, e.g. <code>pgrep -f server.js</code>.</p>
<p><b>When:</b> to get the PID you need for <code>kill</code>.</p>`,
    demo: ['pgrep nginx', 'pgrep -l nginx'],
    prompt: '<code>pgrep NAME</code> prints the PIDs of processes called NAME. Find the <code>sleep</code> processes.',
    files: ['::ps'],
    hint: '<code>pgrep sleep</code>',
    solution: 'pgrep sleep',
  },
  {
    id: 'tour-kill', title: 'kill: stop by PID',
    about: `<p><b>What:</b> <code>kill PID</code> tells a process to stop. Despite the name, by default it's polite: it sends TERM ("please finish"), so the program can save and clean up.</p>
<p><b>Forced:</b> <code>kill -9 PID</code> sends KILL: the process is stopped immediately, no cleanup. Use it only when plain kill doesn't work.</p>
<p><b>Steps:</b> find the PID (<code>ps aux</code> or <code>pgrep</code>) → <code>kill</code> it → check with <code>ps aux</code> again. Type <code>reset</code> to bring processes back.</p>`,
    demo: ['pgrep -l sleep', 'kill 1602', 'pgrep -l sleep'],
    prompt: '<code>kill PID</code> stops one process. Stop process <code>1388</code>.',
    files: ['::ps'],
    hint: '<code>kill 1388</code>',
    solution: 'kill 1388',
    check: 'procs',
  },
  {
    id: 'tour-pkill', title: 'pkill: stop by name',
    about: `<p><b>What:</b> <code>pkill NAME</code> = pgrep + kill in one: it stops every process with that name, without you looking up PIDs.</p>
<p><b>Options:</b> <code>-f</code> match the full command line · <code>-9</code> force.</p>
<p><b>Watch out:</b> it stops <b>all</b> matches. <code>pkill python3</code> stops every Python program running. Check first with <code>pgrep -l NAME</code>.</p>`,
    demo: ['pgrep -l node', 'pkill node', 'pgrep -l node'],
    prompt: '<code>pkill NAME</code> = pgrep + kill. Stop every <code>sleep</code> process at once.',
    files: ['::ps'],
    hint: '<code>pkill sleep</code>',
    solution: 'pkill sleep',
    check: 'procs',
  },
  {
    id: 'tour-git', title: 'git: what changed?',
    about: `<p><b>What:</b> <code>git</code> records snapshots (<b>commits</b>) of a project, so you can see what changed, when, by whom, and go back. This project is a git repository.</p>
<p><b>How to write it:</b> <code>git SUBCOMMAND …</code>: <code>git status</code>, <code>git log</code>, <code>git diff</code> …</p>
<p><b>More:</b> the <b>git</b> tab teaches it step by step.</p>`,
    demo: ['git log --oneline -3'],
    prompt: '<code>git status</code> shows which files changed since the last commit. Run it.',
    files: [],
    hint: '<code>git status</code>',
    solution: 'git status',
  },
]);
