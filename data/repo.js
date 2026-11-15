// Mock git history of the project in data/files.js. Built by js/git.js.
// main: newest first. The tip tree = tracked files of data/files.js with `worktree` edits undone;
// each commit's parent tree = its tree with its own changes undone.
// side: commits built forward from `from`. Commit ids here are keys only; real hashes are computed.
// Change spec: edit: [[path, before, after]] (substring, must occur once), add: [path] (content from data/files.js).
(function () {
  const R = String.raw;
  window.MOCK_REPO = {
    people: {
      ana: ['Ana Kovac', 'ana.kovac@example.com'],
      ivan: ['Ivan Horvat', 'ivan.horvat@example.com'],
      mila: ['Mila Novak', 'mila@example.org'],
      lovro: ['Lovro', 'lovro@example.com'],
    },
    user: 'lovro', // author of commits made in the trainer
    now: '2026-10-16 09:30', // date of commits made in the trainer
    remoteUrl: 'git@github.com:shopdemo/shop.git',
    untracked: ['reports/summary.txt'],
    // Uncommitted local edit present in data/files.js.
    worktree: { edit: [['src/app.py', 'DEBUG = False', 'DEBUG = True']] },
    main: [
      { id: 'c14', who: 'ana', date: '2026-10-06 11:20', msg: 'Add TODO about settings',
        edit: [['src/app.py', 'parse_date\n\nDEBUG', 'parse_date\n\n# TODO: move to settings\nDEBUG']] },
      { id: 'c13', who: 'ana', date: '2026-10-05 17:00', msg: "Merge branch 'feature/reports'", merge: 'r1',
        add: ['reports/2026-10.csv'] },
      { id: 'c12', who: 'mila', date: '2026-10-03 14:05', msg: 'Handle errors in request handler (fixes crash)',
        add: ['src/test_app.py'],
        edit: [['src/app.py', '    return route(request)\n', R`    try:
        return route(request)
    except Exception as error:
        print("error:", error)
        return 500
`]] },
      { id: 'c11', who: 'ivan', date: '2026-10-02 10:30', msg: 'Add work notes', add: ['notes/todo.txt'] },
      { id: 'c10', who: 'ana', date: '2026-10-01 09:15', msg: 'Add September report', add: ['reports/2026-09.csv'] },
      { id: 'c9', who: 'ivan', date: '2026-09-22 16:40', msg: 'Remove production password from config',
        edit: [['config/app.conf', 'db_password = s3cr3t-prod\n', 'db_password = changeme\n']] },
      { id: 'c8', who: 'ivan', date: '2026-09-20 11:00', msg: 'Change admin port to 8080',
        edit: [['config/app.conf', 'admin_port = 9090', 'admin_port = 8080']] },
      { id: 'c7', who: 'mila', date: '2026-09-15 15:30', msg: 'Add email validation',
        edit: [
          ['src/utils.py', 'import json\n', 'import json\nimport re\n'],
          ['src/utils.py', '"%Y-%m-%d")\n', R`"%Y-%m-%d")


def is_valid_email(email):
    return re.match(r"[^@]+@[^@]+\.[a-z]+", email) is not None
`],
        ] },
      { id: 'c6', who: 'ivan', date: '2026-09-10 12:10', msg: 'Fix crash on empty config lines',
        edit: [['src/utils.py', 'if line.startswith("#"):', 'if not line or line.startswith("#"):']] },
      { id: 'c5', who: 'ana', date: '2026-09-08 09:45', msg: 'Add August report', add: ['reports/2026-08.csv'] },
      { id: 'c4', who: 'mila', date: '2026-09-05 13:20', msg: 'Add tests for parse_date', add: ['src/test_utils.py'] },
      { id: 'c3', who: 'ivan', date: '2026-09-03 10:00', msg: 'Add date parsing',
        edit: [
          ['src/app.py', 'from utils import load_config\n', 'from utils import load_config, parse_date\n'],
          ['src/utils.py', 'import json\n', 'import json\nfrom datetime import datetime\n'],
          ['src/utils.py', '    return config\n', R`    return config


def parse_date(text):
    # TODO: support more formats
    return datetime.strptime(text, "%Y-%m-%d")
`],
        ] },
      { id: 'c2', who: 'ivan', date: '2026-09-02 09:30', msg: 'Add user list', add: ['users.csv'] },
      { id: 'c1', who: 'ana', date: '2026-09-01 09:00', msg: 'Initial commit' },
    ],
    side: [
      // Same admin_port line as c8 on main: merge / cherry-pick / rebase of this branch conflict.
      { from: 'c7', commits: [
        { id: 'a1', who: 'mila', date: '2026-09-18 10:00', msg: 'Note admin port in config',
          edit: [['config/app.conf', '# Server\n', '# Server (admin is internal only)\n']] },
        { id: 'a2', who: 'mila', date: '2026-09-18 10:30', msg: 'Move admin to port 9000',
          edit: [['config/app.conf', 'admin_port = 9090', 'admin_port = 9000']] },
      ] },
      { from: 'c10', commits: [
        { id: 'r1', who: 'ivan', date: '2026-10-04 08:50', msg: 'Add October report', add: ['reports/2026-10.csv'] },
      ] },
      { from: 'c12', commits: [
        { id: 't1', who: 'ivan', date: '2026-10-04 15:00', msg: 'Add request timeout setting',
          edit: [['config/app.conf', 'workers = 4\n', 'workers = 4\ntimeout = 30\n']] },
      ] },
      { from: 'c14', commits: [
        { id: 'e1', who: 'mila', date: '2026-10-07 10:00', msg: 'Add export_csv helper',
          edit: [['src/utils.py', 'is not None\n', R`is not None


def export_csv(rows, path):
    with open(path, "w") as f:
        for row in rows:
            f.write(",".join(str(x) for x in row) + "\n")
`]] },
        { id: 'e2', who: 'mila', date: '2026-10-07 10:20', msg: 'Test export_csv',
          edit: [
            ['src/test_utils.py', 'from utils import parse_date\n', 'from utils import export_csv, parse_date\n'],
            ['src/test_utils.py', '.day == 1\n', R`.day == 1


def test_export_csv(tmp_path):
    out = tmp_path / "out.csv"
    export_csv([[1, "a"]], out)
    assert out.read_text() == "1,a\n"
`],
          ] },
      ] },
    ],
    branches: { main: 'c14', 'feature/csv-export': 'e2', 'fix/timeout': 't1', 'feature/admin-port': 'a2' },
    tags: { 'v1.0': 'c7', 'v1.1': 'c13' },
    remotes: { 'origin/main': 'c13', 'origin/feature/csv-export': 'e2' },
    head: 'main',
  };
})();
