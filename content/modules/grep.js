// grep (commands). Levels: intro lesson + tasks (with optional `about` articles) + cheat sheet.

Trainer.module({ id: 'grep', category: 'commands', group: 'Text', name: 'grep', commands: ['grep', 'egrep', 'fgrep'], blurb: 'Find the lines that match a pattern.' });

Trainer.level({
  id: 'grep/basics', module: 'grep', name: 'Basics',
  intro: {
    title: 'What grep does',
    body: `<p><code>grep PATTERN FILE…</code> reads files line by line and prints every line that <b>contains</b> PATTERN. Nothing else is changed.</p>
      <p>The match can be anywhere in the line, even inside a word: <code>log</code> matches <code>login</code>. Case matters: <code>error</code> does not match <code>ERROR</code>.</p>
      <p>With several files, each line is prefixed with its file name.</p>`,
    examples: [
      ['grep ERROR logs/server.log', 'Lines containing ERROR.'],
      ['grep "Failed password" logs/auth.log', 'Quote patterns with spaces.'],
      ['grep root logs/auth.log users.csv', 'Several files: name: line.'],
    ],
  },
  cheatsheet: {
    points: [
      ['grep ERROR logs/server.log', 'Print every line that contains the pattern.'],
      ['grep error logs/server.log', 'grep is case-sensitive: <code>error</code> ≠ <code>ERROR</code>.'],
      ['grep port config/app.conf', 'A pattern matches anywhere in the line, even inside words (<code>db_port</code>).'],
      ['grep "Failed password" logs/auth.log', 'Quote patterns with spaces, or the shell splits them into separate arguments.'],
      ['grep TODO src/app.py src/utils.py', 'Several files: each line is prefixed with <code>file:</code>.'],
    ],
    tips: ['Shape of every command: <code>grep [OPTIONS] PATTERN [FILE...]</code>.'],
  },
});

Trainer.tasks('grep/basics', [
  {
    id: 'your-first-search', title: 'Your first search',
    prompt: 'Find every line containing <code>ERROR</code> in the server log.',
    files: ['logs/server.log'],
    hint: 'The shape is <code>grep PATTERN FILE</code>. grep is case-sensitive, so type ERROR in capitals.',
    solution: 'grep ERROR logs/server.log',
  },
  {
    id: 'patterns-with-spaces', title: 'Patterns with spaces',
    prompt: 'Find all failed login attempts: lines containing the phrase <code>Failed password</code>.',
    files: ['logs/auth.log'],
    hint: 'Without quotes the shell splits <code>Failed password</code> into two arguments and grep thinks <code>password</code> is a file name. Wrap the pattern in quotes.',
    solution: 'grep "Failed password" logs/auth.log',
  },
  {
    id: 'matches-inside-words', title: 'Matches inside words',
    prompt: 'Show every line of the config that mentions <code>port</code>. Notice grep also finds it inside <code>db_port</code> and <code>admin_port</code>: a pattern matches anywhere in a line.',
    files: ['config/app.conf'],
    hint: 'Plain <code>grep PATTERN FILE</code>, nothing new.',
    solution: 'grep port config/app.conf',
  },
  {
    id: 'several-files-at-once', title: 'Several files at once',
    prompt: 'Search both Python files for <code>TODO</code>. With more than one file, grep prefixes each line with the file name.',
    files: ['src/app.py', 'src/utils.py'],
    hint: 'List as many files as you like after the pattern: <code>grep PATTERN FILE1 FILE2</code>.',
    solution: 'grep TODO src/app.py src/utils.py',
  },
  {
    id: 'case-matters', title: 'grep is case-sensitive',
    prompt: 'Search the server log for lowercase <code>error</code>. Compare with your first search: <code>ERROR</code> and <code>error</code> are different patterns.',
    files: ['logs/server.log'],
    hint: 'Same as before, just lowercase.',
    solution: 'grep error logs/server.log',
  },
  {
    id: 'search-csv', title: 'Look up a user',
    prompt: 'Find the row for the user <code>Ivan</code> in the users file.',
    files: ['users.csv'],
    hint: 'grep works on any text file, CSV included.',
    solution: 'grep Ivan users.csv',
  },
  {
    id: 'search-code', title: 'Search source code',
    prompt: 'Find every line in <code>src/utils.py</code> that uses <code>strip</code>.',
    files: ['src/utils.py'],
    hint: 'Plain <code>grep PATTERN FILE</code>.',
    solution: 'grep strip src/utils.py',
  },
]);

Trainer.level({
  id: 'grep/matching', module: 'grep', name: 'Matching options',
  intro: {
    title: 'Changing what counts as a match',
    body: `<p>Options go before the pattern and change <i>how</i> grep matches:</p>
      <ul><li><code>-i</code> ignore case</li><li><code>-v</code> invert: lines that do <b>not</b> match</li>
      <li><code>-w</code> whole words, <code>-x</code> whole line</li><li><code>-e P</code> several patterns, <code>-F</code> literal text (no regex)</li></ul>
      <p>Flags combine: <code>-iv</code> = <code>-i -v</code>.</p>`,
    examples: [
      ['grep -i error logs/server.log', 'ERROR, error, Error …'],
      ['grep -v INFO logs/server.log', 'Everything except INFO.'],
      ['grep -w admin users.csv', 'admin, but not sysadmin.'],
    ],
  },
  cheatsheet: {
    points: [
      ['grep -i todo notes/todo.txt', '<code>-i</code> ignore case.'],
      ['grep -v "#" config/app.conf', '<code>-v</code> invert: lines that do NOT match.'],
      ['grep -w ERROR logs/server.log', '<code>-w</code> whole words only (skips <code>ERRORS</code>).'],
      ['grep -x "port = 8080" config/app.conf', '<code>-x</code> the whole line must match.'],
      ['grep -iw admin users.csv', 'Short flags combine: <code>-iw</code> = <code>-i -w</code>.'],
      ['grep -e root -e admin logs/auth.log', '<code>-e</code> adds a pattern; a line matching any of them is printed.'],
      ['grep -e "- book" notes/todo.txt', 'Pattern starting with <code>-</code>: use <code>-e</code> or <code>--</code>.'],
      ['grep -F . config/app.conf', '<code>-F</code> plain text: <code>.</code> means a real dot, not "any character".'],
    ],
    tips: ['Unquoted <code>#</code> starts a shell comment: write <code>"#"</code>.'],
  },
});

Trainer.tasks('grep/matching', [
  {
    id: 'ignore-case-i', title: 'Ignore case (-i)',
    prompt: 'The notes contain <code>TODO</code>, <code>todo</code> and <code>Todo</code>. Find all of them with one search.',
    files: ['notes/todo.txt'],
    hint: '<code>-i</code> makes the search case-insensitive. Flags go before the pattern.',
    solution: 'grep -i todo notes/todo.txt',
  },
  {
    id: 'invert-the-match-v', title: 'Invert the match (-v)',
    prompt: 'Show the config lines that do <b>not</b> contain <code>#</code>, so the comments drop out.',
    files: ['config/app.conf'],
    hint: '<code>-v</code> prints the lines that do NOT match. Careful: an unquoted <code>#</code> starts a shell comment, so quote it: <code>"#"</code>.',
    solution: 'grep -v "#" config/app.conf',
  },
  {
    id: 'whole-words-only-w', title: 'Whole words only (-w)',
    prompt: 'Find lines with the word <code>ERROR</code>, but skip the monitor line that says <code>ERRORS</code>.',
    files: ['logs/server.log'],
    hint: '<code>-w</code> only matches when the pattern is a whole word, not part of a longer word.',
    solution: 'grep -w ERROR logs/server.log',
  },
  {
    id: 'whole-line-only-x', title: 'Whole line only (-x)',
    prompt: 'Find the line that is <i>exactly</i> <code>port = 8080</code>. <code>admin_port = 8080</code> must not match.',
    files: ['config/app.conf'],
    hint: '<code>-x</code> requires the pattern to match the entire line. Quote the pattern because it has spaces.',
    solution: 'grep -x "port = 8080" config/app.conf',
  },
  {
    id: 'combine-flags', title: 'Combine flags',
    prompt: 'In the users file, find lines with the word <code>admin</code> in any capitalisation (so <code>Admin</code> counts), but not <code>sysadmin</code>.',
    files: ['users.csv'],
    hint: 'You need both <code>-i</code> and <code>-w</code>. Short flags can be merged: <code>-iw</code>.',
    solution: 'grep -iw admin users.csv',
  },
  {
    id: 'invert-ignore-case', title: 'Invert, ignoring case',
    prompt: 'Show server log lines that do <b>not</b> contain <code>info</code> in any capitalisation.',
    files: ['logs/server.log'],
    hint: 'Combine <code>-i</code> and <code>-v</code>: <code>-iv</code>.',
    solution: 'grep -iv info logs/server.log',
  },
  {
    id: 'multiple-patterns-e', title: 'Several patterns (-e)',
    prompt: 'Find auth log lines mentioning <code>root</code> <b>or</b> <code>admin</code>, without using regex.',
    files: ['logs/auth.log'],
    hint: 'Each <code>-e PATTERN</code> adds one pattern. A line matching any of them is printed.',
    solution: 'grep -e root -e admin logs/auth.log',
  },
  {
    id: 'pattern-starts-with-dash', title: 'Pattern starting with -',
    prompt: 'Find the note containing <code>- book</code>. grep will think a pattern starting with <code>-</code> is an option!',
    files: ['notes/todo.txt'],
    hint: 'Use <code>-e "- book"</code>, or put <code>--</code> (end of options) before the pattern.',
    solution: 'grep -e "- book" notes/todo.txt',
  },
  {
    id: 'fixed-strings-f', title: 'Literal text (-F)',
    prompt: 'Find config lines that contain a real dot <code>.</code> In a regex, <code>.</code> matches any character, so a plain search matches almost every line.',
    files: ['config/app.conf'],
    hint: '<code>-F</code> makes the pattern plain text.',
    solution: 'grep -F . config/app.conf',
  },
]);

Trainer.level({
  id: 'grep/output', module: 'grep', name: 'Output control',
  intro: {
    title: 'Changing what grep prints',
    body: `<p>These options keep the matching the same but change the output:</p>
      <ul><li><code>-n</code> add line numbers</li><li><code>-c</code> only the count per file</li>
      <li><code>-l</code> only names of matching files, <code>-L</code> of non-matching ones</li><li><code>-m N</code> stop after N matches</li></ul>`,
    examples: [
      ['grep -n ERROR logs/server.log', 'Line numbers.'],
      ['grep -c ERROR logs/server.log', 'How many.'],
      ['grep -l TODO src/app.py src/utils.py notes/todo.txt', 'Which files.'],
    ],
  },
  cheatsheet: {
    points: [
      ['grep -n WARN logs/server.log', '<code>-n</code> line numbers.'],
      ['grep -c "Failed password" logs/auth.log', '<code>-c</code> count matching lines.'],
      ['grep -c "" users.csv', 'Empty pattern matches every line → counts all lines.'],
      ['grep -vc "^#" config/app.conf', '<code>-vc</code> count NON-matching lines.'],
      ['grep -c TODO notes/todo.txt src/app.py src/utils.py', 'With several files <code>-c</code> prints <code>file:count</code>.'],
      ['grep -l 45.33.12.9 logs/server.log logs/auth.log', '<code>-l</code> names of files that match.'],
      ['grep -L FIXME src/app.py src/utils.py', '<code>-L</code> names of files that do NOT match.'],
      ['grep -m 3 INFO logs/server.log', '<code>-m N</code> stop after N matches.'],
      ['grep -on Forbidden logs/server.log', '<code>-o</code> print only the matched text; <code>-n</code> adds the line number.'],
    ],
    tips: ['<code>-c</code> counts lines, not occurrences. For occurrences: <code>grep -o … | wc -l</code>.'],
  },
});

Trainer.tasks('grep/output', [
  {
    id: 'line-numbers-n', title: 'Line numbers (-n)',
    prompt: 'Show the <code>WARN</code> lines of the server log with their line numbers.',
    files: ['logs/server.log'],
    hint: '<code>-n</code> puts the line number in front of each matching line.',
    solution: 'grep -n WARN logs/server.log',
  },
  {
    id: 'count-matches-c', title: 'Count matches (-c)',
    prompt: 'How many failed password attempts are in the auth log? Print just the number.',
    files: ['logs/auth.log'],
    hint: '<code>-c</code> prints the number of matching lines instead of the lines.',
    solution: 'grep -c "Failed password" logs/auth.log',
  },
  {
    id: 'which-files-match-l', title: 'Which files match? (-l)',
    prompt: 'Which of the two log files mention the IP <code>45.33.12.9</code>? Print only file names.',
    files: ['logs/server.log', 'logs/auth.log'],
    hint: '<code>-l</code> lists the files that contain at least one match. (In a pattern, <code>.</code> means "any character", but it still matches a real dot here.)',
    solution: 'grep -l 45.33.12.9 logs/server.log logs/auth.log',
  },
  {
    id: 'which-files-do-not-match-l', title: 'Which files do NOT match? (-L)',
    prompt: 'Which Python file does <b>not</b> contain <code>FIXME</code>?',
    files: ['src/app.py', 'src/utils.py'],
    hint: '<code>-L</code> (capital) is the opposite of <code>-l</code>.',
    solution: 'grep -L FIXME src/app.py src/utils.py',
  },
  {
    id: 'stop-early-m', title: 'Stop early (-m)',
    prompt: 'Show only the first 3 <code>INFO</code> lines of the server log.',
    files: ['logs/server.log'],
    hint: '<code>-m N</code> stops after N matching lines.',
    solution: 'grep -m 3 INFO logs/server.log',
  },
  {
    id: 'count-all-lines', title: 'Count every line',
    prompt: 'Use grep to count <b>all</b> lines of <code>users.csv</code> (header included).',
    files: ['users.csv'],
    hint: 'An empty pattern <code>""</code> matches every line. Combine with <code>-c</code>.',
    solution: 'grep -c "" users.csv',
  },
  {
    id: 'count-not-comments', title: 'Count non-matching (-vc)',
    prompt: 'How many config lines do <b>not</b> start with <code>#</code>? (Empty lines count too.)',
    files: ['config/app.conf'],
    hint: '<code>-v</code> and <code>-c</code> combine: count the lines that do not match <code>"^#"</code>.',
    solution: 'grep -vc "^#" config/app.conf',
  },
  {
    id: 'count-per-file', title: 'Count per file',
    prompt: 'Count the <code>TODO</code> lines in each of: the notes, <code>src/app.py</code> and <code>src/utils.py</code>.',
    files: ['notes/todo.txt', 'src/app.py', 'src/utils.py'],
    hint: 'With several files, <code>-c</code> prints <code>file:count</code> for each one.',
    solution: 'grep -c TODO notes/todo.txt src/app.py src/utils.py',
  },
  {
    id: 'first-match-numbered', title: 'First match with its line number',
    prompt: 'Print only the <b>first</b> <code>FIXME</code> in the notes, with its line number.',
    files: ['notes/todo.txt'],
    hint: '<code>-m 1</code> stops after one match; <code>-n</code> adds the number.',
    solution: 'grep -n -m 1 FIXME notes/todo.txt',
  },
  {
    id: 'only-matching-numbered', title: 'Matches with line numbers (-on)',
    prompt: 'Print every occurrence of <code>Forbidden</code> with its line number, and nothing else from the line.',
    files: ['logs/server.log'],
    hint: '<code>-o</code> prints only the match; add <code>-n</code>.',
    solution: 'grep -on Forbidden logs/server.log',
  },
]);

Trainer.level({
  id: 'grep/context', module: 'grep', name: 'Context',
  intro: {
    title: 'Seeing the lines around a match',
    body: `<p>A match alone often lacks context. Add neighbouring lines:</p>
      <ul><li><code>-A N</code> N lines <b>A</b>fter</li><li><code>-B N</code> N lines <b>B</b>efore</li><li><code>-C N</code> both sides</li></ul>
      <p>Matches print with <code>:</code>, context lines with <code>-</code>. Separate groups are divided by <code>--</code>.</p>`,
    examples: [
      ['grep -A 2 ERROR logs/server.log', 'What happened next.'],
      ['grep -B 1 Reconnecting logs/server.log', 'What happened before.'],
      ['grep -n -C 1 Deadlock logs/server.log', 'Both, with line numbers.'],
    ],
  },
  cheatsheet: {
    points: [
      ['grep -A 2 "connection timeout" logs/server.log', '<code>-A N</code> N lines After.'],
      ['grep -B 2 "Disk full" logs/server.log', '<code>-B N</code> N lines Before.'],
      ['grep -C 1 Deadlock logs/server.log', '<code>-C N</code> N lines on both sides.'],
      ['grep -B 2 -A 1 "for admin" logs/auth.log', '<code>-A</code> and <code>-B</code> can differ.'],
      ['grep -n -A 1 WARN logs/server.log', '<code>--</code> separates groups; <code>12:</code> is a match, <code>13-</code> a context line.'],
      ['grep -m 1 -A 1 scheduler logs/server.log', '<code>-m</code> limits matches; context is still printed after the last one.'],
    ],
    tips: [],
  },
});

Trainer.tasks('grep/context', [
  {
    id: 'lines-after-a', title: 'Lines after (-A)',
    prompt: 'A login failed with <code>Database connection timeout</code>. Show that line and the <b>2 lines after</b> it to see how the system recovered.',
    files: ['logs/server.log'],
    hint: '<code>-A N</code> means "After": also print N lines after each match.',
    solution: 'grep -A 2 "connection timeout" logs/server.log',
  },
  {
    id: 'lines-before-b', title: 'Lines before (-B)',
    prompt: 'What happened right before <code>Disk full</code>? Show the match and the <b>2 lines before</b> it.',
    files: ['logs/server.log'],
    hint: '<code>-B N</code> means "Before".',
    solution: 'grep -B 2 "Disk full" logs/server.log',
  },
  {
    id: 'both-sides-c', title: 'Both sides (-C)',
    prompt: 'Show the <code>Deadlock</code> line with <b>1 line</b> of context above and below.',
    files: ['logs/server.log'],
    hint: '<code>-C N</code> means "Context": N lines on both sides.',
    solution: 'grep -C 1 Deadlock logs/server.log',
  },
  {
    id: 'group-separators', title: 'Group separators',
    prompt: 'Show every <code>WARN</code> line plus the 1 line after it, with line numbers. grep puts <code>--</code> between groups that are not next to each other. In context output, a <code>:</code> after the number marks a matching line and a <code>-</code> marks a context line.',
    files: ['logs/server.log'],
    hint: 'Combine <code>-n</code> with <code>-A 1</code>.',
    solution: 'grep -n -A 1 WARN logs/server.log',
  },
  {
    id: 'function-body', title: 'Read a function',
    prompt: 'Show the <code>def load_config</code> line and the 3 lines after it.',
    files: ['src/utils.py'],
    hint: '<code>-A 3</code>.',
    solution: 'grep -A 3 "def load_config" src/utils.py',
  },
  {
    id: 'context-asymmetric', title: 'Different before and after',
    prompt: 'Show the failed login for <code>admin</code> with 2 lines before and 1 line after.',
    files: ['logs/auth.log'],
    hint: 'Use <code>-B</code> and <code>-A</code> together.',
    solution: 'grep -B 2 -A 1 "for admin" logs/auth.log',
  },
  {
    id: 'context-first-only', title: 'Context for the first match only',
    prompt: 'Show only the <b>first</b> <code>scheduler</code> line plus the 1 line after it.',
    files: ['logs/server.log'],
    hint: 'Combine <code>-m 1</code> with <code>-A 1</code>.',
    solution: 'grep -m 1 -A 1 scheduler logs/server.log',
  },
]);

Trainer.level({
  id: 'grep/many-files', module: 'grep', name: 'Many files',
  intro: {
    title: 'Searching a whole project',
    body: `<p><code>-r</code> searches a directory and everything below it. <code>.</code> means the current directory.</p>
      <p>Narrow it down with <code>--include="*.py"</code> / <code>--exclude="*.log"</code>. <code>-h</code> hides file names, <code>-l</code> lists only the files.</p>`,
    examples: [
      ['grep -r TODO .', 'Every TODO in the project.'],
      ['grep -rn --include="*.py" def .', 'Only Python files.'],
      ['grep -rl password .', 'Which files mention it.'],
    ],
  },
  cheatsheet: {
    points: [
      ['grep -c ERROR logs/*.log', 'Glob: the shell expands <code>*.log</code> into file names before grep runs.'],
      ['grep def src/*', '<code>src/*</code> = every file in src.'],
      ['grep -r TODO .', '<code>-r</code> searches a directory recursively; <code>.</code> is the current directory.'],
      ['grep -ril password .', '<code>-ril</code>: recursive, ignore case, file names only.'],
      ['grep -rn --include="*.py" def .', '<code>--include</code> only files whose name matches.'],
      ['grep -r --exclude="*.log" 10.0.0 .', '<code>--exclude</code> skip files whose name matches.'],
      ['grep -rh import src', '<code>-h</code> hide file names.'],
      ['grep -H DEBUG src/app.py', '<code>-H</code> always show file names.'],
      ['grep -rc import src', '<code>-rc</code> count per file, recursively.'],
    ],
    tips: ['Quote globs meant for grep (<code>--include="*.py"</code>); leave globs meant for the shell unquoted (<code>logs/*.log</code>).'],
  },
});

Trainer.tasks('grep/many-files', [
  {
    id: 'globs', title: 'Globs',
    prompt: 'Count the <code>ERROR</code> lines in every <code>.log</code> file in <code>logs/</code>, without typing each file name.',
    files: ['logs/server.log', 'logs/auth.log'],
    hint: 'The shell expands <code>logs/*.log</code> into all matching file names before grep runs. Combine with <code>-c</code>.',
    solution: 'grep -c ERROR logs/*.log',
  },
  {
    id: 'search-everything-r', title: 'Search everything (-r)',
    prompt: 'Search the <b>whole project</b> for <code>TODO</code> (case-sensitive).',
    files: ['.'],
    hint: '<code>-r</code> searches a directory and everything in it. <code>.</code> is the current directory.',
    solution: 'grep -r TODO .',
  },
  {
    id: 'find-files-across-the-project', title: 'Find files across the project',
    prompt: 'List every file in the project that mentions <code>password</code> in any case. File names only.',
    files: ['.'],
    hint: 'Combine <code>-r</code>, <code>-i</code> and <code>-l</code>: <code>-ril</code>.',
    solution: 'grep -ril password .',
  },
  {
    id: 'only-some-file-types-include', title: 'Only some file types (--include)',
    prompt: 'Search only <b>Python files</b> in the project for <code>def</code>, with line numbers.',
    files: ['.'],
    hint: '<code>--include="*.py"</code> limits a recursive search to matching file names. Quote the glob so the shell leaves it alone.',
    solution: 'grep -rn --include="*.py" def .',
  },
  {
    id: 'hide-file-names-h', title: 'Hide file names (-h)',
    prompt: 'Show all lines mentioning <code>import</code> in the <code>src</code> folder, <b>without</b> the file name prefix.',
    files: ['src'],
    hint: '<code>-h</code> turns off file names. Use it with <code>-r src</code>.',
    solution: 'grep -rh import src',
  },
  {
    id: 'with-filename-h', title: 'Force file names (-H)',
    prompt: 'Search <code>src/app.py</code> for <code>DEBUG</code> and show the file name in front, even though it is one file.',
    files: ['src/app.py'],
    hint: '<code>-H</code> (capital) always prints file names.',
    solution: 'grep -H DEBUG src/app.py',
  },
  {
    id: 'recursive-count', title: 'Count per file, recursively',
    prompt: 'Count <code>import</code> lines in every file in <code>src</code>.',
    files: ['src'],
    hint: '<code>-r</code> plus <code>-c</code>, with <code>src</code> as the directory.',
    solution: 'grep -rc import src',
  },
  {
    id: 'exclude-files', title: 'Skip some files (--exclude)',
    prompt: 'Search the whole project for <code>10.0.0</code>, but skip all <code>.log</code> files.',
    files: ['.'],
    hint: '<code>--exclude="*.log"</code> skips files whose name matches.',
    solution: 'grep -r --exclude="*.log" 10.0.0 .',
  },
  {
    id: 'glob-whole-folder', title: 'Every file in a folder',
    prompt: 'Find <code>def</code> lines in all files in <code>src/</code> using a glob instead of <code>-r</code>.',
    files: ['src'],
    hint: '<code>src/*</code> expands to every file in src.',
    solution: 'grep def src/*',
  },
]);

Trainer.level({
  id: 'grep/regex', module: 'grep', name: 'Regular expressions',
  intro: {
    title: 'Patterns, not just text',
    body: `<p>The pattern is a <b>regular expression</b>: some characters have a meaning.</p>
      <ul><li><code>^</code> start of line, <code>$</code> end</li><li><code>.</code> any character, <code>*</code> repeat the previous 0+ times</li>
      <li><code>[0-9]</code> one character from a set</li><li>with <code>-E</code>: <code>+</code> 1+, <code>?</code> optional, <code>{3}</code> exactly 3, <code>a|b</code> either</li></ul>
      <p><code>-o</code> prints only the matched part instead of the whole line.</p>`,
    examples: [
      ['grep "^#" config/app.conf', 'Lines starting with #.'],
      ['grep -E "TODO|FIXME" notes/todo.txt', 'Either word.'],
      ['grep -oE "[0-9]+(\\.[0-9]+){3}" logs/server.log', 'Only the IP addresses.'],
    ],
  },
  cheatsheet: {
    points: [
      ['grep "^#" config/app.conf', '<code>^</code> start of line.'],
      ['grep ",US$" users.csv', '<code>$</code> end of line.'],
      ['grep -n "^$" config/app.conf', '<code>^$</code> empty line.'],
      ['grep "Failed.*45.33.12.9" logs/auth.log', '<code>.</code> any character, <code>*</code> previous item 0+ times, <code>.*</code> anything.'],
      ['grep " 5[0-9][0-9] " logs/server.log', '<code>[0-9]</code> one character from a set.'],
      ['grep "^[^#]" config/app.conf', '<code>[^#]</code> one character NOT in the set.'],
      ['grep -E "^[[:upper:]]+:" notes/todo.txt', 'POSIX classes: <code>[[:upper:]] [[:digit:]] [[:space:]]</code>…'],
      ['grep "\\<port\\>" config/app.conf', '<code>\\&lt; \\&gt;</code> start / end of a word.'],
      ['grep -E "WARN|ERROR" logs/server.log', '<code>-E</code> extended regex; <code>|</code> OR.'],
      ['grep -oE "colou?r" notes/todo.txt', '<code>?</code> optional (0 or 1).'],
      ['grep -oE "[0-9]+\\.[0-9]+\\.[0-9]+\\.[0-9]+" logs/auth.log', '<code>+</code> 1 or more; <code>\\.</code> a literal dot.'],
      ['grep -E "[0-9]{4}-[0-9]{2}-[0-9]{2}" notes/todo.txt', '<code>{n}</code> exactly n times; <code>{n,}</code> at least n.'],
      ['grep -oE "(GET|POST|PUT|DELETE) /[^ ]*" logs/server.log', '<code>( )</code> groups alternatives or repeated parts.'],
      ['grep -E "([0-9])\\1\\1\\1" notes/todo.txt', '<code>\\1</code> back-reference: repeats what group 1 matched.'],
    ],
    tips: [
      'Without <code>-E</code> (basic regex) write <code>\\+ \\? \\| \\( \\) \\{ \\}</code>.',
      '<code>\\d</code> does not work in grep; use <code>[0-9]</code>.',
    ],
  },
});

Trainer.tasks('grep/regex', [
  {
    id: 'start-of-line', title: 'Start of line (^)',
    prompt: 'Show the config comment lines, i.e. lines that <b>start</b> with <code>#</code>.',
    files: ['config/app.conf'],
    hint: '<code>^</code> anchors the pattern to the start of the line: <code>"^#"</code>.',
    solution: 'grep "^#" config/app.conf',
  },
  {
    id: 'end-of-line', title: 'End of line ($)',
    prompt: 'Find users from the US: lines that <b>end</b> with <code>,US</code>.',
    files: ['users.csv'],
    hint: '<code>$</code> anchors the pattern to the end of the line.',
    solution: 'grep ",US$" users.csv',
  },
  {
    id: 'empty-lines', title: 'Empty lines (^$)',
    prompt: 'Print the line numbers of all <b>empty lines</b> in the config.',
    files: ['config/app.conf'],
    hint: 'A line with nothing between start and end: <code>"^$"</code>. Add <code>-n</code>.',
    solution: 'grep -n "^$" config/app.conf',
  },
  {
    id: 'character-classes', title: 'Character classes [ ]',
    prompt: 'Find HTTP <b>5xx</b> responses: a space, a <code>5</code>, any two digits, then a space.',
    files: ['logs/server.log'],
    hint: '<code>[0-9]</code> matches one digit. Try <code>" 5[0-9][0-9] "</code>.',
    solution: 'grep " 5[0-9][0-9] " logs/server.log',
  },
  {
    id: 'anything-in-between', title: 'Anything in between (.*)',
    prompt: 'Find lines where <code>Failed</code> is followed, somewhere later on the line, by the IP <code>45.33.12.9</code>.',
    files: ['logs/auth.log'],
    hint: '<code>.</code> is any character and <code>*</code> means "the previous item 0 or more times", so <code>.*</code> matches anything.',
    solution: 'grep "Failed.*45.33.12.9" logs/auth.log',
  },
  {
    id: 'alternatives-e-and', title: 'Alternatives (-E and |)',
    prompt: 'Show every line that contains <code>WARN</code> <b>or</b> <code>ERROR</code>.',
    files: ['logs/server.log'],
    hint: 'With <code>-E</code> (extended regex), <code>|</code> means OR: <code>-E "WARN|ERROR"</code>. Without -E you must write <code>\\|</code>.',
    solution: 'grep -E "WARN|ERROR" logs/server.log',
  },
  {
    id: 'exact-repeats-n', title: 'Exact repeats {n}',
    prompt: 'Find the line with a date in <code>YYYY-MM-DD</code> form: 4 digits, dash, 2 digits, dash, 2 digits.',
    files: ['notes/todo.txt'],
    hint: 'With <code>-E</code>, <code>[0-9]{4}</code> means exactly four digits.',
    solution: 'grep -E "[0-9]{4}-[0-9]{2}-[0-9]{2}" notes/todo.txt',
  },
  {
    id: 'optional-characters-only-matching-o', title: 'Optional characters (?) + only matching (-o)',
    prompt: 'The notes spell it both <code>color</code> and <code>colour</code>. Print <b>only the matched words</b>, each occurrence on its own line.',
    files: ['notes/todo.txt'],
    hint: '<code>u?</code> means "an optional u" (needs <code>-E</code>). <code>-o</code> prints only the matched part.',
    solution: 'grep -oE "colou?r" notes/todo.txt',
  },
  {
    id: 'extract-ip-addresses', title: 'Extract IP addresses',
    prompt: 'Print <b>only</b> the IP addresses in the auth log, one per line.',
    files: ['logs/auth.log'],
    hint: '<code>[0-9]+</code> is "one or more digits" with <code>-E</code>. Escape the dots: <code>\\.</code>. Pattern: <code>"[0-9]+\\.[0-9]+\\.[0-9]+\\.[0-9]+"</code>.',
    solution: 'grep -oE "[0-9]+\\.[0-9]+\\.[0-9]+\\.[0-9]+" logs/auth.log',
  },
  {
    id: 'valid-looking-emails', title: 'Valid-looking emails',
    prompt: 'Find users whose email has a dot after the <code>@</code> (so <code>sara.jones@example</code> is skipped).',
    files: ['users.csv'],
    hint: 'After <code>@</code> come letters, then a literal dot, then more letters: <code>-E "@[a-z]+\\.[a-z]+"</code>.',
    solution: 'grep -E "@[a-z]+\\.[a-z]+" users.csv',
  },
  {
    id: 'not-comment-not-empty', title: 'Negated class [^ ]',
    prompt: 'Show config lines that start with something <b>other</b> than <code>#</code>. Empty lines must not appear.',
    files: ['config/app.conf'],
    hint: '<code>[^#]</code> is one character that is not <code>#</code>. Anchor it with <code>^</code>. An empty line has no first character, so it cannot match.',
    solution: 'grep "^[^#]" config/app.conf',
  },
  {
    id: 'word-boundaries', title: 'Word boundaries \\< \\>',
    prompt: 'Find the line with the word <code>port</code> on its own (not <code>db_port</code>), using word boundaries in the pattern instead of <code>-w</code>.',
    files: ['config/app.conf'],
    hint: '<code>\\&lt;</code> is start of word, <code>\\&gt;</code> end of word: <code>"\\&lt;port\\&gt;"</code>. Note: <code>_</code> counts as a word character.',
    solution: 'grep "\\<port\\>" config/app.conf',
  },
  {
    id: 'posix-class', title: 'POSIX classes',
    prompt: 'Find note lines that start with an all-UPPERCASE word directly followed by <code>:</code> (like <code>TODO:</code>).',
    files: ['notes/todo.txt'],
    hint: '<code>[[:upper:]]+</code> means one or more uppercase letters (needs <code>-E</code>). Anchor with <code>^</code>.',
    solution: 'grep -E "^[[:upper:]]+:" notes/todo.txt',
  },
  {
    id: 'slow-requests', title: 'At least N times {n,}',
    prompt: 'Find slow requests: a space, then <b>4 or more</b> digits, then <code>ms</code>.',
    files: ['logs/server.log'],
    hint: '<code>[0-9]{4,}</code> means at least 4 digits (with <code>-E</code>).',
    solution: 'grep -E " [0-9]{4,}ms" logs/server.log',
  },
  {
    id: 'groups-alternation', title: 'Groups ( )',
    prompt: 'Print only the HTTP method and path of each request, e.g. <code>GET /index.html</code>.',
    files: ['logs/server.log'],
    hint: '<code>(GET|POST|PUT|DELETE)</code> groups the alternatives; then a space and <code>/[^ ]*</code> (slash, then non-spaces). Use <code>-oE</code>.',
    solution: 'grep -oE "(GET|POST|PUT|DELETE) /[^ ]*" logs/server.log',
  },
  {
    id: 'backreference', title: 'Back-references \\1',
    prompt: 'Find the line where the same digit appears <b>4 times in a row</b>.',
    files: ['notes/todo.txt'],
    hint: '<code>([0-9])</code> captures a digit; <code>\\1</code> repeats exactly what it captured: <code>-E "([0-9])\\1\\1\\1"</code>.',
    solution: 'grep -E "([0-9])\\1\\1\\1" notes/todo.txt',
  },
]);

Trainer.level({
  id: 'grep/regex-practice', module: 'grep', name: 'Regex practice',
  intro: {
    title: 'Practising regex',
    body: `<p>No new syntax here: each task combines pieces from the previous level. The skill is <b>building</b> a pattern, not remembering symbols.</p>
      <p><b>Method:</b> take one real line you want, e.g. <code>port = 8080</code>. Keep what is always the same (<code> = </code>), replace what varies with a class (<code>[a-z_]+</code>, <code>[0-9]+</code>), then add anchors (<code>^ $</code>) or neighbouring characters until only the right lines match.</p>
      <p><b>Cheat sheet:</b> <code>.</code> any char · <code>[abc]</code> one of · <code>[^ ]</code> not a space · <code>*</code> 0+ · <code>+</code> 1+ · <code>?</code> optional · <code>{3}</code> exactly 3 · <code>( | )</code> either · <code>^ $</code> start / end · <code>\\.</code> a real dot. <code>+ ? { } ( ) |</code> need <code>-E</code>.</p>`,
    examples: [
      ['grep -oE "[a-z_]+ = [0-9]+" config/app.conf', 'See what a pattern catches with -o…'],
      ['grep -oE "^[a-z_]+ = [0-9]+$" config/app.conf', '…then tighten it with anchors.'],
      ['grep -E " [0-9]{3}ms$" logs/server.log', 'Neighbouring characters as fences.'],
    ],
  },
  cheatsheet: {
    points: [
      ['grep "08:1[0-9]:" logs/server.log', 'Fixed text + a class for the part that varies.'],
      ['grep -E "^[0-9]{2}," users.csv', 'Anchor + count + the separator that ends the field.'],
      ['grep -E "@[a-z.]+\\.com," users.csv', '<code>\\.</code> literal dot; <code>.</code> inside <code>[ ]</code> is already literal.'],
      ['grep -E "^[a-z_]+ = [0-9]+$" config/app.conf', '<code>^…$</code> the whole line must fit.'],
      ['grep -E "^[a-z_]+ = (true|false)$" config/app.conf', '<code>( | )</code> one of several words.'],
      ['grep -oE "COMMAND=[^ ]+" logs/auth.log', '<code>[^ ]+</code> up to the next space.'],
      ['grep -iE "^(backup )?phone:" notes/todo.txt', '<code>( )?</code> optional word.'],
      ['grep -oE "from ([0-9]+\\.){3}[0-9]+" logs/auth.log | grep -v "from 192\\.168\\." | sort -u', 'Extract, exclude, dedupe.'],
    ],
    tips: ['Build a pattern from a real line: copy one, then replace the parts that vary with classes.', 'Too many matches → add anchors or surrounding characters. Too few → loosen one piece at a time.', 'Use <code>-o</code> while building: it shows exactly what the pattern matched.'],
  },
});

Trainer.tasks('grep/regex-practice', [
  {
    id: 'rx-times', title: 'Clock times',
    prompt: 'Print <b>only</b> the time (<code>HH:MM:SS</code>) of every auth log line.',
    files: ['logs/auth.log'],
    hint: 'Two digits, colon, two digits, colon, two digits: <code>-oE "[0-9]{2}:[0-9]{2}:[0-9]{2}"</code>. Quote the pattern.',
    solution: 'grep -oE "[0-9]{2}:[0-9]{2}:[0-9]{2}" logs/auth.log',
  },
  {
    id: 'rx-exact-csv-field', title: 'Exact CSV field',
    prompt: 'Find users whose role is exactly <code>admin</code> (not <code>sysadmin</code>), using only the pattern.',
    files: ['users.csv'],
    hint: 'A field sits between two commas. Include them: <code>",admin,"</code>.',
    solution: 'grep ",admin," users.csv',
  },
  {
    id: 'rx-ignore-case-start', title: 'Any spelling at line start',
    prompt: 'Find every note that <b>starts</b> with todo, in any letter case.',
    files: ['notes/todo.txt'],
    hint: 'Anchor with <code>^</code> and add <code>-i</code>.',
    solution: 'grep -i "^todo" notes/todo.txt',
  },
  {
    id: 'rx-port-keys', title: 'Keys ending in _port',
    prompt: 'Show config lines whose <b>key</b> ends in <code>_port</code> (not the plain <code>port</code> line).',
    files: ['config/app.conf'],
    hint: 'From the start: letters/underscores, then <code>_port =</code>: <code>-E "^[a-z_]+_port ="</code>.',
    solution: 'grep -E "^[a-z_]+_port =" config/app.conf',
  },
  {
    id: 'rx-ip-values', title: 'Values that are IPs',
    prompt: 'Show config lines whose value is an IP address (the line ends with it).',
    files: ['config/app.conf'],
    hint: 'Number, then <code>(\\.[0-9]+)</code> three times, then end of line: <code>-E "= [0-9]+(\\.[0-9]+){3}$"</code>.',
    solution: 'grep -E "= [0-9]+(\\.[0-9]+){3}$" config/app.conf',
  },
  {
    id: 'rx-4xx', title: 'Client errors 4xx',
    prompt: 'Find requests with a <b>4xx</b> status: a space, <code>4</code>, two digits, a space.',
    files: ['logs/server.log'],
    hint: '<code>-E " 4[0-9]{2} "</code>. The spaces stop it matching inside <code>10452</code> or <code>40%</code>.',
    solution: 'grep -E " 4[0-9]{2} " logs/server.log',
  },
  {
    id: 'rx-durations', title: 'Durations only',
    prompt: 'Print <b>only</b> the durations in milliseconds (like <code>12ms</code>), one per line.',
    files: ['logs/server.log'],
    hint: '<code>-oE "[0-9]+ms"</code>.',
    solution: 'grep -oE "[0-9]+ms" logs/server.log',
  },
  {
    id: 'rx-card-number', title: 'Card number',
    prompt: 'Print <b>only</b> the card number: four groups of 4 digits joined by dashes. The phone number must not match.',
    files: ['notes/todo.txt'],
    hint: 'Repeat a group: <code>-oE "([0-9]{4}-){3}[0-9]{4}"</code>.',
    solution: 'grep -oE "([0-9]{4}-){3}[0-9]{4}" notes/todo.txt',
  },
  {
    id: 'rx-phone-lines', title: 'Optional word',
    prompt: 'Find the lines starting with <code>Phone:</code> or <code>Backup phone:</code>, in one pattern.',
    files: ['notes/todo.txt'],
    hint: 'An optional group: <code>(Backup )?</code>. Phone is capitalised differently, so add <code>-i</code>: <code>-iE "^(backup )?phone:"</code>.',
    solution: 'grep -iE "^(backup )?phone:" notes/todo.txt',
  },
  {
    id: 'rx-def-names', title: 'Function definitions',
    prompt: 'Print <b>only</b> <code>def NAME</code> for each top-level function in <code>src/app.py</code>.',
    files: ['src/app.py'],
    hint: 'Top-level = no indent: <code>-oE "^def [a-z_]+"</code>.',
    solution: 'grep -oE "^def [a-z_]+" src/app.py',
  },
  {
    id: 'rx-email-domains', title: 'Unique email domains',
    prompt: 'Print each distinct email domain once, with its <code>@</code> (like <code>@example.com</code>), sorted.',
    files: ['users.csv'],
    hint: '<code>-oE "@[a-z.]+"</code>, then <code>sort -u</code>.',
    solution: 'grep -oE "@[a-z.]+" users.csv | sort -u',
  },
  {
    id: 'rx-failed-requests', title: 'Requests without a duration',
    prompt: 'Show HTTP requests (GET/POST/PUT/DELETE) whose line does <b>not</b> end in a duration like <code>12ms</code>.',
    files: ['logs/server.log'],
    hint: 'Two greps: <code>-E "(GET|POST|PUT|DELETE) "</code>, then <code>-vE "[0-9]+ms$"</code>.',
    solution: 'grep -E "(GET|POST|PUT|DELETE) " logs/server.log | grep -vE "[0-9]+ms$"',
  },
  {
    id: 'rx-attacked-users', title: 'Attacked usernames',
    prompt: 'From the <code>Failed password</code> lines, print each targeted username once, sorted (include <code>invalid user</code> names).',
    files: ['logs/auth.log'],
    hint: '<code>grep -oE "for (invalid user )?[a-z]+"</code> → <code>awk \'{print $NF}\'</code> → <code>sort -u</code>.',
    solution: 'grep "Failed password" logs/auth.log | grep -oE "for (invalid user )?[a-z]+" | awk \'{print $NF}\' | sort -u',
  },
  {
    id: 'rx-time-window', title: 'A 10-minute window',
    prompt: 'Server log lines from <code>08:10</code> to <code>08:19</code> (any seconds).',
    files: ['logs/server.log'],
    hint: 'The minute is <code>1</code> followed by any digit: <code>"08:1[0-9]:"</code>.',
    solution: 'grep "08:1[0-9]:" logs/server.log',
  },
  {
    id: 'rx-two-digit-ids', title: 'Two-digit ids',
    prompt: 'Users whose <code>id</code> (first column) has exactly two digits.',
    files: ['users.csv'],
    hint: 'Anchor at the start, two digits, then the comma: <code>-E "^[0-9]{2},"</code>. Without the comma, <code>1</code> followed by <code>0</code> in another place could match.',
    solution: 'grep -E "^[0-9]{2}," users.csv',
  },
  {
    id: 'rx-dotcom-emails', title: '.com addresses only',
    prompt: 'Users whose email ends in <code>.com</code> (not <code>.co.uk</code>, <code>.org</code>, …).',
    files: ['users.csv'],
    hint: 'After <code>@</code>: letters and dots, then a literal <code>\\.com</code>, then the comma that ends the field.',
    solution: 'grep -E "@[a-z.]+\\.com," users.csv',
  },
  {
    id: 'rx-email-no-dot', title: 'Broken email',
    prompt: 'Find the user whose email domain has <b>no dot</b> at all (e.g. <code>name@example</code>).',
    files: ['users.csv'],
    hint: 'After <code>@</code> only letters, then straight to the comma: <code>-E "@[a-z]+,"</code>.',
    solution: 'grep -E "@[a-z]+," users.csv',
  },
  {
    id: 'rx-number-values', title: 'Numeric settings',
    prompt: 'Config settings whose value is a whole number (not an IP, not text).',
    files: ['config/app.conf'],
    hint: 'Whole line: <code>^key = digits$</code> → <code>-E "^[a-z_]+ = [0-9]+$"</code>. The <code>$</code> rejects <code>10.0.0.20</code>.',
    solution: 'grep -E "^[a-z_]+ = [0-9]+$" config/app.conf',
  },
  {
    id: 'rx-bool-values', title: 'On/off switches',
    prompt: 'Active config settings set to <code>true</code> or <code>false</code> (commented-out ones excluded).',
    files: ['config/app.conf'],
    hint: '<code>^</code> rules out lines starting with <code>#</code>; group the two values: <code>(true|false)$</code>.',
    solution: 'grep -E "^[a-z_]+ = (true|false)$" config/app.conf',
  },
  {
    id: 'rx-hex-color', title: 'Hex colour code',
    prompt: 'Extract the colour code (<code>#</code> + 6 hex digits).',
    files: ['notes/todo.txt'],
    hint: 'Hex digits are <code>0-9</code> and <code>a-f</code>: <code>-oE "#[0-9a-f]{6}"</code>.',
    solution: 'grep -oE "#[0-9a-f]{6}" notes/todo.txt',
  },
  {
    id: 'rx-high-ports', title: 'Ports 40000–49999',
    prompt: 'Auth log lines where the port is between <code>40000</code> and <code>49999</code>.',
    files: ['logs/auth.log'],
    hint: '<code>4</code> + four more digits, at the end of the line: <code>-E "port 4[0-9]{4}$"</code>.',
    solution: 'grep -E "port 4[0-9]{4}$" logs/auth.log',
  },
  {
    id: 'rx-hundreds-ms', title: '100–999 ms',
    prompt: 'Requests that took between 100 and 999 ms (three digits).',
    files: ['logs/server.log'],
    hint: 'A space before the digits stops <code>1610ms</code> from matching: <code>-E " [0-9]{3}ms$"</code>.',
    solution: 'grep -E " [0-9]{3}ms$" logs/server.log',
  },
  {
    id: 'rx-sudo-commands', title: 'Up to the next space ([^ ]+)',
    prompt: 'Extract what each <code>sudo</code> line tried to run: <code>COMMAND=</code> plus the program path.',
    files: ['logs/auth.log'],
    hint: '<code>[^ ]+</code> = one or more characters that are not a space: <code>-oE "COMMAND=[^ ]+"</code>.',
    solution: 'grep -oE "COMMAND=[^ ]+" logs/auth.log',
  },
  {
    id: 'rx-outside-ips', title: 'Logins from outside the LAN',
    prompt: 'List each IP that connected over SSH from outside <code>192.168.x.x</code>, once.',
    files: ['logs/auth.log'],
    hint: 'Extract <code>from IP</code> with <code>-oE "from ([0-9]+\\.){3}[0-9]+"</code>, drop <code>192\\.168\\.</code> with <code>grep -v</code>, then <code>sort -u</code>.',
    solution: 'grep -oE "from ([0-9]+\\.){3}[0-9]+" logs/auth.log | grep -v "from 192\\.168\\." | sort -u',
  },
]);
