// AWS: S3 (aws s3). Levels: browse, change.

Trainer.module({ id: 'aws-s3', category: 'aws', group: 'Storage', name: 'S3', commands: ['aws'], blurb: 'Buckets and objects: list, upload, download, sync, delete.' });

Trainer.level({
  id: 'aws-s3/browse', module: 'aws-s3', name: 'Browse',
  intro: {
    title: 'S3: buckets and objects',
    body: `<p><b>S3</b> stores files ("<b>objects</b>") in <b>buckets</b>. An object has a <b>key</b> like <code>logs/2026/10/31/app.log</code>. There are no real folders: <code>logs/</code> is just a common key <b>prefix</b>, shown as <code>PRE</code>.</p>
      <p>Addresses look like <code>s3://BUCKET/KEY</code>. <code>aws s3 …</code> commands work like <code>ls</code> / <code>cp</code> / <code>rm</code>.</p>`,
    examples: [
      ['aws s3 ls', 'All buckets.'],
      ['aws s3 ls s3://acme-app-logs/logs/2026/10/31/', 'One "folder".'],
      ['aws s3 ls s3://acme-backups --recursive --human-readable', 'Everything, readable sizes.'],
    ],
  },
  cheatsheet: {
    points: [
      ['aws s3 ls', 'Buckets.'],
      ['aws s3 ls s3://BUCKET/PREFIX/', 'One level: <code>PRE</code> = sub-prefix. Keep the trailing <code>/</code> to list inside.'],
      ['aws s3 ls s3://BUCKET --recursive', 'Every object, full keys.'],
      ['--human-readable --summarize', 'KiB / MiB, plus count and total.'],
      ['aws s3 ls s3://acme-backups --recursive | sort -nk 3 | tail -n 1', 'Column 3 is the size: biggest object.'],
    ],
    tips: ['Without the trailing slash, <code>s3://b/logs</code> lists the prefix itself (<code>PRE logs/</code>).'],
  },
});

Trainer.tasks('aws-s3/browse', [
  {
    id: 's3-ls-buckets', title: 'List buckets',
    prompt: 'List all S3 buckets of the account.',
    files: [],
    hint: '<code>aws s3 ls</code> with no address.',
    solution: 'aws s3 ls',
  },
  {
    id: 's3-ls-bucket', title: 'Inside a bucket',
    prompt: 'List the top level of the bucket <code>acme-app-logs</code>.',
    files: [],
    hint: '<code>aws s3 ls s3://acme-app-logs</code>. <code>PRE</code> lines are prefixes ("folders").',
    solution: 'aws s3 ls s3://acme-app-logs',
  },
  {
    id: 's3-ls-prefix', title: 'One "folder"',
    prompt: 'List the log files of 31 October 2026 in <code>acme-app-logs</code> (they are under <code>logs/2026/10/31/</code>).',
    files: [],
    hint: '<code>aws s3 ls s3://acme-app-logs/logs/2026/10/31/</code> — with the trailing slash.',
    solution: 'aws s3 ls s3://acme-app-logs/logs/2026/10/31/',
  },
  {
    id: 's3-ls-recursive', title: 'Everything at once',
    prompt: 'List <b>every</b> object in <code>acme-app-logs</code> with its full key.',
    files: [],
    hint: '<code>--recursive</code>.',
    solution: 'aws s3 ls s3://acme-app-logs --recursive',
  },
  {
    id: 's3-human', title: 'Readable sizes',
    prompt: 'List the database backups (<code>s3://acme-backups/db/</code>) with sizes in MiB instead of bytes.',
    files: [],
    hint: '<code>--human-readable</code>.',
    solution: 'aws s3 ls s3://acme-backups/db/ --human-readable',
  },
  {
    id: 's3-summarize', title: 'How big is a bucket?',
    prompt: 'Show every object in <code>acme-backups</code>, readable sizes, and at the end the object count and total size.',
    files: [],
    hint: '<code>--recursive --human-readable --summarize</code>.',
    solution: 'aws s3 ls s3://acme-backups --recursive --human-readable --summarize',
  },
  {
    id: 's3-grep', title: 'Only the dumps',
    prompt: 'From all objects in <code>acme-backups</code>, show only the <code>.sql.gz</code> files.',
    files: [],
    hint: 'Pipe <code>aws s3 ls … --recursive</code> into <code>grep "\\.sql\\.gz$"</code>.',
    solution: 'aws s3 ls s3://acme-backups --recursive | grep "\\.sql\\.gz$"',
  },
  {
    id: 's3-biggest', title: 'Biggest object',
    prompt: 'Find the single biggest object in <code>acme-backups</code>.',
    files: [],
    hint: 'Size is column 3: <code>sort -nk 3</code>, then <code>tail -n 1</code>.',
    solution: 'aws s3 ls s3://acme-backups --recursive | sort -nk 3 | tail -n 1',
  },
]);

Trainer.level({
  id: 'aws-s3/change', module: 'aws-s3', name: 'Upload, download, delete',
  intro: {
    title: 'Copying to and from S3',
    body: `<p><code>aws s3 cp SOURCE DEST</code>: one side local, the other <code>s3://…</code> (or both S3). The direction decides: <b>upload</b>, <b>download</b> or <b>copy</b>.</p>
      <p><code>--recursive</code> copies a whole directory / prefix. <code>sync</code> copies only what is new or changed. <code>rm</code> deletes — S3 has no trash.</p>
      <p>Tasks here are checked by the state of the account (and of the local files after a download).</p>`,
    examples: [
      ['aws s3 cp notes/todo.txt s3://acme-tmp-uploads/', 'Upload.'],
      ['aws s3 cp s3://acme-app-logs/logs/2026/10/31/error.log .', 'Download into the current directory.'],
      ['aws s3 sync reports s3://acme-backups/reports --dryrun', 'What would sync copy?'],
    ],
  },
  cheatsheet: {
    points: [
      ['aws s3 cp FILE s3://BUCKET/', 'Upload; trailing <code>/</code> keeps the file name.'],
      ['aws s3 cp s3://BUCKET/KEY .', 'Download.'],
      ['aws s3 cp DIR s3://BUCKET/PREFIX --recursive', 'A whole directory.'],
      ['--exclude "*" --include "*.csv"', 'Filters, in order; the last matching rule wins.'],
      ['aws s3 sync DIR s3://BUCKET/PREFIX', 'Only new / changed files. <code>--delete</code> also removes extra ones.'],
      ['aws s3 mv SRC DST', 'Copy, then delete the source.'],
      ['aws s3 rm s3://BUCKET/PREFIX/ --recursive', 'Delete a prefix.'],
      ['aws s3 mb s3://NAME · aws s3 rb s3://NAME', 'Make / remove a bucket (rb only if empty, or <code>--force</code>).'],
      ['--dryrun', 'Print what would happen, change nothing. Use it before every <code>rm --recursive</code> and <code>sync --delete</code>.'],
    ],
    tips: ['Type <code>reset</code> to restore the account.', '<code>aws s3 presign s3://BUCKET/KEY</code> makes a temporary download link.'],
  },
});

Trainer.tasks('aws-s3/change', [
  {
    id: 's3-download', title: 'Download a file',
    prompt: 'Download <code>s3://acme-app-logs/logs/2026/10/31/error.log</code> into the current directory, then look at it with <code>cat</code>.',
    files: [],
    hint: '<code>aws s3 cp s3://… .</code> — the dot is the destination.',
    solution: 'aws s3 cp s3://acme-app-logs/logs/2026/10/31/error.log .',
    check: 'aws',
  },
  {
    id: 's3-upload', title: 'Upload a file',
    prompt: 'Upload <code>notes/todo.txt</code> into the bucket <code>acme-tmp-uploads</code>, keeping its name.',
    files: ['notes/todo.txt'],
    hint: '<code>aws s3 cp notes/todo.txt s3://acme-tmp-uploads/</code> — the trailing <code>/</code> means "into".',
    solution: 'aws s3 cp notes/todo.txt s3://acme-tmp-uploads/',
    check: 'aws',
  },
  {
    id: 's3-upload-recursive', title: 'Upload a directory',
    prompt: 'Upload the whole <code>reports</code> directory to <code>s3://acme-backups/reports/</code>.',
    files: ['reports/summary.txt'],
    hint: '<code>aws s3 cp reports s3://acme-backups/reports --recursive</code>.',
    solution: 'aws s3 cp reports s3://acme-backups/reports --recursive',
    check: 'aws',
  },
  {
    id: 's3-filter', title: 'Only some files',
    prompt: 'Upload only the <code>.csv</code> files of <code>reports</code> to <code>s3://acme-backups/csv/</code>.',
    files: ['reports/2026-10.csv'],
    hint: 'Exclude everything, then include CSVs: <code>--recursive --exclude "*" --include "*.csv"</code>. Quote the globs so the shell leaves them alone.',
    solution: 'aws s3 cp reports s3://acme-backups/csv --recursive --exclude "*" --include "*.csv"',
    check: 'aws',
  },
  {
    id: 's3-sync', title: 'Sync: only what is missing',
    about: `<p><b>What:</b> <code>aws s3 sync SRC DST</code> compares both sides and copies only files that are missing or have a different size. Run it again and it copies nothing.</p>
<p><b>When:</b> backups and deploys (<code>aws s3 sync build/ s3://my-site</code>).</p>
<p><b>Careful:</b> <code>--delete</code> also removes destination files that no longer exist at the source. Try <code>--dryrun</code> first.</p>`,
    prompt: 'One report is already backed up. Sync <code>reports</code> to <code>s3://acme-backups/reports</code> so the rest follows — try <code>--dryrun</code> first.',
    files: ['reports/2026-08.csv'],
    setup: ['aws s3 cp reports/2026-08.csv s3://acme-backups/reports/2026-08.csv'],
    hint: '<code>aws s3 sync reports s3://acme-backups/reports</code>. 2026-08.csv is skipped: same size on both sides.',
    solution: 'aws s3 sync reports s3://acme-backups/reports',
    check: 'aws',
  },
  {
    id: 's3-rm', title: 'Delete a day of logs',
    prompt: 'Delete everything under <code>s3://acme-app-logs/logs/2026/10/29/</code>. Check with <code>--dryrun</code> first.',
    files: [],
    hint: '<code>aws s3 rm s3://acme-app-logs/logs/2026/10/29/ --recursive</code>.',
    solution: 'aws s3 rm s3://acme-app-logs/logs/2026/10/29/ --recursive',
    check: 'aws',
  },
  {
    id: 's3-mv', title: 'Move between buckets',
    prompt: 'Move <code>archive/2025-logs.tar.gz</code> from <code>acme-app-logs</code> to <code>s3://acme-backups/archive/</code>.',
    files: [],
    hint: '<code>aws s3 mv SOURCE DEST</code> = cp + delete.',
    solution: 'aws s3 mv s3://acme-app-logs/archive/2025-logs.tar.gz s3://acme-backups/archive/',
    check: 'aws',
  },
  {
    id: 's3-mb', title: 'New bucket',
    prompt: 'Create a bucket named <code>acme-reports</code>.',
    files: [],
    hint: '<code>mb</code> = make bucket.',
    solution: 'aws s3 mb s3://acme-reports',
    check: 'aws',
  },
  {
    id: 's3-rb', title: 'Remove a bucket',
    prompt: 'Remove the empty bucket <code>acme-tmp-uploads</code>. Then try the same on <code>acme-website</code> and read the error.',
    files: [],
    hint: '<code>rb</code> = remove bucket; it refuses non-empty buckets unless <code>--force</code>.',
    solution: 'aws s3 rb s3://acme-tmp-uploads',
    check: 'aws',
  },
]);
