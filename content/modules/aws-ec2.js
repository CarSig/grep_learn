// AWS: EC2 (aws ec2). Levels: look, start / stop.

Trainer.module({ id: 'aws-ec2', category: 'aws', group: 'Compute', name: 'EC2', commands: ['aws'], blurb: 'Virtual servers: find them, filter them, start and stop them.' });

Trainer.level({
  id: 'aws-ec2/look', module: 'aws-ec2', name: 'Find instances',
  intro: {
    title: 'EC2 instances',
    body: `<p>An <b>instance</b> is a virtual server. Each has an ID (<code>i-0a1f…</code>), a type (<code>t3.small</code> = size), a state (<code>running</code>, <code>stopped</code>, …), IPs and <b>tags</b> — your own labels like <code>Name=web-1</code>, <code>env=prod</code>.</p>
      <p><code>aws ec2 describe-instances</code> returns them grouped in <b>reservations</b> (one per launch): <code>Reservations[] → Instances[]</code>.</p>
      <p><code>--filters</code> asks AWS to return only matching instances.</p>`,
    examples: [
      ['aws ec2 describe-instances', 'Everything.'],
      ['aws ec2 describe-instances --filters Name=instance-state-name,Values=stopped', 'Only stopped.'],
      ['aws ec2 describe-instances | grep InstanceId', 'Quick and dirty: just the ID lines.'],
    ],
  },
  cheatsheet: {
    points: [
      ['aws ec2 describe-instances', 'All instances of the region.'],
      ['--instance-ids i-… i-…', 'Only these.'],
      ['--filters Name=instance-state-name,Values=running', 'By state.'],
      ['--filters Name=tag:env,Values=prod', 'By tag value; <code>Values=web-*</code> wildcards work.'],
      ['--filters A B', 'Several filters: all must match. Several values: any may match.'],
      ['… | grep -E "InstanceId|\\"Name\\""', 'Grep JSON in a hurry — <code>--query</code> (next module) is the proper way.'],
    ],
    tips: ['Filter names: <code>instance-state-name instance-type availability-zone tag:KEY tag-key instance-id private-ip-address</code>.'],
  },
});

Trainer.tasks('aws-ec2/look', [
  {
    id: 'ec2-describe', title: 'All instances',
    prompt: 'List all EC2 instances. Find the <code>InstanceId</code>, <code>State</code> and <code>Tags</code> of the first one.',
    files: [],
    hint: '<code>aws ec2 describe-instances</code>.',
    solution: 'aws ec2 describe-instances',
  },
  {
    id: 'ec2-one', title: 'One instance',
    prompt: 'Show only instance <code>i-0c3d5e7a9b8c60033</code>. What is its type? Does it have a public IP?',
    files: [],
    hint: '<code>--instance-ids ID</code>.',
    solution: 'aws ec2 describe-instances --instance-ids i-0c3d5e7a9b8c60033',
  },
  {
    id: 'ec2-ids-grep', title: 'Just the IDs (grep)',
    prompt: 'Show only the lines with an instance ID.',
    files: [],
    hint: 'Pipe into <code>grep InstanceId</code>.',
    solution: 'aws ec2 describe-instances | grep InstanceId',
  },
  {
    id: 'ec2-filter-state', title: 'Stopped instances',
    prompt: 'List only the <b>stopped</b> instances, filtered by AWS (not by grep).',
    files: [],
    hint: '<code>--filters Name=instance-state-name,Values=stopped</code>.',
    solution: 'aws ec2 describe-instances --filters Name=instance-state-name,Values=stopped',
  },
  {
    id: 'ec2-filter-tag', title: 'By tag',
    prompt: 'List the instances tagged <code>team=data</code>.',
    files: [],
    hint: 'Tag filters: <code>Name=tag:KEY,Values=VALUE</code>.',
    solution: 'aws ec2 describe-instances --filters Name=tag:team,Values=data',
  },
  {
    id: 'ec2-filter-two', title: 'Two filters',
    prompt: 'List the instances that are <code>env=prod</code> <b>and</b> in availability zone <code>eu-central-1a</code>.',
    files: [],
    hint: 'Give <code>--filters</code> two filters, separated by a space: all must match.',
    solution: 'aws ec2 describe-instances --filters Name=tag:env,Values=prod Name=availability-zone,Values=eu-central-1a',
  },
]);

Trainer.level({
  id: 'aws-ec2/state', module: 'aws-ec2', name: 'Start and stop',
  intro: {
    title: 'Changing instance state',
    body: `<p><code>start-instances</code>, <code>stop-instances</code> and <code>terminate-instances</code> take <code>--instance-ids</code>. The answer shows <code>PreviousState</code> and <code>CurrentState</code> (e.g. <code>stopping</code>: on its way).</p>
      <p><b>stop</b> keeps the disk, <b>terminate</b> deletes the instance for good. <code>--dry-run</code> only checks you are allowed to.</p>`,
    examples: [
      ['aws ec2 start-instances --instance-ids i-0d4c6b8a7e9f70044', 'Start worker-1.'],
      ['aws ec2 stop-instances --instance-ids i-0e5b7a9c8d1e80055 --dry-run', 'Would it work?'],
    ],
  },
  cheatsheet: {
    points: [
      ['aws ec2 start-instances --instance-ids ID…', 'Start.'],
      ['aws ec2 stop-instances --instance-ids ID…', 'Stop (disk kept).'],
      ['aws ec2 terminate-instances --instance-ids ID…', 'Delete for good.'],
      ['--dry-run', 'Answers <code>DryRunOperation</code> if it would have worked; changes nothing.'],
    ],
    tips: ['Type <code>reset</code> to restore the account.'],
  },
});

Trainer.tasks('aws-ec2/state', [
  {
    id: 'ec2-start', title: 'Start a server',
    prompt: 'Start the stopped <code>worker-1</code> instance. Find its ID first.',
    files: [],
    hint: 'ID: <code>aws ec2 describe-instances --filters Name=tag:Name,Values=worker-1 | grep InstanceId</code>. Then <code>aws ec2 start-instances --instance-ids ID</code>.',
    solution: 'aws ec2 start-instances --instance-ids i-0d4c6b8a7e9f70044',
    check: 'aws',
  },
  {
    id: 'ec2-stop', title: 'Stop a server',
    prompt: 'Stop the <code>bastion</code> instance. Try it with <code>--dry-run</code> first.',
    files: [],
    hint: '<code>aws ec2 stop-instances --instance-ids ID</code>.',
    solution: 'aws ec2 stop-instances --instance-ids i-0e5b7a9c8d1e80055',
    check: 'aws',
  },
  {
    id: 'ec2-terminate', title: 'Delete an old server',
    prompt: 'Terminate the old <code>test-old</code> instance (env=dev).',
    files: [],
    hint: '<code>terminate-instances</code>. Afterwards it still shows as <code>terminated</code> for a while.',
    solution: 'aws ec2 terminate-instances --instance-ids i-0f6a8b1c2d3e90066',
    check: 'aws',
  },
]);
