const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const id = "1234567890abcdef12345678";

function setup(failAt) {
  const calls = [];
  const session = {};
  const routes = {};
  const router = { use() {}, get() {}, patch() {}, put() {} };
  for (const method of ["delete", "post"]) {
    router[method] = (url, ...handlers) => { routes[method + url] = handlers.at(-1); };
  }
  const record = (name, value) => async (...args) => {
    calls.push([name, ...args]);
    if (name === failAt) throw Error("internal details");
    return value;
  };
  const db = {
    async transaction(fn) {
      try {
        const result = await fn(session);
        calls.push(["commit"]);
        return result;
      } catch (err) {
        calls.push(["abort"]);
        throw err;
      }
    },
  };
  const ctx = {
    Router: () => router, requireAuth() {}, requireIdentity() {}, requireRole() {}, raw() {},
    Job: {
      db, findOneAndDelete: record("job", failAt === "missing" ? null : { _id: id }),
      updateOne: record("lock", { matchedCount: failAt === "missing" ? 0 : 1 }),
    },
    Application: { deleteMany: record("apps") },
    Profile: {
      updateMany: record("profiles"),
      updateOne: async (...args) => {
        calls.push(["save", ...args]);
        return { matchedCount: args[1].$pull && failAt !== "saved" ? 0 : 1 };
      },
    },
  };
  function load(file) {
    const src = fs.readFileSync(path.join(__dirname, "../server", file), "utf8")
      .replace(/^import .*;\s*$/gm, "").replace(/export default router;?/, "").replace(/^export /gm, "");
    vm.runInNewContext(src, ctx);
  }
  load("utils/jobWrites.js");
  async function run(route, role, key = id) {
    load("routes/" + route + "Routes.js");
    const req = { params: { id: key, jobId: key }, role, user: { id: "me" }, body: { postedBy: "other" } };
    const res = { code: 200, status(n) { this.code = n; return this; }, json(v) { this.data = v; } };
    await routes[route === "profile" ? "post/saved/:jobId" : "delete/jobs/:id"](req, res);
    return res;
  }
  return { run, calls, session };
}

for (const role of ["admin", "employer"]) {
  test(role + " delete scopes all three writes to one job and session", async () => {
    const { run, calls, session } = setup();
    assert.equal((await run(role, role)).code, 200);
    for (const call of calls.slice(0, 3)) assert.equal(call.at(-1).session, session);
    assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
      ["job", role === "admin" ? { _id: id } : { _id: id, postedBy: "me" }, { session }],
      ["apps", { job: id }, { session }],
      ["profiles", { savedJobs: id }, { $pull: { savedJobs: id } }, { session }],
      ["commit"],
    ]);
  });
}
for (const [route, role, key, status] of [
  ["admin", "employer", id, 403], ["employer", "student", id, 403],
  ["admin", "admin", "bad", 400], ["profile", "student", "bad", 400],
]) test(route + " rejects " + role + " with " + status + " before writing", async () => {
  const { run, calls } = setup();
  assert.equal((await run(route, role, key)).code, status);
  assert.equal(calls.length, 0);
});
test("Missing or unowned vacancy skips cleanup", async () => {
  const { run, calls } = setup("missing");
  assert.equal((await run("employer", "employer")).code, 404);
  assert.deepEqual(calls.map(c => c[0]), ["job", "commit"]);
});
for (const step of ["job", "apps", "profiles"]) test("Abort on failure at " + step, async () => {
  const { run, calls } = setup(step);
  const res = await run("admin", "admin");
  assert.equal(res.code, 500);
  assert.doesNotMatch(res.data.message, /internal details/);
  assert.equal(calls.at(-1)[0], "abort");
});
test("Cannot save missing or closed vacancy", async () => {
  const { run, calls } = setup("missing");
  assert.equal((await run("profile", "student")).code, 404);
  assert.deepEqual(calls.map(c => c[0]), ["save", "lock", "commit"]);
});
test("Save requires an open vacancy and a shared session", async () => {
  const { run, calls, session } = setup();
  assert.equal((await run("profile", "student")).data.saved, true);
  assert.equal(calls[1][1].isOpen, true);
  assert.equal(calls[1][1]._id, id);
  assert.equal(calls[1][3].session, session);
  assert.equal(calls[2][3].session, session);
  assert.equal(calls[2][2].$addToSet.savedJobs, id);
  assert.equal(calls[2][1].userId, "me");
});
test("Can remove a previously saved vacancy without reopening it", async () => {
  const { run, calls } = setup("saved");
  assert.equal((await run("profile", "student")).data.saved, false);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][2].$pull.savedJobs, id);
});
test("Admin using employer endpoint is still owner-scoped", async () => {
  const { run, calls } = setup();
  assert.equal((await run("employer", "admin")).code, 200);
  assert.equal(calls[0][1].postedBy, "me");
});
