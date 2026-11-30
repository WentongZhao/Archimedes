const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { electronBinary } = require("./electron-runtime.cjs");

function setupNative({ platform = process.platform, spawn = spawnSync, binary = electronBinary, log = console.log } = {}) {
  if (platform === "win32") {
    try {
      const probe = spawn(binary(), [path.join(__dirname, "probe-native.cjs")], {
        cwd: path.join(__dirname, ".."),
        env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
        encoding: "utf8", windowsHide: true, timeout: 20000,
      });
      if (!probe.error && probe.status === 0 && probe.stdout?.includes("ARCHIMEDES_NATIVE_OK")) {
        log("Windows terminal spawn verified in Electron; no source rebuild needed.");
        return 0;
      }
      log("Windows terminal probe failed; rebuilding node-pty from source.");
    } catch {
      // npm installation must not download Electron implicitly to run a probe.
      log("Electron runtime unavailable; rebuilding node-pty from source.");
    }
  }
  const cli = path.join(path.dirname(require.resolve("@electron/rebuild")), "cli.js");
  const result = spawn(process.execPath, [cli, "-f", "-w", "node-pty"], {
    cwd: path.join(__dirname, ".."), env: process.env, stdio: "inherit", windowsHide: true,
  });
  if (result.error) console.error(result.error.message);
  return result.status ?? 1;
}

if (require.main === module) process.exitCode = setupNative();
module.exports = { setupNative };
