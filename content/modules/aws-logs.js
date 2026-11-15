// AWS: CloudWatch Logs (aws logs). Levels: read logs.

Trainer.module({ id: 'aws-logs', category: 'aws', group: 'Monitoring', name: 'CloudWatch Logs', commands: ['aws'], blurb: 'Read and search the logs of services and functions.' });

Trainer.level({
  id: 'aws-logs/read', module: 'aws-logs', name: 'Read logs',
  intro: {
    title: 'CloudWatch Logs',
    body: `<p>Services and Lambda functions write their logs to CloudWatch. Logs live in <b>log groups</b> (one per service, e.g. <code>/ecs/web</code>), split into <b>streams</b> (one per container or run).</p>
      <p><code>aws logs tail GROUP</code> prints events like <code>tail</code> does. Filter on AWS's side with <code>--filter-pattern</code>, or pipe into the tools you know.</p>`,
    examples: [
      ['aws logs tail /ecs/web', 'All events.'],
      ['aws logs tail /ecs/web --filter-pattern ERROR', 'Only errors.'],
      ["aws logs tail /ecs/web --format short | awk '{print $2}' | sort | uniq -c", 'Events per level.'],
    ],
  },
  cheatsheet: {
    points: [
      ["aws logs describe-log-groups --query 'logGroups[].logGroupName' --output text", 'Group names.'],
      ['aws logs tail GROUP', 'Time, stream, message.'],
      ['--format short', 'Time and message only.'],
      ['--filter-pattern ERROR', 'Must contain ERROR.'],
      ['--filter-pattern "?ERROR ?WARN"', '<code>?</code> = either; <code>-x</code> = must not contain; <code>\'"a b"\'</code> = phrase.'],
      ['--since 1h --follow', 'Last hour, keep printing (real life; printed once here).'],
      ['aws logs tail GROUP | grep -c ERROR', 'Count with grep.'],
    ],
    tips: ['Filter patterns are case-sensitive.'],
  },
});

Trainer.tasks('aws-logs/read', [
  {
    id: 'logs-groups', title: 'Which log groups?',
    prompt: 'Print the names of all log groups, as text.',
    files: [],
    hint: "<code>aws logs describe-log-groups --query 'logGroups[].logGroupName' --output text</code>.",
    solution: "aws logs describe-log-groups --query 'logGroups[].logGroupName' --output text",
  },
  {
    id: 'logs-tail', title: 'Read a log group',
    prompt: 'Print the events of the <code>/ecs/web</code> log group.',
    files: [],
    hint: '<code>aws logs tail /ecs/web</code>.',
    solution: 'aws logs tail /ecs/web',
  },
  {
    id: 'logs-short', title: 'Short format',
    prompt: 'Same events, without the stream name.',
    files: [],
    hint: '<code>--format short</code>.',
    solution: 'aws logs tail /ecs/web --format short',
  },
  {
    id: 'logs-filter', title: 'Only errors',
    prompt: 'Only the <code>ERROR</code> events of <code>/ecs/web</code>, filtered by AWS.',
    files: [],
    hint: '<code>--filter-pattern ERROR</code>.',
    solution: 'aws logs tail /ecs/web --filter-pattern ERROR',
  },
  {
    id: 'logs-or', title: 'Errors or warnings',
    prompt: 'Events of <code>/ecs/web</code> that contain <code>ERROR</code> <b>or</b> <code>WARN</code>.',
    files: [],
    hint: '<code>--filter-pattern "?ERROR ?WARN"</code> — quoted, it is one argument.',
    solution: 'aws logs tail /ecs/web --filter-pattern "?ERROR ?WARN"',
  },
  {
    id: 'logs-count', title: 'Count errors',
    prompt: 'How many <code>ERROR</code> events are in <code>/ecs/web</code>? Use grep.',
    files: [],
    hint: '<code>| grep -c ERROR</code>.',
    solution: 'aws logs tail /ecs/web | grep -c ERROR',
  },
  {
    id: 'logs-levels', title: 'Events per level',
    prompt: 'Count the events of <code>/ecs/web</code> per level (INFO, WARN, ERROR).',
    files: [],
    hint: 'In <code>--format short</code> the level is column 2: <code>awk \'{print $2}\' | sort | uniq -c</code>.',
    solution: "aws logs tail /ecs/web --format short | awk '{print $2}' | sort | uniq -c",
  },
  {
    id: 'logs-lambda', title: 'Why did the function fail?',
    prompt: 'The <code>resize-image</code> Lambda function failed once. Find the event that says why (its log group is <code>/aws/lambda/resize-image</code>).',
    files: [],
    hint: '<code>aws logs tail /aws/lambda/resize-image --filter-pattern ERROR</code>.',
    solution: 'aws logs tail /aws/lambda/resize-image --filter-pattern ERROR',
  },
]);
