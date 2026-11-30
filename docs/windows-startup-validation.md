# Windows startup validation on main

This is a local, reduced successor to the startup portion of #364. It does
not replace the existing electron-builder configuration or introduce another
release target. Command/workspace compatibility remains owned by #380.

## Native terminal setup

`postinstall` first probes Windows node-pty in the installed Electron runtime.
The probe must actually spawn CMD, capture its marker, and receive exit code 0.
Loading the module alone or an empty successful process is insufficient.
Failure, timeout, or a missing runtime falls back to the existing source rebuild.
Other platforms retain source rebuilds. `npm run rebuild:native` remains available.

The probe does not download Electron. On a compiler-free Windows machine where
Electron is not installed yet, explicitly bootstrap with:

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run prepare:desktop
node scripts/setup-native.cjs
npm.cmd run build
npm.cmd run test:windows:desktop
```

An existing runtime can be selected using `ELECTRON_OVERRIDE_DIST_PATH`. The
local validation used Electron 43.4.1, matching this checkout's dependency.

## Desktop smoke

The smoke launches actual main/preload/renderer code using a disposable profile
and workspace, blocks renderer HTTP(S) and main-process fetch, verifies Chinese
text file round trips, creates and closes a real terminal, checks rendered images,
and writes `release/windows-smoke.png`. No provider credentials are needed.
A successful child exit without the completion record is a failure. The parent
also rejects an `AttachConsole failed` helper diagnostic rather than reporting
a false green result.
An optional argument is an unpacked application's `resources/app.asar` path.

This is not a Windows lifecycle certification or a provider test. It does not
check `.ps1` editability, CMD Unicode/exit-code compatibility, process-tree cleanup,
installer/portable delivery. Current main produces `AttachConsole failed` from
node-pty's helper during immediate terminal closure even though IPC reports exit.
The smoke rejects that result. The independent #380 integration fixes that path;
its stronger `.ps1`/CMD/PTY smoke passed (see the linked #380 validation branch).

## Local checks

- New setup-native behavior tests: 5 passed.
- Real Electron terminal spawn probe: passed.
- TypeScript lint, production build, and theme checks: passed.
- Current-main desktop smoke: failed on the helper diagnostic above; this is a
  known main-branch gap, not a clean desktop certification. Packaged application
  smoke has not been run on this branch.
- Full suite was attempted; failures are recorded separately in local logs.
  A clean full-suite result is not claimed.

No product UI was changed. The screenshot records the smoke environment, not
a before/after UI change. Main-branch API, storage and release behavior is retained.
