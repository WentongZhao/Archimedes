// Run the actual Electron main/preload/renderer with disposable settings and data.
// Optional argument: an unpacked build's resources/app.asar.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const assert = require("node:assert/strict");

if (!process.versions.electron) {
  const { spawnSync } = require("node:child_process");
  if (process.platform !== "win32") throw new Error("This smoke check requires Windows.");
  const root = path.resolve(__dirname, "..");
  const source = path.resolve(process.argv[2] || root);
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "archimedes smoke 中文 "));
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.VITE_DEV_SERVER_URL;
  let status = 1;
  try {
    const result = spawnSync(require("./electron-runtime.cjs").electronBinary(), [__filename, source, scratch], {
      cwd: scratch, env, windowsHide: true, encoding: "utf8", timeout: 60000,
    });
    if (result.error) console.error(result.error.message);
    if (result.stdout) process.stdout.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
    status = result.status === 0 && fs.existsSync(path.join(scratch, "passed.json")) && !/AttachConsole failed/.test(result.stderr || "") ? 0 : 1;
    if (status) console.error("Windows smoke did not complete successfully.");
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  }
  process.exit(status);
}

const { app, session } = require("electron");
const source = process.argv[2];
const scratch = process.argv[3];
const profile = path.join(scratch, "profile");
const workspace = path.join(scratch, "工作区 & files");
const { net } = require("electron");
// Main-process provider calls must also remain offline.
net.fetch = async () => { throw new Error("Network disabled by Windows smoke test"); };
globalThis.fetch = async () => { throw new Error("Network disabled by Windows smoke test"); };
fs.mkdirSync(profile);
fs.mkdirSync(workspace);
fs.writeFileSync(path.join(profile, "last-workspace.json"), JSON.stringify({ workspace }));
app.setPath("userData", profile);
// The test must not call remote providers or download research data.
app.whenReady().then(() => session.defaultSession.webRequest.onBeforeRequest(
  { urls: ["http://*/*", "https://*/*"] }, (_details, callback) => callback({ cancel: true }),
));
const timeout = setTimeout(() => { console.error("Desktop smoke check timed out"); app.exit(1); }, 45000);
app.on("browser-window-created", (_event, win) => {
  win.hide();
  win.webContents.setBackgroundThrottling(false);
  win.webContents.once("did-finish-load", async () => {
    try {
      const result = await win.webContents.executeJavaScript(`(async () => {
        const bridge = window.researchDesk;
        if (!bridge || bridge.platform !== 'win32') throw new Error('Preload did not load');
        const workspace = ${JSON.stringify(workspace)};
        await bridge.writeWorkspaceFile(workspace, '中文/probe.ps1', "Write-Output '你好'");
        const file = await bridge.readWorkspaceFile(workspace, '中文/probe.ps1');
        if (!file.content.includes('你好')) throw new Error('Unicode file round trip failed');
        await bridge.saveTerminalSettings({ shell: 'cmd', onboarded: true });
        await new Promise((resolve, reject) => {
          let output = '';
          const timer = setTimeout(() => { dispose(); reject(new Error('CMD command timed out')); }, 15000);
          const dispose = bridge.onTerminalData(event => {
            output += event.data;
            if (output.includes('[process exited with code')) {
              clearTimeout(timer); dispose();
              if (!output.includes('中文_CMD_OK') || !output.includes('code 7')) reject(new Error(output));
              else resolve();
            }
          });
          bridge.runTerminal({ cwd: workspace, command: 'echo 中文_CMD_OK & exit /b 7' }).catch(error => { clearTimeout(timer); dispose(); reject(error); });
        });
        const terminal = await bridge.createTerminal({ cwd: workspace, cols: 80, rows: 24 });
        await bridge.readyTerminal(terminal.sessionId);
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => { dispose(); reject(new Error('PTY exit timed out')); }, 10000);
          const dispose = bridge.onPtyExit(event => {
            if (event.sessionId === terminal.sessionId) { clearTimeout(timer); dispose(); resolve(); }
          });
          bridge.closeTerminal(terminal.sessionId).catch(reject);
        });
        await document.fonts.ready;
        await Promise.all([...document.images].map((img) => img.complete ? Promise.resolve() : new Promise((resolve) => {
          img.addEventListener('load', resolve, { once: true });
          img.addEventListener('error', resolve, { once: true });
        })));
        return { platform: bridge.platform, images: document.images.length,
          brokenImages: [...document.images].filter((img) => !img.naturalWidth).map((img) => img.getAttribute('src')),
          rendered: document.querySelector('#root').children.length > 0 };
      })()`);
      assert.equal(result.rendered, true);
      assert.deepEqual(result.brokenImages, []);
      // Use a fixed content viewport for package screenshots.
      win.setMinimumSize(960, 500);
      win.setSize(1280, 680);
      await new Promise((resolve) => setTimeout(resolve, 400));
      const screenshot = await win.webContents.capturePage();
      const output = path.resolve(__dirname, "../release/windows-smoke.png");
      fs.mkdirSync(path.dirname(output), { recursive: true });
      fs.writeFileSync(output, screenshot.toPNG());
      console.log(JSON.stringify({ ok: true, source, ...result, screenshot: output }));
      fs.writeFileSync(path.join(scratch, "passed.json"), JSON.stringify(result));
      clearTimeout(timeout);
      app.quit();
    } catch (error) {
      console.error(error);
      clearTimeout(timeout);
      app.once("will-quit", () => app.exit(1));
      app.quit();
    }
  });
});
try {
  require(path.join(source, "electron/main.cjs"));
} catch (error) {
  console.error(error);
  clearTimeout(timeout);
  app.exit(1);
}
