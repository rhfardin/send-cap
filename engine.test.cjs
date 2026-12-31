const test = require("node:test"),
  assert = require("node:assert/strict");
const { run, info, csv, readCSV } = require("./engine.js");
const eq = assert.deepEqual;
const data = (s, opts) => run(info.columns.join(",") + "\n" + s, opts);
const check = (s, opts) => data(s, opts).map((r) => r.decision);
const bad = (s) => assert.throws(() => data(s));
test("documented decisions", () =>
  eq(
    run(info.example).map((r) => r.decision),
    ["within_cap", "hold", "within_cap"],
  ));
test("quoted CSV and BOM", () =>
  eq(readCSV('\ufeffx,y\r\n"a,b","c""d"', ["x"]), [{ x: "a,b", y: 'c"d' }]));
test("avoid spreadsheet formulas", () =>
  eq(csv([{ a: "=1+1" }]).includes("'=1+1"), true));
test("reject truncated rows and malformed quotes", () => {
  for (const s of ["x,y\na", 'x\n"a', "x,X\na,b"])
    assert.throws(() => readCSV(s, []));
});
test("CLI JSON matches the browser engine", () =>
  eq(
    JSON.parse(
      require("node:child_process").execFileSync(process.execPath, [
        "cli.cjs",
        "example.csv",
        "--json",
      ]),
    ),
    run(info.example),
  ));
test("same-time cap", async () => {
  eq(
    check(
      "a,2026-01-01T09:00:00Z,planned,x\na,2026-01-01T09:00:00Z,planned,y",
      { limit: 1 },
    ),
    ["within_cap", "hold"],
  );
});
test("impossible date", async () => {
  bad("b,2026-02-30T09:00:00Z,planned,c");
});
test("correct expiry", async () => {
  eq(run(info.example)[1].recheck_after, "2026-03-02T12:00:00.000Z");
});
