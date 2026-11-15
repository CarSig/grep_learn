// AWS: first steps (aws). Levels: intro lesson + tasks + cheat sheet.

Trainer.module({ id: 'aws-basics', category: 'aws', group: 'Start', name: 'First steps', commands: ['aws'], blurb: 'How aws commands are built: who you are, which region.' });

Trainer.level({
  id: 'aws-basics/first-steps', module: 'aws-basics', name: 'First steps',
  intro: {
    title: 'The aws command',
    body: `<p><b>aws</b> talks to Amazon Web Services from the terminal. Every command has the same shape:</p>
      <pre class="flow">aws  SERVICE  OPERATION  [--options]
aws  ec2      describe-instances  --region eu-central-1</pre>
      <p>The CLI signs each request with your <b>credentials</b> (access key + secret, in <code>~/.aws/credentials</code>) and sends it to one <b>region</b> (<code>eu-central-1</code> = Frankfurt here). The answer is <b>JSON</b>.</p>
      <p>This terminal talks to a mock account (<code>123456789012</code>): nothing real is touched. <code>reset</code> restores it.</p>`,
    examples: [
      ['aws sts get-caller-identity', 'Who am I?'],
      ['aws configure list', 'Which credentials and region.'],
      ['aws s3 ls', 'List buckets.'],
    ],
  },
  cheatsheet: {
    points: [
      ['aws --version', 'CLI version.'],
      ['aws sts get-caller-identity', 'Account, user, ARN — check this before changing anything.'],
      ['aws configure list', 'Where keys and region come from.'],
      ['aws configure get region', 'Default region.'],
      ['aws ec2 describe-instances --region us-east-1', '<code>--region</code> overrides the default: other region, other resources.'],
      ['aws iam list-users', 'Users of the account.'],
      ['aws ec2 help', 'Operations of a service.'],
    ],
    tips: ['ARN = Amazon Resource Name: <code>arn:aws:SERVICE:REGION:ACCOUNT:RESOURCE</code>.', 'Operations named <code>describe-*</code>, <code>list-*</code>, <code>get-*</code> only read.'],
  },
});

Trainer.tasks('aws-basics/first-steps', [
  {
    id: 'aws-version', title: 'Is the CLI installed?',
    prompt: 'Print the version of the aws CLI.',
    files: [],
    hint: 'Like most tools: <code>--version</code>.',
    solution: 'aws --version',
  },
  {
    id: 'aws-whoami', title: 'Who am I?',
    about: `<p><b>What:</b> <code>aws sts get-caller-identity</code> answers "which account and which user do my credentials belong to?". STS = Security Token Service.</p>
<p><b>When:</b> before anything that changes resources — a wrong profile means a wrong account.</p>
<p><b>Reading it:</b> <code>Account</code> = 12-digit account ID; <code>Arn</code> = your identity's full name.</p>`,
    prompt: 'Find out which account and user this terminal is using.',
    files: [],
    hint: 'Service <code>sts</code>, operation <code>get-caller-identity</code>.',
    solution: 'aws sts get-caller-identity',
  },
  {
    id: 'aws-configure-list', title: 'Where do the keys come from?',
    prompt: 'Show the CLI settings in use: credentials, region and where each comes from.',
    files: [],
    hint: '<code>aws configure list</code>. Plain <code>aws configure</code> asks for new keys interactively.',
    solution: 'aws configure list',
  },
  {
    id: 'aws-region', title: 'Default region',
    prompt: 'Print only the default region.',
    files: [],
    hint: '<code>aws configure get KEY</code>.',
    solution: 'aws configure get region',
  },
  {
    id: 'aws-iam-users', title: 'Users of the account',
    prompt: 'List the IAM users of the account. Who has never logged in with a password (no <code>PasswordLastUsed</code>)?',
    files: [],
    hint: 'Service <code>iam</code>, operation <code>list-users</code>.',
    solution: 'aws iam list-users',
  },
  {
    id: 'aws-other-region', title: 'Regions are separate',
    about: `<p><b>What:</b> a <b>region</b> is a separate AWS location (Frankfurt, Ireland, Virginia, …). Servers, logs and most other resources exist in exactly one.</p>
<p><b>Trap:</b> "my instances are gone!" is usually the wrong region. S3 bucket names are global, but each bucket's data also lives in one region.</p>`,
    prompt: 'List EC2 instances in <code>us-east-1</code> instead of the default region.',
    files: [],
    hint: '<code>aws ec2 describe-instances --region us-east-1</code>. Empty: everything here runs in <code>eu-central-1</code>.',
    solution: 'aws ec2 describe-instances --region us-east-1',
  },
]);
