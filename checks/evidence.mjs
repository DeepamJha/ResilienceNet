import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

function read(filename) {
  return readFileSync(
    new URL("../docs/evidence/" + filename, import.meta.url),
    "utf8",
  ).trim();
}
for (const file of ["race.json", "rn.json", "rn-conditional.json"]) {
  const { summary, trials } = JSON.parse(read(file));
  assert.equal(trials.length, 10);
  const durations = [];
  for (const { results, owner } of trials) {
    assert.equal(results.length, 20);
    assert.equal(new Set(results.map((r) => r.index)).size, 20);
    assert.deepEqual(
      results.filter((r) => r.status === 200).map((r) => r.index),
      [owner],
    );
    assert.equal(results.filter((r) => r.status === 409).length, 19);
    durations.push(...results.map((r) => r.ms));
  }
  durations.sort((a, b) => a - b);
  assert.equal(
    durations[Math.ceil(0.95 * durations.length) - 1],
    summary.p95ms,
  );
  console.log(file, durations.length, "attempts, p95 ms", summary.p95ms);
}
const rows = read("load.ndjson")
  .split(/\r?\n/)
  .map((line) => JSON.parse(line));
assert.equal(rows.length, 8);
for (const mode of ["write", "replay"]) {
  const group = rows.filter((r) => r.mode === mode);
  assert.deepEqual(
    group.map((r) => r.trial),
    [0, 1, 2, 3],
  );
  for (const r of group) {
    assert.equal(r.connections, 4);
    assert.ok(r.seconds >= (r.trial ? 30 : 3) - 0.1);
    assert.equal(r.created + r.duplicates, r.statusCodeStats["200"].count);
    assert.equal(r.delta - r.created, r.unacknowledged);
    assert.ok(r.unacknowledged >= 0);
    if (mode === "replay") assert.equal(r.delta, 0);
    else assert.equal(r.duplicates, 0);
    if (r.trial)
      console.log(
        mode,
        r.trial,
        r.successRps.toFixed(1),
        r.p50.toFixed(2),
        r.p95.toFixed(2),
        r.created,
        r.duplicates,
        r.delta,
        r.unacknowledged,
        r.conflicts,
        r.other,
        r.errors,
        r.timeouts,
      );
  }
}
