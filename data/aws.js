// Mock AWS account for the `aws` command: S3 buckets, EC2 instances, IAM users, CloudWatch log groups.
// Fresh copy on every task open or `reset`. Region of everything regional: eu-central-1.
// S3 object: {key, size, date, body?}; body = text that `aws s3 cp` downloads (else a placeholder).
window.MOCK_AWS = {
  account: '123456789012',
  user: 'lovro',
  userId: 'AIDA4XKZT5LOVRO7QXA',
  region: 'eu-central-1',
  buckets: [
    { name: 'acme-app-logs', created: '2024-03-02 09:14:11', objects: [
      { key: 'archive/2025-logs.tar.gz', size: 7340032, date: '2026-01-02 03:00:00' },
      { key: 'logs/2026/10/29/app.log', size: 48213, date: '2026-10-29 23:59:02' },
      { key: 'logs/2026/10/30/app.log', size: 51877, date: '2026-10-30 23:59:04' },
      { key: 'logs/2026/10/31/app.log', size: 12940, date: '2026-10-31 08:00:12' },
      { key: 'logs/2026/10/31/error.log', size: 214, date: '2026-10-31 08:00:12',
        body: '2026-10-31 07:58:41 ERROR [db] connection refused 10.0.2.21:5432\n2026-10-31 07:59:02 ERROR [web] upstream timeout /api/orders\n2026-10-31 07:59:40 ERROR [db] connection refused 10.0.2.21:5432\n' },
    ] },
    { name: 'acme-backups', created: '2024-05-19 17:40:02', objects: [
      { key: 'config/app.conf', size: 412, date: '2026-09-01 10:15:00' },
      { key: 'db/2026-10-29.sql.gz', size: 98234112, date: '2026-10-29 02:00:31' },
      { key: 'db/2026-10-30.sql.gz', size: 98511233, date: '2026-10-30 02:00:29' },
      { key: 'db/2026-10-31.sql.gz', size: 99102741, date: '2026-10-31 02:00:33' },
    ] },
    { name: 'acme-tmp-uploads', created: '2026-10-20 14:02:55', objects: [] },
    { name: 'acme-website', created: '2025-01-10 12:00:00', objects: [
      { key: 'css/site.css', size: 4120, date: '2026-10-12 16:40:03' },
      { key: 'img/logo.png', size: 23891, date: '2025-01-10 12:01:40' },
      { key: 'index.html', size: 1834, date: '2026-10-12 16:40:02' },
    ] },
  ],
  // reservation = one launch; tags: Name, env, team.
  instances: [
    { res: 'r-0a11', id: 'i-0a1f3c9e2b7d40011', type: 't3.small', state: 'running', az: 'eu-central-1a', ip: '10.0.1.11', pub: '3.120.45.10', launch: '2026-09-14T08:12:44+00:00', ami: 'ami-0c55b159cbfafe1f0', tags: { Name: 'web-1', env: 'prod', team: 'web' } },
    { res: 'r-0a11', id: 'i-0b2e4d8f1c6a50022', type: 't3.small', state: 'running', az: 'eu-central-1b', ip: '10.0.1.12', pub: '3.120.45.11', launch: '2026-09-14T08:12:44+00:00', ami: 'ami-0c55b159cbfafe1f0', tags: { Name: 'web-2', env: 'prod', team: 'web' } },
    { res: 'r-0c33', id: 'i-0c3d5e7a9b8c60033', type: 'r6g.large', state: 'running', az: 'eu-central-1a', ip: '10.0.2.21', launch: '2025-11-03T10:30:00+00:00', ami: 'ami-0f3a2b1c4d5e6f708', tags: { Name: 'db-1', env: 'prod', team: 'data' } },
    { res: 'r-0d44', id: 'i-0d4c6b8a7e9f70044', type: 'c6i.xlarge', state: 'stopped', az: 'eu-central-1b', ip: '10.0.3.31', launch: '2026-10-28T19:05:12+00:00', ami: 'ami-0c55b159cbfafe1f0', tags: { Name: 'worker-1', env: 'staging', team: 'data' } },
    { res: 'r-0e55', id: 'i-0e5b7a9c8d1e80055', type: 't3.micro', state: 'running', az: 'eu-central-1a', ip: '10.0.0.5', pub: '18.194.22.7', launch: '2025-06-21T07:45:09+00:00', ami: 'ami-0a1b2c3d4e5f60718', tags: { Name: 'bastion', env: 'prod', team: 'ops' } },
    { res: 'r-0f66', id: 'i-0f6a8b1c2d3e90066', type: 't2.micro', state: 'stopped', az: 'eu-central-1c', ip: '10.0.9.9', launch: '2024-02-01T12:00:00+00:00', ami: 'ami-0a1b2c3d4e5f60718', tags: { Name: 'test-old', env: 'dev', team: 'web' } },
  ],
  users: [
    { name: 'ana', id: 'AIDA4XKZT5ANA2B3C4D', created: '2024-03-01T09:00:00+00:00', lastUsed: '2026-10-30T16:22:10+00:00' },
    { name: 'ci-deploy', id: 'AIDA4XKZT5CIDEPLOY1', created: '2024-06-12T11:30:00+00:00' },
    { name: 'ivan', id: 'AIDA4XKZT5IVAN5E6F7', created: '2024-03-01T09:05:00+00:00', lastUsed: '2026-10-31T07:41:55+00:00' },
    { name: 'lovro', id: 'AIDA4XKZT5LOVRO7QXA', created: '2025-02-17T08:10:00+00:00', lastUsed: '2026-10-31T08:02:03+00:00' },
    { name: 'mila', id: 'AIDA4XKZT5MILA8G9H0', created: '2024-09-09T13:45:00+00:00', lastUsed: '2026-08-02T10:11:12+00:00' },
  ],
  // log group -> events [time, stream, message]
  logs: {
    '/aws/lambda/resize-image': { created: 1712000000000, bytes: 1048576, events: [
      ['2026-10-31T07:50:02.114000+00:00', '2026/10/31/[$LATEST]a1b2', 'START RequestId: 5f1e Version: $LATEST'],
      ['2026-10-31T07:50:02.871000+00:00', '2026/10/31/[$LATEST]a1b2', 'resized img/logo.png 23891 -> 8120 bytes'],
      ['2026-10-31T07:50:02.880000+00:00', '2026/10/31/[$LATEST]a1b2', 'REPORT RequestId: 5f1e Duration: 766.12 ms Memory Used: 88 MB'],
      ['2026-10-31T07:55:10.002000+00:00', '2026/10/31/[$LATEST]c3d4', 'START RequestId: 7a2c Version: $LATEST'],
      ['2026-10-31T07:55:13.004000+00:00', '2026/10/31/[$LATEST]c3d4', 'ERROR Task timed out after 3.00 seconds'],
      ['2026-10-31T07:55:13.005000+00:00', '2026/10/31/[$LATEST]c3d4', 'REPORT RequestId: 7a2c Duration: 3000.00 ms Memory Used: 128 MB'],
    ] },
    '/ecs/web': { created: 1700000000000, bytes: 52428800, events: [
      ['2026-10-31T07:58:30.100000+00:00', 'web/web-1/9f8e', 'INFO GET /index.html 200 12ms'],
      ['2026-10-31T07:58:41.220000+00:00', 'web/web-1/9f8e', 'ERROR db connection refused 10.0.2.21:5432'],
      ['2026-10-31T07:58:55.310000+00:00', 'web/web-2/7d6c', 'INFO GET /api/orders 200 85ms'],
      ['2026-10-31T07:59:02.400000+00:00', 'web/web-2/7d6c', 'ERROR upstream timeout /api/orders'],
      ['2026-10-31T07:59:20.510000+00:00', 'web/web-1/9f8e', 'WARN slow query 2300ms /api/report'],
      ['2026-10-31T07:59:40.620000+00:00', 'web/web-1/9f8e', 'ERROR db connection refused 10.0.2.21:5432'],
      ['2026-10-31T08:00:01.730000+00:00', 'web/web-2/7d6c', 'INFO GET /health 200 1ms'],
    ] },
    '/ecs/worker': { created: 1700000500000, bytes: 7340032, events: [
      ['2026-10-31T07:40:00.000000+00:00', 'worker/worker-1/1a2b', 'INFO job export-csv started'],
      ['2026-10-31T07:41:12.000000+00:00', 'worker/worker-1/1a2b', 'INFO job export-csv done in 72s'],
    ] },
  },
};
