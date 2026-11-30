const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { runApprovedCommand } = require("./command-runner.cjs");
const settings = require("../terminal-settings.cjs");

test("Windows approved command runner preserves selected shell output and failures", { skip: process.platform !== "win32", timeout: 30000 }, async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "archimedes-agent-中文 "));
  t.after(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  settings.initialize(root);
  for (const [shell, command] of [["cmd", "echo 中文_AGENT_OK & exit /b 7"], ["powershell", "Write-Output '中文_AGENT_OK'; exit 7"]]) {
    settings.saveTerminalSettings({ shell });
    const result = await runApprovedCommand({ root, cwd: root, command });
    assert.equal(result.exit_code, 7);
    assert.equal(result.status, "failed");
    assert.match(result.output, /中文_AGENT_OK/);
    assert.match(fs.readFileSync(path.join(root, result.log_path), "utf8"), /中文_AGENT_OK/);
  }
});

test("Windows approved command runner handles timeout and cancellation", { skip: process.platform !== "win32", timeout: 30000 }, async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "archimedes-agent-stop-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  settings.initialize(root);
  settings.saveTerminalSettings({ shell: "powershell" });
  const result = await runApprovedCommand({ root, cwd: root, command: "Start-Sleep -Seconds 30", timeoutSeconds: 0.3 });
  assert.equal(result.status, "timed_out");
  const controller = new AbortController();
  const pending = runApprovedCommand({ root, cwd: root, command: "Start-Sleep -Seconds 30", signal: controller.signal });
  const timer = setTimeout(() => controller.abort(), 500);
  try {
    await assert.rejects(pending, error => error.name === "AbortError" && error.commandResult.status === "interrupted");
  } finally { clearTimeout(timer); }
});
