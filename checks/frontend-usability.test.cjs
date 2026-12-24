const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../client/src/lib/remoteData.js"), "utf8");
const helpers = {};
vm.runInNewContext(source.replace(/^export /gm, "") +
  "\nObject.assign(helpers, {readWithDeadline, requireRecords, normalizeJobForm});",
  { helpers, AbortController, setTimeout, clearTimeout, Promise, Error });
const { readWithDeadline, requireRecords, normalizeJobForm } = helpers;

test("A successful read returns its data unchanged", async () => {
  const records = [{ _id: "123" }];
  assert.equal(await readWithDeadline(async () => records, undefined, 100), records);
});
test("A hung read is bounded and its signal is aborted", async () => {
  let signal;
  await assert.rejects(readWithDeadline(s => { signal = s; return new Promise(() => {}); }, undefined, 20), /timed out/);
  assert.equal(signal.aborted, true);
});
test("External cancellation rejects even if client ignores AbortSignal", async () => {
  const controller = new AbortController();
  let signal;
  const pending = readWithDeadline(s => { signal = s; return new Promise(() => {}); }, controller.signal, 1000);
  await Promise.resolve();
  controller.abort();
  await assert.rejects(pending, /cancelled/);
  assert.equal(signal.aborted, true);
});
test("Cancelled read never calls the loader", async () => {
  const controller = new AbortController();
  controller.abort();
  let calls = 0;
  await assert.rejects(readWithDeadline(() => { calls++; }, controller.signal, 100), /cancelled/);
  assert.equal(calls, 0);
});
test("Network errors are not converted to empty arrays", async () => {
  await assert.rejects(readWithDeadline(async () => { throw Error("connection failed"); }, undefined, 100), /connection failed/);
});
test("Empty list is valid but malformed server results are not", () => {
  assert.equal(requireRecords([]).length, 0);
  assert.equal(requireRecords([{ _id: "abc" }]).length, 1);
  for (const value of [null, {}, [null], [{ title: "No ID" }], [{ _id: 123 }]]) {
    assert.throws(() => requireRecords(value), /Unexpected server response/);
  }
});
const form = { title: " React Intern ", company: " Acme ", location: " Colombo ", type: "internship", stipend: "", skills: " React, CSS , React, , " };
test("Job form trims required fields and removes duplicate skills", () => {
  const result = normalizeJobForm(form);
  assert.equal(result.title, "React Intern");
  assert.equal(result.company, "Acme");
  assert.equal(result.location, "Colombo");
  assert.deepEqual(Array.from(result.skills), ["React", "CSS"]);
});
test("Whitespace-only required job fields are rejected", () => {
  for (const field of ["title", "company", "location"]) assert.throws(() => normalizeJobForm({ ...form, [field]: "  " }), /Enter a job title/);
});
test("Invalid job type is rejected", () => {
  assert.throws(() => normalizeJobForm({ ...form, type: "unknown" }), /valid job type/);
});
test("Negative or nonfinite stipend is rejected", () => {
  for (const stipend of ["-1", "Infinity", "not a number"]) assert.throws(() => normalizeJobForm({ ...form, stipend }), /non-negative/);
});
test("Blank and zero stipend preserve existing create/edit semantics", () => {
  assert.equal(normalizeJobForm(form).stipend, undefined);
  assert.equal(normalizeJobForm(form, true).stipend, 0);
  assert.equal(normalizeJobForm({ ...form, stipend: "0" }).stipend, 0);
  assert.equal(normalizeJobForm({ ...form, stipend: "25000.50" }).stipend, 25000.5);
});
