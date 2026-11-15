// Neovim: modes and moving. Tasks: `vim` = start buffer {file, text, cursor: [line, col]}; solution = keys.
// Checked by buffer text when the solution edits, else by cursor position.
(function () {
  const notes = { file: 'notes.md', text: '# Shopping\n- milk\n- bread\n- eggs', cursor: [1, 0] };
  const app = {
    file: 'app.py',
    text: `import os
import sys


def load_config(path):
    with open(path) as f:
        return f.read()


def main():
    config = load_config("app.conf")
    print(config)`,
  };
  const at = (l, c) => ({ ...app, cursor: [l, c] });

  Trainer.module({ id: 'vim-basics', category: 'editor', group: 'Core Vim', name: 'Modes & moving', commands: ['nvim'], blurb: 'Normal vs Insert mode, and getting around without the mouse.' });

  Trainer.level({
    id: 'vim-basics/modes', module: 'vim-basics', name: 'Normal and Insert',
    sandbox: notes,
    intro: {
      title: 'Two modes',
      body: `<p>Neovim starts in <b>Normal mode</b>: keys are commands, not text. <code>i</code> enters <b>Insert mode</b> (type text), <code>&lt;Esc&gt;</code> goes back. The coloured block bottom left (lualine) shows the mode: blue NORMAL, green INSERT.</p>
        <p>Ways into Insert mode, by where the cursor lands:</p>
        <pre class="flow">i  before the cursor      a  after the cursor
I  start of the line      A  end of the line
o  new line below         O  new line above</pre>
        <p>Save with <code>:w</code> — LazyVim also maps <code>&lt;C-s&gt;</code>. Your setup has <b>mini.pairs</b>: typing <code>(</code> or <code>"</code> inserts the closing one too, and typing the closer just steps over it.</p>
        <p>Click the editor below and try. Tasks are checked when you are back in Normal mode.</p>`,
      examples: [
        ['ibrown <Esc>', 'Insert before the cursor, then back to Normal.'],
        ['A x2<Esc>', 'Append at the end of the line.'],
        ['o- coffee<Esc>', 'Open a new line below.'],
        [':w<CR>', 'Save.'],
      ],
    },
    cheatsheet: {
      points: [
        ['i / a', 'Insert before / after the cursor.'],
        ['I / A', 'Insert at the first non-blank / append at the end of the line.'],
        ['o / O', 'Open a line below / above (indented like the code around it).'],
        ['<Esc>', 'Back to Normal mode. In Normal mode LazyVim\'s <code>&lt;Esc&gt;</code> also clears search highlights.'],
        [':w<CR>', 'Save (<code>&lt;C-s&gt;</code> in LazyVim, works in Insert mode too).'],
        [':q<CR>', 'Quit; <code>:q!</code> discards changes; <code>:wq</code> saves and quits.'],
        ['u', 'Undo (more in Operators).'],
      ],
      tips: ['Stay in Normal mode by default: enter Insert mode to type, leave it right after.', 'Many people map Caps Lock to Esc (or Ctrl) in the OS.'],
    },
  });

  Trainer.tasks('vim-basics/modes', [
    {
      id: 'vim-i', title: 'Insert before the cursor (i)',
      prompt: 'Turn <code>- bread</code> into <code>- brown bread</code>. The cursor is on the <code>b</code>: press <code>i</code>, type, then <code>&lt;Esc&gt;</code>.',
      vim: { ...notes, cursor: [2, 2] },
      hint: '<code>i</code> → type <code>brown </code> (with the space) → <code>&lt;Esc&gt;</code>.',
      solution: 'ibrown <Esc>',
    },
    {
      id: 'vim-A', title: 'Append at the end (A)',
      prompt: 'Add <code> x2</code> at the end of the milk line, without moving there first.',
      vim: { ...notes, cursor: [1, 0] },
      hint: '<code>A</code> jumps to the end of the line and enters Insert mode.',
      solution: 'A x2<Esc>',
    },
    {
      id: 'vim-a', title: 'Append after the cursor (a)',
      prompt: 'The closing parenthesis is missing. The cursor is on the last <code>"</code>: add <code>)</code> after it.',
      vim: { file: 'hello.py', text: 'print("Hello"', cursor: [0, 12] },
      hint: '<code>a</code> = insert <i>after</i> the cursor; <code>i</code> would put it before the quote.',
      solution: 'a)<Esc>',
    },
    {
      id: 'vim-o', title: 'New line below (o)',
      prompt: 'Add <code>- coffee</code> as a new item below eggs.',
      vim: { ...notes, cursor: [3, 0] },
      hint: '<code>o</code> opens a line below and enters Insert mode.',
      solution: 'o- coffee<Esc>',
    },
    {
      id: 'vim-O', title: 'New line above (O)',
      prompt: 'Add <code>- water</code> as a new item above milk.',
      vim: { ...notes, cursor: [1, 0] },
      hint: 'Capital <code>O</code> opens the line above.',
      solution: 'O- water<Esc>',
    },
    {
      id: 'vim-I', title: 'Insert at the line start (I)',
      prompt: 'Disable the print by typing <code>#&nbsp;</code> in front of it — at the first non-blank character, so the indentation stays.',
      vim: { file: 'total.py', text: 'def total(items):\n    print(items)\n    return sum(items)', cursor: [1, 10] },
      hint: '<code>I</code> inserts before the first non-blank character. (Later: <code>gcc</code> comments a line for you.)',
      solution: 'I# <Esc>',
    },
  ]);

  Trainer.level({
    id: 'vim-basics/move', module: 'vim-basics', name: 'Moving',
    sandbox: at(0, 0),
    intro: {
      title: 'Moving around',
      body: `<p>In Normal mode, motions move the cursor. Put a <b>count</b> in front to repeat: <code>5j</code> = 5 lines down.</p>
        <pre class="flow">h j k l      ← ↓ ↑ →
w  b  e      next word · back to word start · end of word   (W B E: words split only by spaces)
0  ^  $      line start · first non-blank · line end
gg  G  5G    first line · last line · line 5
}  {         next / previous empty line</pre>
        <p>Your LazyVim shows <b>relative line numbers</b>: the current line has its real number, the others how far away they are — so <code>6j</code> is "go to the line marked 6".</p>`,
      examples: [
        ['w', 'Next word.'], ['3w', 'Three words.'], ['$', 'End of line.'], ['G', 'Last line.'], ['gg', 'First line.'], ['}', 'Next paragraph break.'],
      ],
    },
    cheatsheet: {
      points: [
        ['h j k l', 'Left, down, up, right. A count repeats: <code>4j</code>.'],
        ['w / b / e', 'Next word / back to word start / end of word. Punctuation is its own word.'],
        ['W / B / E', 'Same with WORDs: only spaces separate them (<code>load_config("a")</code> is one WORD).'],
        ['0 / ^ / $', 'Line start / first non-blank / line end.'],
        ['gg / G / 12G', 'First line / last line / line 12 (also <code>:12</code>).'],
        ['{ / }', 'Previous / next empty line: jumps over paragraphs and functions.'],
        ['<C-d> / <C-u>', 'Half a page down / up.'],
      ],
      tips: ['Read the relative number in front of a line and type it with <code>j</code> or <code>k</code>.', 'Hold <code>w</code> or <code>j</code>? There is usually a better jump — see Jump & search.'],
    },
  });

  Trainer.tasks('vim-basics/move', [
    {
      id: 'vim-hjkl', title: 'h j k l with counts',
      prompt: 'Put the cursor on the <code>f</code> of <code>f.read()</code> using only <code>h j k l</code> — with counts, e.g. <code>6j</code>.',
      vim: at(0, 0),
      hint: 'The relative number of that line is 6: <code>6j</code>. Then <code>15l</code> (or <code>w</code>s, later).',
      solution: '6j15l',
    },
    {
      id: 'vim-w', title: 'Word by word (w)',
      prompt: 'Jump to the word <code>path</code> inside the parentheses.',
      vim: at(4, 0),
      hint: '<code>w</code> stops at <code>load_config</code>, then at <code>(</code>, then at <code>path</code>: <code>3w</code>.',
      solution: '3w',
    },
    {
      id: 'vim-e', title: 'End of word (e)',
      prompt: 'Put the cursor on the last letter of <code>load_config</code>.',
      vim: at(10, 4),
      hint: '<code>e</code> = end of word. <code>=</code> counts as a word: <code>3e</code>.',
      solution: '3e',
    },
    {
      id: 'vim-B', title: 'Back a WORD (B)',
      prompt: 'From the end of the line, jump back to the start of <code>load_config("app.conf")</code> in one motion.',
      vim: at(10, 35),
      hint: 'With <code>b</code> it takes six presses (punctuation are words). <code>B</code> goes back a WORD — only spaces separate WORDs.',
      solution: 'B',
    },
    {
      id: 'vim-dollar', title: 'Line end ($)',
      prompt: 'Jump to the end of the line.',
      vim: at(10, 13),
      hint: '<code>$</code>.',
      solution: '$',
    },
    {
      id: 'vim-caret', title: 'First non-blank (^)',
      prompt: 'Jump to <code>return</code>, the first non-blank character of the line.',
      vim: at(6, 15),
      hint: '<code>^</code>. <code>0</code> would go to column 0, into the indentation.',
      solution: '^',
    },
    {
      id: 'vim-G', title: 'Last line (G)',
      prompt: 'Jump to the last line of the file.',
      vim: at(5, 4),
      hint: '<code>G</code>. <code>gg</code> is the first line.',
      solution: 'G',
    },
    {
      id: 'vim-NG', title: 'Go to line 5',
      prompt: 'Jump to line 5 (<code>def load_config</code>) by its number.',
      vim: at(11, 4),
      hint: '<code>5G</code>, or <code>:5</code> and Enter.',
      solution: '5G',
    },
    {
      id: 'vim-para', title: 'Paragraph jumps (})',
      prompt: 'Jump to the first empty line after the body of <code>load_config</code>.',
      vim: at(0, 0),
      hint: '<code>}</code> jumps to the next empty line. Two paragraphs down: <code>2}</code>.',
      solution: '2}',
    },
    {
      id: 'vim-relative', title: 'Use the relative number',
      prompt: 'Jump to the <code>print(config)</code> line. Read its relative number in the gutter and use <code>j</code>.',
      vim: at(5, 4),
      hint: 'It shows <code>6</code>: <code>6j</code>.',
      solution: '6j',
    },
  ]);
})();
