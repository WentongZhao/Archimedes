# Windows verification of #380 integrated with current main

Date: 2026-11-30 (Asia/Shanghai). Windows x64, Node 24.14.0, npm 11.9.0,
Electron 43.4.1 (the runtime's Node is 24.18.1).

This branch starts at #380 head `8b0ac073` and merges main `287a50ff`.
It retains the original contribution history and does not update the upstream
PR branch. Maintainers can inspect or reuse this merge and the follow-up tests.

## Conflict resolution

- `electron/main.cjs`: retain current-main application/icon imports and Windows
  shell selection, UTF-8 command output, process-tree cleanup and bundled ConPTY.
- `electron/workspace-files.cjs`: retain main's `resolveWorkspaceTarget` security
  abstraction rather than restoring the older duplicate path checks. Keep Windows
  script text extensions.
- `electron/workspace-files.test.cjs`: keep both Windows script/junction tests and
  main's watcher error regression.

## Results

| Check | Result |
| --- | --- |
| Focused command, settings, shell, workspace and agent tests | 33 passed; 7 existing POSIX-only agent tests skipped; no failures |
| Real Electron ConPTY immediate-close test | 1 passed; no AttachConsole diagnostic |
| New Windows approved-agent runner tests | 2 passed; CMD/PowerShell Unicode, exit 7, logs, timeout and cancellation |
| Real source Electron main/preload/renderer smoke | passed; Chinese `.ps1` round trip, CMD Unicode and exit 7, terminal close, images |
| lint / build / theme | passed; build retains existing chunk-size warning |
| Full suite | not passed; failures observed and run interrupted after stalling; no aggregate success claimed |

The full suite includes Windows EPERM cleanup failures. As one baseline check,
`electron/add-artifact-tool.test.cjs` also fails with EPERM on unmodified main
`287a50ff` (see baseline-artifact.txt). This does not establish that every full-suite
failure is pre-existing. No tests were weakened to obtain a green result.

## Reproduce

Install dependencies and explicitly prepare an Electron runtime as needed. This
machine reused an already installed matching runtime via
`ELECTRON_OVERRIDE_DIST_PATH`; no global/profile data was modified.

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run prepare:desktop
node --test --test-concurrency=1 electron/windows-command.test.cjs electron/windows-workspace.test.cjs electron/command-runner.test.cjs electron/terminal-settings.test.cjs electron/terminal-shell.test.cjs electron/workspace-files.test.cjs electron/agent/command-runner.test.cjs
node --test electron/agent/windows-command-runner.test.cjs
# Run the following with Electron's Node mode, not ordinary Node:
# ELECTRON_RUN_AS_NODE=1 <electron.exe> --test electron/windows-pty.test.cjs
npm.cmd run build
node scripts/smoke-windows.cjs
npm.cmd run lint
npm.cmd run check:theme
```

Smoke uses a disposable workspace/profile, blocks HTTP(S) renderer requests and
main-process fetch, and never invokes a model provider. A child exit without a
completion record or an AttachConsole failure is rejected. It does not validate
a packaged executable, installer, clean-PC install or Windows ARM64. No product
UI changes are introduced, so there is no before/after UI claim.
