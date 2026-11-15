// cut, sort, uniq (commands). Levels: intro lesson + tasks (with optional `about` articles) + cheat sheet.

Trainer.module({ id: 'columns', category: 'commands', group: 'Text', name: 'cut, sort, uniq', commands: ['cut', 'sort', 'uniq'], blurb: 'Cut columns out of tables, sort and count them.' });

Trainer.level({
  id: 'columns/cut-sort', module: 'columns', name: 'Columns and sorting',
  intro: {
    title: 'Columns',
    body: `<p>Logs and CSV files are tables. <code>cut -d, -f2</code> takes column 2 of comma-separated lines.</p>
      <p><code>sort</code> orders lines (<code>-n</code> numbers, <code>-r</code> reverse, <code>-t, -k5</code> by column 5); <code>uniq -c</code> counts repeated neighbours, so sort first.</p>`,
    examples: [
      ['cut -d, -f2 users.csv', 'Names.'],
      ['cut -d, -f5 users.csv | sort | uniq -c', 'Count per country.'],
      ['grep -v "^id," users.csv | sort -t, -k5', 'Sort by column 5.'],
    ],
  },
  cheatsheet: {
    points: [
      ['grep developer users.csv | cut -d, -f3', '<code>cut -d, -f3</code> field 3 of comma-separated lines.'],
      ['grep ",admin," users.csv | cut -d, -f2,5', '<code>-f2,5</code> several fields; <code>-f2-4</code> a range.'],
      ["grep ERROR logs/server.log | awk '{print $2}'", "<code>awk '{print $2}'</code> column 2, split on any whitespace."],
      ["grep \"session closed\" logs/auth.log | awk '{print $NF}'", '<code>$NF</code> last column.'],
      ['cut -d, -f5 users.csv | grep -v country | sort | uniq -c | sort -rn', 'Count per value of a column.'],
      ['grep -v "^id," users.csv | sort -t, -k5', '<code>sort -t, -k5</code> sort by field 5.'],
      ['grep -rl TODO src | xargs grep import', '<code>xargs CMD</code> turns input lines into arguments of CMD.'],
    ],
    tips: ["Single-quote awk programs: in double quotes the shell would replace <code>$2</code>.", '<code>cut</code> for one-character separators (CSV); <code>awk</code> for space-aligned columns.'],
  },
});

Trainer.tasks('columns/cut-sort', [
  {
    id: 'cut-csv-column', title: 'Pick a CSV column (cut)',
    prompt: 'Print only the <b>email addresses</b> of all developers.',
    files: ['users.csv'],
    hint: 'grep the developer rows, then <code>cut -d, -f3</code>: split on commas (<code>-d,</code>) and keep field 3 (<code>-f3</code>).',
    solution: 'grep developer users.csv | cut -d, -f3',
  },
  {
    id: 'cut-several-columns', title: 'Several columns',
    prompt: 'For every <code>admin</code> (exact role, not sysadmin) print <code>name,country</code>.',
    files: ['users.csv'],
    hint: 'Match <code>",admin,"</code> including the commas, then <code>cut -d, -f2,5</code>.',
    solution: 'grep ",admin," users.csv | cut -d, -f2,5',
  },
  {
    id: 'count-by-column', title: 'Count by column',
    prompt: 'How many users per country? Biggest first, header row excluded.',
    files: ['users.csv'],
    hint: '<code>cut -d, -f5</code> → <code>grep -v country</code> → <code>sort | uniq -c | sort -rn</code>.',
    solution: 'cut -d, -f5 users.csv | grep -v country | sort | uniq -c | sort -rn',
  },
  {
    id: 'sort-by-key', title: 'Sort by a column (sort -k)',
    prompt: 'List users sorted by <b>country</b> (5th CSV column), header excluded.',
    files: ['users.csv'],
    hint: '<code>sort -t, -k5</code>: fields separated by commas, sort by field 5. Remove the header with <code>grep -v</code> first.',
    solution: 'grep -v "^id," users.csv | sort -t, -k5',
  },
]);
