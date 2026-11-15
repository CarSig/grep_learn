// AWS: --query and --output (aws). Levels: pick fields, filter and combine.

Trainer.module({ id: 'aws-query', category: 'aws', group: 'Output', name: '--query & --output', commands: ['aws'], blurb: 'Pick exactly the fields you need, in a format grep and xargs understand.' });

Trainer.level({
  id: 'aws-query/pick', module: 'aws-query', name: 'Pick fields',
  intro: {
    title: 'JMESPath: --query',
    body: `<p><code>--query</code> picks parts of the JSON answer with a small language, <b>JMESPath</b>:</p>
      <pre class="flow">Account                          a field
State.Name                       a field inside a field
Reservations[].Instances[]       every element of a list, flattened
Reservations[].Instances[].InstanceId
[InstanceId, State.Name]         several fields → a row</pre>
      <p><code>--output text</code> prints tab-separated values: perfect for <code>grep</code>, <code>awk</code>, <code>wc</code>, <code>xargs</code>. <code>--output table</code> is for humans.</p>
      <p>Put the query in <b>single quotes</b>: <code>[ ] ? *</code> mean something to the shell too.</p>`,
    examples: [
      ['aws sts get-caller-identity --query Account --output text', 'Just the account ID.'],
      ["aws ec2 describe-instances --query 'Reservations[].Instances[].InstanceId' --output text", 'All IDs on one line.'],
    ],
  },
  cheatsheet: {
    points: [
      ['--query Account', 'One field.'],
      ["--query 'Reservations[].Instances[].InstanceId'", '<code>[]</code> walks lists and flattens.'],
      ["--query 'Reservations[].Instances[].[InstanceId,State.Name]'", 'Several fields per item → rows.'],
      ["--query 'Reservations[].Instances[].{ID:InstanceId,State:State.Name}'", 'Named fields → objects (headers in <code>table</code>).'],
      ['--output text', 'Tabs and newlines, no quotes.'],
      ['--output table', 'Boxes for humans.'],
      ["--query 'length(Reservations[].Instances[])'", 'Count.'],
    ],
    tips: ['A list of plain values prints on <b>one</b> line in <code>text</code>: count with <code>wc -w</code>, not <code>wc -l</code>.'],
  },
});

Trainer.tasks('aws-query/pick', [
  {
    id: 'q-field', title: 'One field',
    prompt: 'From <code>aws sts get-caller-identity</code>, print only the <code>Arn</code>.',
    files: [],
    hint: '<code>--query Arn</code>. Note the quotes in the output: it is still JSON.',
    solution: 'aws sts get-caller-identity --query Arn',
  },
  {
    id: 'q-text', title: 'Without quotes',
    prompt: 'Same, but plain text — no JSON quotes.',
    files: [],
    hint: 'Add <code>--output text</code>.',
    solution: 'aws sts get-caller-identity --query Arn --output text',
  },
  {
    id: 'q-ids', title: 'All instance IDs',
    prompt: 'Print the IDs of all instances as a JSON list.',
    files: [],
    hint: "<code>--query 'Reservations[].Instances[].InstanceId'</code>.",
    solution: "aws ec2 describe-instances --query 'Reservations[].Instances[].InstanceId'",
  },
  {
    id: 'q-ids-text', title: 'IDs as text',
    prompt: 'Same IDs, as plain text.',
    files: [],
    hint: 'Add <code>--output text</code>: one line, tab-separated.',
    solution: "aws ec2 describe-instances --query 'Reservations[].Instances[].InstanceId' --output text",
  },
  {
    id: 'q-count', title: 'How many instances?',
    prompt: 'Count the instances. Two ways: pipe the text IDs into <code>wc</code>, or ask JMESPath for the <code>length()</code>.',
    files: [],
    hint: "<code>--query 'length(Reservations[].Instances[])'</code>. With wc: the IDs are on one line, so <code>wc -w</code>.",
    solution: "aws ec2 describe-instances --query 'length(Reservations[].Instances[])'",
  },
  {
    id: 'q-columns', title: 'A small report',
    prompt: 'One line per instance: ID, type and state, as text.',
    files: [],
    hint: "Multiselect list: <code>--query 'Reservations[].Instances[].[InstanceId,InstanceType,State.Name]' --output text</code>.",
    solution: "aws ec2 describe-instances --query 'Reservations[].Instances[].[InstanceId,InstanceType,State.Name]' --output text",
  },
  {
    id: 'q-table', title: 'A table for humans',
    prompt: 'Same three fields, with headers <code>ID</code>, <code>Type</code>, <code>State</code>, as a table.',
    files: [],
    hint: "Named fields: <code>{ID:InstanceId,Type:InstanceType,State:State.Name}</code>, then <code>--output table</code>.",
    solution: "aws ec2 describe-instances --query 'Reservations[].Instances[].{ID:InstanceId,Type:InstanceType,State:State.Name}' --output table",
  },
  {
    id: 'q-buckets', title: 'Bucket names',
    prompt: 'Print only the bucket names, as text. Use <code>s3api list-buckets</code> (the JSON version of <code>s3 ls</code>).',
    files: [],
    hint: "<code>--query 'Buckets[].Name' --output text</code>.",
    solution: "aws s3api list-buckets --query 'Buckets[].Name' --output text",
  },
]);

Trainer.level({
  id: 'aws-query/filter', module: 'aws-query', name: 'Filter and combine',
  intro: {
    title: 'Filters in --query',
    body: `<p><code>[?CONDITION]</code> keeps only the list elements where the condition holds:</p>
      <pre class="flow">Instances[?State.Name=='running']        text in 'single quotes'
Contents[?Size > \`50000\`]               numbers in \`backticks\`
Tags[?Key=='Name'].Value | [0]          the Name tag; | [0] = first of the result</pre>
      <p>Then hand the result to other commands: <code>--output text | xargs aws ec2 stop-instances --instance-ids</code>.</p>
      <p>Inside a single-quoted query, write the text literals with <code>'…'</code> by switching the outer quotes to double: <code>--query "…[?State.Name=='running']…"</code>.</p>`,
    examples: [
      ["aws ec2 describe-instances --query \"Reservations[].Instances[?State.Name=='running'][].InstanceId\" --output text", 'Running IDs.'],
      ["aws s3api list-objects-v2 --bucket acme-app-logs --query 'Contents[?Size > `50000`].Key'", 'Big objects.'],
    ],
  },
  cheatsheet: {
    points: [
      ["[?State.Name=='running']", 'Filter by text.'],
      ['[?Size > `50000`]', 'Filter by number.'],
      ["[?starts_with(Key, 'logs/')]", 'Functions: <code>starts_with contains length sort_by max_by join</code>.'],
      ["Tags[?Key=='Name'].Value | [0]", 'The value of one tag.'],
      ["sort_by(Contents, &LastModified)[-1].Key", 'Newest object; <code>[-1]</code> = last.'],
      ['… --output text | xargs aws ec2 stop-instances --instance-ids', 'Act on the result.'],
    ],
    tips: ['<code>Instances[?…]</code> inside <code>Reservations[]</code> gives one list per reservation: add <code>[]</code> after the filter to flatten.', '<code>--filters</code> filters on AWS\'s side (less data), <code>--query</code> on yours (more flexible).'],
  },
});

Trainer.tasks('aws-query/filter', [
  {
    id: 'q-running', title: 'Running instances',
    prompt: 'Print the IDs of the <b>running</b> instances, as text, filtering with <code>--query</code>.',
    files: [],
    hint: "<code>--query \"Reservations[].Instances[?State.Name=='running'][].InstanceId\"</code>. The <code>[]</code> after the filter flattens.",
    solution: "aws ec2 describe-instances --query \"Reservations[].Instances[?State.Name=='running'][].InstanceId\" --output text",
  },
  {
    id: 'q-name-tag', title: 'ID and Name',
    prompt: 'One line per instance: its ID and the value of its <code>Name</code> tag.',
    files: [],
    hint: "<code>[InstanceId, Tags[?Key=='Name'].Value | [0]]</code> inside <code>Reservations[].Instances[]</code>; outer double quotes.",
    solution: "aws ec2 describe-instances --query \"Reservations[].Instances[].[InstanceId, Tags[?Key=='Name'].Value | [0]]\" --output text",
  },
  {
    id: 'q-big-objects', title: 'Big objects',
    prompt: 'Keys of the objects in <code>acme-app-logs</code> larger than 50000 bytes, as text.',
    files: [],
    hint: "<code>aws s3api list-objects-v2 --bucket acme-app-logs --query 'Contents[?Size > `50000`].Key' --output text</code>.",
    solution: "aws s3api list-objects-v2 --bucket acme-app-logs --query 'Contents[?Size > `50000`].Key' --output text",
  },
  {
    id: 'q-newest', title: 'Newest backup',
    prompt: 'Print the key of the newest object in <code>acme-backups</code>.',
    files: [],
    hint: "<code>sort_by(Contents, &LastModified)[-1].Key</code>.",
    solution: "aws s3api list-objects-v2 --bucket acme-backups --query 'sort_by(Contents, &LastModified)[-1].Key' --output text",
  },
  {
    id: 'q-prefix', title: 'Keys under a prefix',
    prompt: 'Keys in <code>acme-app-logs</code> that start with <code>logs/2026/10/31/</code> — use a JMESPath function, not <code>--prefix</code>.',
    files: [],
    hint: "<code>Contents[?starts_with(Key, 'logs/2026/10/31/')].Key</code>; outer double quotes.",
    solution: "aws s3api list-objects-v2 --bucket acme-app-logs --query \"Contents[?starts_with(Key, 'logs/2026/10/31/')].Key\" --output text",
  },
  {
    id: 'q-xargs-stop', title: 'Stop every web server',
    prompt: 'Stop all <b>running</b> instances tagged <code>team=web</code> in one pipeline, without typing any ID.',
    files: [],
    hint: 'Find them: <code>--filters Name=tag:team,Values=web Name=instance-state-name,Values=running --query \'Reservations[].Instances[].InstanceId\' --output text</code>. Then <code>| xargs aws ec2 stop-instances --instance-ids</code>.',
    solution: "aws ec2 describe-instances --filters Name=tag:team,Values=web Name=instance-state-name,Values=running --query 'Reservations[].Instances[].InstanceId' --output text | xargs aws ec2 stop-instances --instance-ids",
    check: 'aws',
  },
]);
