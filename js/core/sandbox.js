// Sandbox: reset the whole emulated world (files, processes, git, aws) and compare its state.
// state(): one string; equal strings = same world. Used by lesson "Try it" goals that change state.
(function () {
  'use strict';

  const files = () => Shell.filesUnder('').map((f) => f + '\u0000' + Shell.fileText(f)).join('\u0001');
  const state = () => [
    Shell.procSnapshot ? Shell.procSnapshot() : '',
    window.Git ? Git.snapshot() : '',
    window.Aws ? Aws.snapshot() : '',
    files(),
  ].join('\u0002');

  // Fresh world, then the page's setup commands.
  const reset = (setup) => { Shell.reset(); (setup || []).forEach((c) => Shell.run(c)); };

  // Run cmd on a fresh world: its result, and the world it leaves if it changed anything (else null).
  function trial(cmd, setup) {
    reset(setup);
    const before = state();
    const res = Shell.run(cmd);
    const after = state();
    reset(setup);
    return { res, changed: after !== before ? after : null };
  }

  window.Sandbox = { reset, state, trial };
})();
