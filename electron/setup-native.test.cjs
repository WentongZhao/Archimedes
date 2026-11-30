const test = require("node:test");
const assert = require("node:assert/strict");
const { setupNative } = require("../scripts/setup-native.cjs");

test("verified Electron terminal skips rebuild", () => {
  let calls = 0;
  assert.equal(setupNative({ platform: "win32", binary: () => "electron", log() {}, spawn(_file, args, options) {
    calls++;
    assert.ok(args[0].endsWith("probe-native.cjs"));
    assert.equal(options.env.ELECTRON_RUN_AS_NODE, "1");
    assert.equal(options.timeout, 20000);
    return { status: 0, stdout: "ARCHIMEDES_NATIVE_OK" };
  } }), 0);
  assert.equal(calls, 1);
});

for (const failure of [{ status: 1 }, { status: 0, stdout: "" }, { status: null, error: new Error("timeout") }]) {
  test(`failed or inconclusive probe rebuilds: ${JSON.stringify(failure)}`, () => {
    let calls = 0;
    assert.equal(setupNative({ platform: "win32", binary: () => "electron", log() {}, spawn(_file, args) {
      calls++;
      if (calls === 1) return failure;
      assert.ok(args.includes("node-pty"));
      return { status: 7 };
    } }), 7);
    assert.equal(calls, 2);
  });
}

test("missing runtime and other platforms retain source rebuild", () => {
  for (const platform of ["win32", "darwin", "linux"]) {
    let calls = 0;
    assert.equal(setupNative({ platform, binary() { throw new Error("missing runtime"); }, log() {}, spawn(_file, args) {
      calls++;
      assert.ok(args.includes("node-pty"));
      return { status: 0 };
    } }), 0);
    assert.equal(calls, 1);
  }
});
