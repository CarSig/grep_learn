// awk (commands). Levels: intro lesson + tasks (with optional `about` articles) + cheat sheet.

Trainer.module({ id: 'awk', category: 'commands', group: 'Text', name: 'awk', commands: ['awk'], blurb: 'Split lines into fields and print the ones you want.' });

Trainer.level({
  id: 'awk/fields', module: 'awk', name: 'Fields',
  intro: {
    title: 'awk: split lines into fields',
    body: `<p><code>awk 'PROGRAM' FILE</code> splits every line into fields: <code>$1</code>, <code>$2</code>, … <code>$NF</code> is the last, <code>$0</code> the whole line.</p>
      <p><code>{print $1, $3}</code> prints fields with a space between; <code>{print $1":"$3}</code> glues them with text. <code>/regex/ {…}</code> runs only on matching lines.</p>
      <p>Fields are split on spaces by default; <code>-F,</code> or <code>-F'TEXT'</code> sets another separator.</p>`,
    examples: [
      ["awk '{print $3}' logs/server.log", 'Word 3.'],
      ["awk -F, '{print $2}' users.csv", 'Column 2 of a CSV.'],
      ["awk '/ERROR/ {print $2}' logs/server.log", 'Only ERROR lines.'],
    ],
  },
  cheatsheet: {
    points: [
      ["awk '{print $4}' logs/server.log", '<code>$N</code> word N; <code>$0</code> the whole line.'],
      ["awk '{print $3, $4}' logs/server.log", 'Comma → space between fields.'],
      ["awk '{print $3\":\"$4}' logs/server.log", 'No comma → glued; text in <code>"…"</code>.'],
      ["awk '/ERROR/ {print $2}' logs/server.log", '<code>/regex/</code> only matching lines.'],
      ["grep Failed logs/auth.log | awk '{print $(NF-2)}'", '<code>$NF</code> last word, <code>$(NF-1)</code> one before.'],
      ["awk -F, '{print $5\": \"$2}' users.csv", '<code>-F,</code> split on commas.'],
      ["grep File logs/crash.log | awk -F'\"' '{print $2}'", "<code>-F'\"'</code> split on quotes."],
      ["grep -oE 'src/[a-z_]+\\.py\", line [0-9]+' logs/crash.log | awk -F'\", line ' '{print $1\":\"$2}'", 'Separator can be a whole text.'],
    ],
    tips: ["Always single-quote the program: in double quotes the shell replaces <code>$2</code>.", "Default split = any run of spaces/tabs; with <code>-F</code> every separator counts, so <code>a,,b</code> has an empty field 2."],
  },
});

Trainer.tasks('awk/fields', [
  {
    id: 'awk-column', title: 'Whitespace columns (awk)',
    prompt: 'Print just the <b>time</b> (2nd column) of every ERROR line.',
    files: ['logs/server.log'],
    hint: '<code>cut</code> struggles with repeated spaces; <code>awk \'{print $2}\'</code> splits on any whitespace. Use single quotes so the shell leaves <code>$2</code> alone.',
    solution: 'grep ERROR logs/server.log | awk \'{print $2}\'',
  },
  {
    id: 'awk-last-field', title: 'Last column ($NF)',
    prompt: 'Who logged out? Print the user name from each <code>session closed</code> line (it is the last word).',
    files: ['logs/auth.log'],
    hint: '<code>$NF</code> is the last field in awk.',
    solution: 'grep "session closed" logs/auth.log | awk \'{print $NF}\'',
  },
  {
    id: 'awk-one-column', title: 'One column ($N)',
    prompt: "<code>awk '{print $N}'</code> prints word N of each line (split on spaces). Print the component (<code>[web]</code>, <code>[api]</code>, …) of every server log line.",
    files: ['logs/server.log'],
    hint: 'Date = $1, time = $2, level = $3, component = $4.',
    solution: "awk '{print $4}' logs/server.log",
  },
  {
    id: 'awk-two-columns', title: 'Several columns (comma)',
    prompt: 'Print <code>LEVEL COMPONENT</code> for every server log line. A comma between fields prints a space.',
    files: ['logs/server.log'],
    hint: "<code>awk '{print $3, $4}'</code>",
    solution: "awk '{print $3, $4}' logs/server.log",
  },
  {
    id: 'awk-glue', title: 'Glue with text ("…")',
    prompt: 'Print <code>LEVEL:COMPONENT</code>, e.g. <code>INFO:[web]</code>. No comma = glued together; text goes in double quotes.',
    files: ['logs/server.log'],
    hint: "<code>awk '{print $3\":\"$4}'</code>",
    solution: "awk '{print $3\":\"$4}' logs/server.log",
  },
  {
    id: 'awk-filter', title: 'Only some lines (/regex/)',
    prompt: 'Print the time ($2) of the <code>ERROR</code> lines only, without grep. <code>/regex/</code> before <code>{…}</code> filters lines.',
    files: ['logs/server.log'],
    hint: "<code>awk '/ERROR/ {print $2}'</code>",
    solution: "awk '/ERROR/ {print $2}' logs/server.log",
  },
  {
    id: 'awk-from-end', title: 'Count from the end ($(NF-N))',
    prompt: 'From the <code>Failed</code> lines in <code>logs/auth.log</code>, print the IP. It is the 3rd word from the end: <code>$NF</code> is the last, <code>$(NF-1)</code> the one before.',
    files: ['logs/auth.log'],
    hint: "<code>grep Failed logs/auth.log | awk '{print $(NF-2)}'</code>",
    solution: "grep Failed logs/auth.log | awk '{print $(NF-2)}'",
  },
  {
    id: 'awk-separator', title: 'Other separators (-F)',
    prompt: "<code>-F,</code> splits on commas instead of spaces. Print <code>COUNTRY: NAME</code> for each user, e.g. <code>HR: Ana Kovac</code>.",
    files: ['users.csv'],
    hint: "<code>awk -F, '{print $5\": \"$2}'</code>. Spaces inside the name no longer split it.",
    solution: "grep -v '^id,' users.csv | awk -F, '{print $5\": \"$2}'",
  },
  {
    id: 'awk-quote-separator', title: 'Split on quotes (-F\'"\')',
    prompt: 'Print the file name of each <code>File "…"</code> frame in the crash log. Split on <code>"</code>: the name is field 2.',
    files: ['logs/crash.log'],
    hint: "<code>grep File logs/crash.log | awk -F'\"' '{print $2}'</code>",
    solution: "grep File logs/crash.log | awk -F'\"' '{print $2}'",
  },
  {
    id: 'awk-text-separator', title: 'A whole text as separator',
    prompt: 'The separator can be longer than one character. Turn every <code>src/….py", line N</code> into <code>src/….py:N</code>.',
    files: ['logs/crash.log'],
    hint: "<code>grep -oE 'src/[a-z_]+\\.py\", line [0-9]+' logs/crash.log</code> → <code>awk -F'\", line ' '{print $1\":\"$2}'</code>.",
    solution: "grep -oE 'src/[a-z_]+\\.py\", line [0-9]+' logs/crash.log | awk -F'\", line ' '{print $1\":\"$2}'",
  },
]);
