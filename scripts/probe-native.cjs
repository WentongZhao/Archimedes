const assert = require("node:assert/strict");
assert.ok(process.versions.electron, "The terminal probe requires Electron");
const pty = require("node-pty");
const terminal = pty.spawn(process.env.ComSpec || "cmd.exe", ["/d", "/c", "echo ARCHIMEDES_PTY_SPAWN_OK"], {
  cwd: require("node:path").join(__dirname, ".."), cols: 80, rows: 24, env: process.env, useConptyDll: true,
});
let output = "";
const timer = setTimeout(() => { terminal.kill(); process.exit(1); }, 10000);
terminal.onData(text => { output += text; });
terminal.onExit(({ exitCode }) => {
  clearTimeout(timer);
  if (exitCode !== 0 || !output.includes("ARCHIMEDES_PTY_SPAWN_OK")) process.exit(1);
  console.log("ARCHIMEDES_NATIVE_OK");
  process.exit(0);
});
