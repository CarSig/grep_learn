// git (commands). Levels: intro lesson + tasks (with optional `about` articles) + cheat sheet.

Trainer.module({ id: 'git', category: 'commands', group: 'Version control', name: 'git', commands: ['git'], blurb: 'History of a project: commits, branches, undo.' });

Trainer.level({
  id: 'git/first-look', module: 'git', name: 'First look',
  intro: {
    title: 'git: a history of your project',
    body: `<p><b>git</b> saves snapshots of a project called <b>commits</b>. Each one records which files looked how, who made it, when, and why (the message). Together they form the <b>history</b>.</p>
      <p>This project is a git repository: the history lives in a hidden <code>.git</code> folder (not shown here). Three people (Ana, Ivan, Mila) have committed to it; you are Lovro, and your commits are signed with your name.</p>
      <pre class="flow">working tree  ──git add──▶  staging area  ──git commit──▶  history
your files                 next commit's draft          commits</pre>
      <p>This level only <b>looks</b>: nothing changes. Every git command is <code>git SUBCOMMAND [options]</code>.</p>`,
    examples: [
      ['git status', 'What changed, which branch.'],
      ['git log --oneline', 'The history, one line each.'],
      ['git show HEAD', 'The latest commit and its diff.'],
    ],
  },
  cheatsheet: {
    points: [
      ['git status', 'Branch, staged / unstaged / untracked files.'],
      ['git status -s', 'Short: <code>XY file</code>, X = staged, Y = unstaged, <code>??</code> untracked.'],
      ['git log', 'History, newest first: hash, author, date, message.'],
      ['git log --oneline -5', '<code>--oneline</code> compact; <code>-5</code> the last 5.'],
      ['git show', 'One commit (default <code>HEAD</code>) and its diff.'],
      ['git show --stat HEAD~2', '<code>HEAD~2</code> two commits back; <code>--stat</code> files only.'],
      ['git show v1.0:config/app.conf', '<code>REV:FILE</code> a file as it was.'],
    ],
    tips: ['Name commits by hash (first 7 characters), branch, tag, <code>HEAD</code>, <code>HEAD~N</code>.', 'Diff: <code>-</code> removed, <code>+</code> added, <code>@@</code> where.'],
  },
});

Trainer.tasks('git/first-look', [
  {
    id: 'git-status', title: 'git status: where am I?',
    about: `<p><b>What:</b> <code>git status</code> answers "what is going on?": which <b>branch</b> you are on, which files changed since the last commit, and which of those changes will go into the next commit.</p>
<p><b>Reading it:</b></p>
<ul><li><b>Changes to be committed</b> — staged, in the next commit (green).</li>
<li><b>Changes not staged for commit</b> — edited, but not staged yet (red).</li>
<li><b>Untracked files</b> — new files git does not know about yet.</li></ul>
<p><b>When:</b> all the time. Before and after every other git command; it also prints hints for what to type next.</p>`,
    prompt: 'Run <code>git status</code>. Which file is modified, and which one is untracked?',
    files: ['src/app.py', 'reports/summary.txt'],
    hint: '<code>git status</code>',
    solution: 'git status',
  },
  {
    id: 'git-status-short', title: 'Short status',
    prompt: 'Same information, one line per file: use the <b>short</b> format.',
    files: [],
    hint: '<code>-s</code>. The first column is the staging area, the second the working tree; <code>??</code> = untracked.',
    solution: 'git status -s',
  },
  {
    id: 'git-log', title: 'git log: the history',
    about: `<p><b>What:</b> <code>git log</code> lists commits, newest first. Each commit has:</p>
<ul><li>a <b>hash</b> like <code>3f2a9c1…</code>: its unique ID (the first 7 characters are enough to name it)</li>
<li>author, date and a <b>message</b> describing the change</li></ul>
<p><b>Names for commits:</b> <code>HEAD</code> = the commit you are on. <code>HEAD~1</code> = its parent, <code>HEAD~3</code> = three back. Branch and tag names (<code>main</code>, <code>v1.0</code>) point to commits too.</p>
<p><b>Options:</b> <code>--oneline</code> one line per commit · <code>-n 5</code> / <code>-5</code> only 5 · <code>--stat</code> changed files · <code>-p</code> full changes.</p>`,
    prompt: 'Show the full history of the current branch.',
    files: [],
    hint: '<code>git log</code>',
    solution: 'git log',
  },
  {
    id: 'git-log-oneline', title: 'One line per commit',
    prompt: 'Show the history compactly: short hash and message only.',
    files: [],
    hint: '<code>--oneline</code>',
    solution: 'git log --oneline',
  },
  {
    id: 'git-log-last3', title: 'Only the latest',
    prompt: 'Show only the last <b>3</b> commits, one line each.',
    files: [],
    hint: '<code>-3</code> or <code>-n 3</code>, together with <code>--oneline</code>.',
    solution: 'git log --oneline -3',
  },
  {
    id: 'git-show', title: 'git show: one commit',
    about: `<p><b>What:</b> <code>git show COMMIT</code> prints one commit: its message and exactly what it changed (a <b>diff</b>). Without a commit it shows <code>HEAD</code>, the latest one.</p>
<p><b>Reading a diff:</b> lines starting with <code>-</code> were removed, <code>+</code> added, the rest is context. <code>@@ -5,6 +5,7 @@</code> = "from line 5, 6 lines before / 7 after".</p>
<p><b>Also:</b> <code>git show COMMIT:FILE</code> prints a file exactly as it was in that commit.</p>`,
    prompt: 'Show the latest commit with its changes.',
    files: [],
    hint: '<code>git show</code>',
    solution: 'git show',
  },
  {
    id: 'git-show-stat', title: 'Which files did a release touch?',
    prompt: 'The tag <code>v1.0</code> marks a release. Show that commit, but only the list of changed files with counts instead of the full diff.',
    files: [],
    hint: '<code>--stat</code> before the commit name: <code>git show --stat v1.0</code>.',
    solution: 'git show --stat v1.0',
  },
  {
    id: 'git-show-old-file', title: 'A file from the past',
    prompt: 'Print <code>config/app.conf</code> exactly as it was in release <code>v1.0</code>. Compare it with today\'s version in the file viewer.',
    files: ['config/app.conf'],
    hint: '<code>git show REV:PATH</code>, no space around the colon.',
    solution: 'git show v1.0:config/app.conf',
  },
]);

Trainer.level({
  id: 'git/commit', module: 'git', name: 'Stage & commit',
  intro: {
    title: 'Making commits',
    body: `<p>A commit is made in two steps: <b>stage</b> what should go in (<code>git add</code>), then <b>record</b> it (<code>git commit -m "message"</code>). The staging area lets you commit one change at a time even when several files are edited.</p>
      <p>Look before every step: <code>git status</code> (which files), <code>git diff</code> (unstaged lines), <code>git diff --staged</code> (what the commit will contain).</p>
      <p>Tasks here change the repository. Each task starts from a fresh copy; type <code>reset</code> to start it over.</p>`,
    examples: [
      ['git diff', 'Unstaged changes.'],
      ['git add reports/summary.txt', 'Stage a file.'],
      ['git commit -m "Add monthly summary"', 'Record the staged snapshot.'],
    ],
  },
  cheatsheet: {
    points: [
      ['git diff', 'Unstaged changes (working tree vs staging area).'],
      ['git add reports/summary.txt', 'Stage a file; <code>git add .</code> everything.'],
      ['git diff --staged', 'What the next commit contains.'],
      ['git commit -m "Add monthly summary"', 'Record the staging area as a commit.'],
      ['git commit -am "Fix typo"', 'Stage all tracked changes + commit (not new files).'],
      ['git restore src/app.py', 'Discard an unstaged edit.'],
      ['git restore --staged src/app.py', 'Unstage, keep the edit.'],
      ['git check-ignore -v .env', 'Which <code>.gitignore</code> rule skips a file.'],
    ],
    tips: ['Cycle: edit → <code>git status</code> → <code>git diff</code> → <code>git add</code> → <code>git diff --staged</code> → <code>git commit</code>.', 'Never commit secrets: list them in <code>.gitignore</code>.'],
  },
});

Trainer.tasks('git/commit', [
  {
    id: 'git-diff', title: 'git diff: what exactly changed?',
    about: `<p><b>What:</b> <code>git diff</code> shows changes in your files that are <b>not staged</b> yet, line by line: <code>-</code> old, <code>+</code> new.</p>
<p><b>Variants:</b></p>
<ul><li><code>git diff</code> — working tree vs staging area (what <code>git add</code> would add)</li>
<li><code>git diff --staged</code> — staging area vs last commit (what <code>git commit</code> would record)</li>
<li><code>git diff A B</code> — between two commits or branches; <code>--stat</code> summary only</li></ul>`,
    prompt: '<code>src/app.py</code> is modified. Show what changed in it.',
    files: ['src/app.py'],
    hint: '<code>git diff</code> (optionally followed by the file name).',
    solution: 'git diff',
  },
  {
    id: 'git-add', title: 'git add: stage a file',
    about: `<p><b>What:</b> a commit does not take every changed file automatically. You first choose what goes in by <b>staging</b> it with <code>git add</code>. The staging area (also called the <b>index</b>) is the draft of the next commit.</p>
<pre class="flow">working tree  ──git add──▶  staging area  ──git commit──▶  history
   (files)                    (index)                      (commits)</pre>
<p><b>How to write it:</b> <code>git add FILE…</code>, a directory, or <code>git add .</code> for everything. A new (untracked) file must be added once before git tracks it.</p>
<p><b>Why:</b> you can commit one logical change at a time, even if you edited several things.</p>`,
    prompt: 'The new report <code>reports/summary.txt</code> is untracked. Stage it, and leave <code>src/app.py</code> alone.',
    files: ['reports/summary.txt'],
    hint: '<code>git add reports/summary.txt</code>, then <code>git status</code> to see it under "Changes to be committed".',
    solution: 'git add reports/summary.txt',
    check: 'git',
  },
  {
    id: 'git-diff-staged', title: 'Review before committing',
    setup: ['git add reports/summary.txt'],
    prompt: 'The report is staged now. Show the diff of what the next commit would contain (not the unstaged change in <code>src/app.py</code>).',
    files: [],
    hint: '<code>git diff --staged</code> (same as <code>--cached</code>).',
    solution: 'git diff --staged',
  },
  {
    id: 'git-commit', title: 'git commit: save a snapshot',
    about: `<p><b>What:</b> <code>git commit</code> records everything in the staging area as a new commit on the current branch, with your name, the date and a message.</p>
<p><b>How to write it:</b> <code>git commit -m "Add monthly summary"</code>. Without <code>-m</code> git opens an editor for the message (not available here).</p>
<p><b>Good messages:</b> short, imperative, say <i>what</i> the change does: <code>Fix crash on empty config lines</code>, not <code>changes</code>.</p>
<p><b>Shortcut:</b> <code>git commit -am "…"</code> stages all <b>tracked</b> modified files and commits; new files still need <code>git add</code>.</p>`,
    setup: ['git add reports/summary.txt'],
    prompt: 'The report is staged. Commit it with the message <code>Add monthly summary</code>.',
    files: [],
    hint: '<code>git commit -m "Add monthly summary"</code>, then <code>git log --oneline -2</code>.',
    solution: 'git commit -m "Add monthly summary"',
    check: 'git',
  },
  {
    id: 'git-add-all', title: 'Stage everything',
    prompt: 'Stage <b>all</b> changes in the project at once: the modified and the untracked file.',
    files: [],
    hint: '<code>git add .</code> (<code>.</code> = this directory and everything below), or <code>git add -A</code>.',
    solution: 'git add .',
    check: 'git',
  },
  {
    id: 'git-ignored', title: '.gitignore: files git skips',
    about: `<p><b>What:</b> <code>.gitignore</code> lists files git should never track: logs, build output, secrets. Ignored files don't show up in <code>git status</code>, and <code>git add .</code> skips them.</p>
<p><b>Patterns:</b> <code>logs/</code> a directory · <code>.env</code> a file name anywhere · <code>*.pyc</code> a glob.</p>
<p><b>Why:</b> <code>.env</code> holds passwords. Once committed, a secret stays in the history even after you delete the file.</p>
<p><b>Check:</b> <code>git check-ignore -v FILE</code> prints which rule ignores it.</p>`,
    prompt: '<code>.env</code> and the logs never appear in <code>git status</code>. Ask git which <code>.gitignore</code> rule ignores <code>.env</code>.',
    files: ['.gitignore', '.env'],
    hint: '<code>git check-ignore -v .env</code>. Output: <code>file:line:pattern</code>, then the path.',
    solution: 'git check-ignore -v .env',
  },
  {
    id: 'git-restore', title: 'git restore: discard a change',
    about: `<p><b>What:</b> <code>git restore FILE</code> throws away your unstaged edits in FILE: it goes back to the staged (or last committed) version.</p>
<p><b>Watch out:</b> the discarded edit is gone for good — it was never committed, so git cannot bring it back.</p>
<p><b>Unstage:</b> <code>git restore --staged FILE</code> takes a file out of the staging area but keeps your edit in the file.</p>`,
    prompt: 'Someone switched <code>DEBUG</code> on in <code>src/app.py</code> while testing. Discard that change.',
    files: ['src/app.py'],
    hint: '<code>git restore src/app.py</code>. Watch <code>DEBUG</code> in the file viewer.',
    solution: 'git restore src/app.py',
    check: 'git',
  },
  {
    id: 'git-unstage', title: 'Unstage a file',
    setup: ['git add src/app.py'],
    prompt: '<code>src/app.py</code> was staged by mistake. Take it out of the staging area, but <b>keep</b> the edit in the file.',
    files: ['src/app.py'],
    hint: '<code>git restore --staged src/app.py</code>',
    solution: 'git restore --staged src/app.py',
    check: 'git',
  },
]);

Trainer.level({
  id: 'git/history', module: 'git', name: 'Searching history',
  intro: {
    title: 'Searching the history',
    body: `<p>The history is a database of every change. git can filter it like grep filters lines:</p>
      <ul><li><code>--author=NAME</code> by person, <code>--grep=TEXT</code> by message, <code>-- FILE</code> by file</li>
      <li><code>-G REGEX</code> / <code>-S TEXT</code> by the changed code itself</li>
      <li><code>A..B</code> commits in B but not in A</li></ul>
      <p>Its output pipes into the tools you know: <code>| grep</code>, <code>| wc -l</code>, <code>| sort | uniq -c</code>.</p>`,
    examples: [
      ['git log --oneline --author=Ivan', 'By author.'],
      ['git log --oneline -- src/utils.py', 'By file.'],
      ['git log --format="%h %an %s" | grep -i fix', 'Custom format + grep.'],
    ],
  },
  cheatsheet: {
    points: [
      ['git log --oneline --author=Mila', 'By author (regex on name and email).'],
      ['git log --oneline -i --grep=fix', 'By message; <code>-i</code> any case.'],
      ['git log --oneline -- config/app.conf', 'Commits touching a file.'],
      ['git log --oneline -G db_password', 'Commits whose diff adds/removes a matching line.'],
      ['git log --oneline -S s3cr3t', 'Commits that add or remove a text.'],
      ['git log -p -G db_password | grep "^-db_password"', '<code>-p</code> diffs, filtered with grep.'],
      ['git grep -n TODO', 'grep over tracked files only.'],
      ['git blame -L 11,11 config/app.conf', 'Who last changed a line; <code>-L</code> range.'],
      ['git shortlog -sn', 'Commits per author.'],
      ['git log --format="%h %an %ad %s" --date=short', 'Own format: <code>%h %H %an %ae %ad %s</code>.'],
      ['git log --oneline origin/main..main', '<code>A..B</code> in B, not in A: unpushed commits.'],
    ],
    tips: ['Piped git output has no colours and no <code>(HEAD -> main)</code> labels: easier to grep.', 'Secrets in old commits stay readable forever; a leaked password must be changed, not just deleted.'],
  },
});

Trainer.tasks('git/history', [
  {
    id: 'git-log-author', title: 'Commits by one person',
    prompt: 'List (one line each) all commits by <b>Mila</b>.',
    files: [],
    hint: '<code>--author=Mila</code>: a regex matched against "Name &lt;email&gt;".',
    solution: 'git log --oneline --author=Mila',
  },
  {
    id: 'git-log-grep', title: 'Search commit messages',
    prompt: 'Find the commits whose message mentions <code>fix</code> in any case (<code>Fix</code>, <code>fixes</code>…).',
    files: [],
    hint: '<code>--grep=fix</code> searches messages; <code>-i</code> ignores case. Same idea as <code>grep -i</code>.',
    solution: 'git log --oneline -i --grep=fix',
  },
  {
    id: 'git-log-path', title: 'History of one file',
    prompt: 'Which commits changed <code>config/app.conf</code>?',
    files: ['config/app.conf'],
    hint: 'Put the path after <code>--</code>: <code>git log --oneline -- config/app.conf</code>.',
    solution: 'git log --oneline -- config/app.conf',
  },
  {
    id: 'git-log-G', title: 'Search the changes themselves',
    aboutTitle: 'What are git log -G and -S?',
    about: `<p><b>What:</b> <code>git log -G REGEX</code> finds commits whose <b>diff</b> adds or removes a line matching REGEX. <code>git log -S TEXT</code> finds commits that change how many times TEXT occurs ("when was this added or deleted?").</p>
<p><b>Why:</b> messages can be vague; the code never lies. "When did this line appear?", "who removed that function?"</p>
<p><b>Add <code>-p</code></b> to see the matching diffs, and pipe to <code>grep</code> to keep only the lines you care about.</p>`,
    prompt: 'Which commits added or removed a line containing <code>db_password</code>?',
    files: ['config/app.conf'],
    hint: '<code>git log --oneline -G db_password</code>',
    solution: 'git log --oneline -G db_password',
  },
  {
    id: 'git-old-secret', title: 'The leaked password',
    prompt: 'One of those commits replaced a real production password. Print only the <b>removed</b> <code>db_password</code> line from the history (it starts with <code>-</code>).',
    files: [],
    hint: 'Add <code>-p</code> to see diffs, then <code>| grep "^-db_password"</code>.',
    solution: 'git log -p -G db_password | grep "^-db_password"',
  },
  {
    id: 'git-grep', title: 'git grep: search tracked files',
    about: `<p><b>What:</b> <code>git grep PATTERN</code> = <code>grep -r</code>, but only over files git <b>tracks</b>: ignored logs, secrets and build output are skipped. It always prints file names and takes grep's options (<code>-n -i -w -c -l -E</code>).</p>
<p><b>Limit:</b> <code>git grep PATTERN -- src</code> only in <code>src</code>.</p>`,
    demo: ['grep -rc TODO .', 'git grep -c TODO'],
    prompt: 'Find every <code>TODO</code> in the tracked files of the project.',
    files: [],
    hint: '<code>git grep TODO</code>. Compare with <code>grep -r TODO .</code>.',
    solution: 'git grep TODO',
  },
  {
    id: 'git-grep-src', title: 'git grep in one directory',
    prompt: 'Find <code>FIXME</code> only in tracked files under <code>src</code>, with line numbers.',
    files: [],
    hint: '<code>git grep -n FIXME -- src</code>',
    solution: 'git grep -n FIXME -- src',
  },
  {
    id: 'git-blame', title: 'git blame: who wrote this line?',
    about: `<p><b>What:</b> <code>git blame FILE</code> prints every line of FILE with the commit, author and date that last changed it.</p>
<p><b>Reading it:</b> <code>a1b2c3d4 (Ivan Horvat 2026-09-20 11:00:00 +0200 11) admin_port = 8080</code>. <code>^</code> before a hash = the line dates back to the first commit; <code>00000000 Not Committed Yet</code> = your unsaved edit.</p>
<p><b>Tips:</b> <code>-L 10,20</code> only those lines; or pipe into <code>grep</code>. Then <code>git show HASH</code> explains the why.</p>`,
    prompt: '<code>admin_port</code> equals <code>port</code> in <code>config/app.conf</code> — a clash. Show the blame line for <code>admin_port</code>: who set it?',
    files: ['config/app.conf'],
    hint: '<code>git blame config/app.conf | grep admin_port</code>',
    solution: 'git blame config/app.conf | grep admin_port',
  },
  {
    id: 'git-shortlog', title: 'Who commits most?',
    prompt: 'Print the number of commits per author, highest first.',
    files: [],
    hint: '<code>git shortlog</code> groups by author; <code>-s</code> counts only, <code>-n</code> sorts by count.',
    solution: 'git shortlog -sn',
  },
  {
    id: 'git-count-ivan', title: 'Count with a pipe',
    prompt: 'How many commits did <b>Ivan</b> make? Print just the number.',
    files: [],
    hint: 'One line per commit (<code>--oneline</code>), filtered by author, into <code>wc -l</code>.',
    solution: 'git log --oneline --author=Ivan | wc -l',
  },
  {
    id: 'git-authors', title: 'Custom format',
    prompt: 'Print the names of everyone who committed to this branch, each name once, sorted.',
    files: [],
    hint: '<code>--format=%an</code> prints only the author name. Then <code>sort -u</code>.',
    solution: 'git log --format=%an | sort -u',
  },
  {
    id: 'git-unpushed', title: 'What is not pushed yet?',
    prompt: '<code>origin/main</code> is the server\'s copy of <code>main</code>. List the local commits on <code>main</code> that the server does not have yet.',
    files: [],
    hint: '<code>A..B</code> = commits reachable from B but not from A: <code>origin/main..main</code>.',
    solution: 'git log --oneline origin/main..main',
  },
]);

Trainer.level({
  id: 'git/branches', module: 'git', name: 'Branches & merging',
  intro: {
    title: 'Branches',
    body: `<p>A <b>branch</b> is a name that points to a commit and moves forward with each new commit. <code>HEAD</code> is the branch you are on. Branches let you work on something without disturbing <code>main</code>.</p>
      <p>This repo has <code>main</code>, <code>feature/csv-export</code> (2 new commits) and <code>fix/timeout</code> (1 commit, started earlier). <code>origin/…</code> are copies of the server's branches.</p>
      <p>Typical flow: <code>git switch -c NAME</code> → commits → <code>git switch main</code> → <code>git merge NAME</code> → <code>git push</code> → <code>git branch -d NAME</code>.</p>`,
    examples: [
      ['git branch -v', 'Branches with their latest commit.'],
      ['git log --oneline --all', 'Commits on every branch.'],
      ['git log --oneline main..fix/timeout', 'What a branch would bring.'],
    ],
  },
  cheatsheet: {
    points: [
      ['git branch', 'Local branches, <code>*</code> = current.'],
      ['git branch -a', 'Plus remote-tracking branches (<code>origin/…</code>).'],
      ['git branch -v', 'With latest commit, <code>[ahead N]</code>.'],
      ['git log --oneline main..feature/csv-export', 'What a branch adds.'],
      ['git diff --stat main feature/csv-export', 'How two branches differ.'],
      ['git branch hotfix', 'Create (stay where you are).'],
      ['git switch -c docs/readme', 'Create and switch; <code>git switch NAME</code> switch only.'],
      ['git merge feature/csv-export', 'Fast-forward when possible, else a merge commit.'],
      ['git branch -d feature/csv-export', 'Delete a merged branch (<code>-D</code> forces).'],
      ['git push -u origin docs/readme', 'Publish a new branch; afterwards plain <code>git push</code>.'],
    ],
    tips: ['Conflict: edit the marked files, <code>git add</code> them, <code>git commit</code>; or <code>git merge --abort</code>. Not simulated in this trainer.', '<code>git checkout NAME</code> / <code>-b NAME</code> = older forms of <code>git switch</code> / <code>-c</code>.'],
  },
});

Trainer.tasks('git/branches', [
  {
    id: 'git-branch', title: 'git branch: list branches',
    about: `<p><b>What:</b> a <b>branch</b> is a movable name for a line of commits. You work on a branch (say <code>feature/csv-export</code>) without touching <code>main</code>; when the work is done you <b>merge</b> it back.</p>
<pre class="flow">main:     A ── B ── C
                     ╲
feature:              D ── E</pre>
<p><b>Commands:</b> <code>git branch</code> lists (<code>*</code> = current) · <code>git branch NAME</code> creates · <code>git switch NAME</code> moves to it · <code>git branch -d NAME</code> deletes.</p>
<p><b>Remote branches:</b> <code>origin/main</code> is your copy of the server's <code>main</code>; <code>git branch -a</code> lists them too.</p>`,
    prompt: 'List the local branches. Which one are you on?',
    files: [],
    hint: '<code>git branch</code>',
    solution: 'git branch',
  },
  {
    id: 'git-branch-all', title: 'Remote branches too',
    prompt: 'List local <b>and</b> remote-tracking branches.',
    files: [],
    hint: '<code>-a</code> for all.',
    solution: 'git branch -a',
  },
  {
    id: 'git-branch-ahead', title: 'What is on that branch?',
    prompt: 'List the commits on <code>feature/csv-export</code> that are not on <code>main</code>.',
    files: [],
    hint: '<code>main..feature/csv-export</code>',
    solution: 'git log --oneline main..feature/csv-export',
  },
  {
    id: 'git-diff-branches', title: 'Compare two branches',
    prompt: 'Which files differ between <code>main</code> and <code>feature/csv-export</code>, and by how many lines?',
    files: [],
    hint: '<code>git diff --stat main feature/csv-export</code>',
    solution: 'git diff --stat main feature/csv-export',
  },
  {
    id: 'git-branch-create', title: 'Create a branch',
    prompt: 'Create a branch called <code>hotfix</code> at the current commit (stay on <code>main</code>).',
    files: [],
    hint: '<code>git branch hotfix</code>; check with <code>git branch</code>.',
    solution: 'git branch hotfix',
    check: 'git',
  },
  {
    id: 'git-switch', title: 'git switch: change branch',
    about: `<p><b>What:</b> <code>git switch BRANCH</code> moves <code>HEAD</code> to that branch and updates your files to match its latest commit. Watch the file viewer: <code>src/utils.py</code> changes.</p>
<p><b>Uncommitted edits</b> come along if the other branch doesn't touch those files. If it does, git refuses: commit or <code>git stash</code> first.</p>
<p><b>Create and switch:</b> <code>git switch -c NAME</code>. Older equivalent: <code>git checkout NAME</code> / <code>git checkout -b NAME</code>. Back to the previous branch: <code>git switch -</code>.</p>`,
    prompt: 'Switch to the branch <code>feature/csv-export</code>.',
    files: ['src/utils.py'],
    hint: '<code>git switch feature/csv-export</code>, then look at the end of <code>src/utils.py</code>.',
    solution: 'git switch feature/csv-export',
    check: 'git',
  },
  {
    id: 'git-switch-c', title: 'New branch, switched',
    prompt: 'Create a branch <code>docs/readme</code> and switch to it in one command.',
    files: [],
    hint: '<code>git switch -c docs/readme</code>',
    solution: 'git switch -c docs/readme',
    check: 'git',
  },
  {
    id: 'git-merge-ff', title: 'git merge: fast-forward',
    about: `<p><b>What:</b> <code>git merge BRANCH</code> brings the commits of BRANCH into the current branch.</p>
<p><b>Fast-forward:</b> if the current branch has no new commits of its own, git just moves its name forward. No new commit is made.</p>
<pre class="flow">before:  main ── C               after:  C ── D ── E
                  ╲ D ── E (feature)                  (main, feature)</pre>
<p><b>Real merge:</b> if both sides have new commits, git combines them in a <b>merge commit</b> with two parents. If both changed the same lines, that is a <b>conflict</b>: git marks the spots with <code>&lt;&lt;&lt;&lt;&lt;&lt;&lt;</code> / <code>&gt;&gt;&gt;&gt;&gt;&gt;&gt;</code>, you edit the file, <code>git add</code> it and <code>git commit</code> (or <code>git merge --abort</code>).</p>`,
    prompt: 'You are on <code>main</code>. Merge <code>feature/csv-export</code> into it.',
    files: ['src/utils.py'],
    hint: '<code>git merge feature/csv-export</code>; the output says <i>Fast-forward</i>.',
    solution: 'git merge feature/csv-export',
    check: 'git',
  },
  {
    id: 'git-merge-commit', title: 'A merge commit',
    prompt: '<code>fix/timeout</code> branched off before the latest commits on <code>main</code>. Merge it into <code>main</code>; git creates a merge commit.',
    files: ['config/app.conf'],
    hint: '<code>git merge fix/timeout</code>, then <code>git log --oneline -3</code> and look for <code>timeout</code> in the config.',
    solution: 'git merge fix/timeout',
    check: 'git',
  },
  {
    id: 'git-branch-delete', title: 'Clean up a merged branch',
    setup: ['git merge feature/csv-export'],
    prompt: '<code>feature/csv-export</code> is merged into <code>main</code> now. Delete the branch.',
    files: [],
    hint: '<code>git branch -d NAME</code>. <code>-d</code> refuses unmerged branches; <code>-D</code> forces.',
    solution: 'git branch -d feature/csv-export',
    check: 'git',
  },
  {
    id: 'git-push', title: 'git push: publish',
    about: `<p><b>What:</b> commits live on your machine until you <b>push</b> them to the shared server (the <b>remote</b>, usually called <code>origin</code>). <code>git pull</code> does the opposite: fetches others' commits and merges them.</p>
<p><b>How to write it:</b> <code>git push</code> on a branch that tracks <code>origin/BRANCH</code>; for a new branch <code>git push -u origin NAME</code> once.</p>
<p><b>Rejected?</b> Someone pushed first: <code>git pull</code>, then push again.</p>`,
    prompt: '<code>git status</code> says <code>main</code> is ahead of <code>origin/main</code> by 1 commit. Publish it.',
    files: [],
    hint: '<code>git push</code>, then <code>git status</code> again.',
    solution: 'git push',
    check: 'git',
  },
]);

Trainer.level({
  id: 'git/undo', module: 'git', name: 'Undoing things',
  intro: {
    title: 'Undoing things',
    body: `<p>Almost everything in git can be undone; the right command depends on <b>where</b> the mistake is: in a file, in the staging area, in a local commit, or in a pushed commit.</p>
      <p>Commits others already have must not be rewritten (<code>reset</code>, <code>--amend</code>): add a <code>revert</code> commit instead.</p>
      <p>Only uncommitted work can be lost for good (<code>git restore</code>, <code>git reset --hard</code>). When unsure, <code>git stash</code> first.</p>`,
    examples: [
      ['git restore src/app.py', 'Discard an edit.'],
      ['git reset --soft HEAD~1', 'Undo a local commit, keep its changes.'],
      ['git revert HEAD~6', 'Undo an old commit with a new one.'],
    ],
  },
  cheatsheet: {
    points: [
      ['git commit --amend -m "Add summary"', 'Replace the last commit (message and/or staged files).'],
      ['git reset --soft HEAD~1', 'Undo commit, changes stay staged.'],
      ['git reset HEAD~1', 'Undo commit, changes unstaged (<code>--mixed</code>).'],
      ['git reset --hard HEAD~1', 'Undo commit and discard all changes.'],
      ['git revert HEAD~6', 'New commit undoing an old one: safe after push.'],
      ['git stash', 'Park uncommitted changes; <code>-u</code> also untracked files.'],
      ['git stash list', 'The stack: <code>stash@{0}</code> newest.'],
      ['git switch --detach v1.0', 'Look at an old commit (needs a clean working tree).'],
      ['git switch main', 'Back to the branch.'],
      ['git stash pop', 'Re-apply and remove; <code>apply</code> keeps it.'],
    ],
    tips: ['Pushed → <code>revert</code>. Local only → <code>reset</code> / <code>--amend</code>.', 'Lost a commit after reset? <code>git reflog</code> lists where HEAD has been (real git; not in this trainer).'],
  },
});

Trainer.tasks('git/undo', [
  {
    id: 'git-amend', title: 'Fix the last commit message',
    aboutTitle: 'Undo: which command?',
    about: `<p><b>Undo toolbox</b> — pick by <i>what</i> you want to undo:</p>
<ul><li>edit in a file, not staged → <code>git restore FILE</code></li>
<li>staged by mistake → <code>git restore --staged FILE</code></li>
<li>last commit (message or forgotten file) → <code>git commit --amend</code></li>
<li>local commits, not pushed → <code>git reset</code></li>
<li>a commit already pushed → <code>git revert</code> (adds an "undo" commit)</li>
<li>park edits for later → <code>git stash</code></li></ul>
<p><b>Rule:</b> never rewrite (amend, reset) commits others already have. Use <code>revert</code> for those.</p>`,
    setup: ['git add reports/summary.txt', 'git commit -m "Add sumary"'],
    prompt: 'The last commit says <code>Add sumary</code>. Replace it with a commit with the message <code>Add summary</code>.',
    files: [],
    hint: '<code>git commit --amend -m "Add summary"</code>',
    solution: 'git commit --amend -m "Add summary"',
    check: 'git',
  },
  {
    id: 'git-reset-soft', title: 'Undo a commit, keep the work',
    aboutTitle: 'What is git reset?',
    about: `<p><b>What:</b> <code>git reset COMMIT</code> moves the current branch back to COMMIT. The commits after it disappear from the branch.</p>
<ul><li><code>--soft</code> — files and staging area stay: the changes are staged again</li>
<li><code>--mixed</code> (default) — files stay, staging area is reset: changes become unstaged</li>
<li><code>--hard</code> — files are reset too: <b>uncommitted work is lost</b></li></ul>
<p><code>git reset --hard HEAD~1</code> = throw away the last commit and all local changes.</p>`,
    setup: ['git add reports/summary.txt', 'git commit -m "WIP"'],
    prompt: 'You committed too early (<code>WIP</code>). Undo that commit but keep its changes <b>staged</b>.',
    files: [],
    hint: '<code>git reset --soft HEAD~1</code>, then <code>git status</code>.',
    solution: 'git reset --soft HEAD~1',
    check: 'git',
  },
  {
    id: 'git-reset-hard', title: 'Throw it all away',
    setup: ['git add reports/summary.txt', 'git commit -m "WIP"'],
    prompt: 'Remove the <code>WIP</code> commit <b>and</b> every uncommitted change, back to exactly how the previous commit was. Watch the file list.',
    files: [],
    hint: '<code>git reset --hard HEAD~1</code>. <code>reports/summary.txt</code> disappears (it only existed in the WIP commit) and <code>DEBUG</code> goes back to False.',
    solution: 'git reset --hard HEAD~1',
    check: 'git',
  },
  {
    id: 'git-revert', title: 'git revert: undo a pushed commit',
    about: `<p><b>What:</b> <code>git revert COMMIT</code> makes a <b>new</b> commit that does the opposite of COMMIT. History is not rewritten, so it is safe for commits that are already on the server.</p>
<p><b>Message:</b> <code>Revert "…"</code> plus the hash of the reverted commit.</p>`,
    prompt: 'The commit <code>Change admin port to 8080</code> caused the port clash. Revert it. Find it with <code>git log --oneline</code>; you can name it by hash or as <code>HEAD~N</code>.',
    files: ['config/app.conf'],
    hint: 'It is 6 commits back: <code>git revert HEAD~6</code> (or its hash). <code>admin_port</code> goes back to 9090.',
    solution: 'git revert HEAD~6',
    check: 'git',
  },
  {
    id: 'git-stash', title: 'git stash: park your changes',
    about: `<p><b>What:</b> <code>git stash</code> saves your uncommitted changes on a stack and cleans the working tree. Use it when you must switch branches or pull, but your work isn't ready to commit.</p>
<p><b>Commands:</b> <code>git stash</code> save · <code>git stash list</code> show the stack · <code>git stash pop</code> re-apply the latest and remove it · <code>git stash apply</code> re-apply and keep it · <code>git stash drop</code> delete.</p>
<p><b>Note:</b> untracked files are not stashed unless you add <code>-u</code>.</p>`,
    prompt: 'Park the <code>DEBUG</code> edit in <code>src/app.py</code> so the working tree is clean.',
    files: ['src/app.py'],
    hint: '<code>git stash</code>, then <code>git status</code>.',
    solution: 'git stash',
    check: 'git',
  },
  {
    id: 'git-stash-list', title: 'What is stashed?',
    setup: ['git stash'],
    prompt: 'A change is stashed. List the stash entries.',
    files: [],
    hint: '<code>git stash list</code>',
    solution: 'git stash list',
  },
  {
    id: 'git-stash-pop', title: 'Get it back',
    setup: ['git stash'],
    prompt: 'Bring the stashed change back into your files and remove it from the stash.',
    files: ['src/app.py'],
    hint: '<code>git stash pop</code>',
    solution: 'git stash pop',
    check: 'git',
  },
  {
    id: 'git-time-travel', title: 'Time travel',
    setup: ['git stash'],
    prompt: 'Look at the project exactly as it was at release <code>v1.0</code>: switch to that commit (not a branch: "detached HEAD").',
    files: ['src/utils.py'],
    hint: '<code>git switch --detach v1.0</code> (or <code>git checkout v1.0</code>). <code>git switch main</code> brings you back.',
    solution: 'git switch --detach v1.0',
    check: 'git',
  },
]);
