const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const id = "1234567890abcdef12345678";
const plain = value => JSON.parse(JSON.stringify(value));

function setup({ skills = [" HTML ", "html", null], jobs = [], missing = false, fail = false, savedJobs = [] } = {}) {
  const routes = {};
  const calls = [];
  const session = {};
  const router = {};
  for (const method of ["get", "post", "put"]) router[method] = (url, ...handlers) => {
    routes[method + url] = handlers;
  };
  const requireRole = role => (req, res, next) => {
    if (req.role !== role) res.status(403).json({ message: "Forbidden" });
    else next();
  };
  const profile = missing ? null : { skills, savedJobs };
  const ctx = {
    Router: () => router, requireAuth() {}, requireIdentity() {}, requireRole, raw() {},
    Profile: {
      findOne(query) {
        calls.push(["profile", query]);
        if (fail) throw Error("private database detail");
        return Object.assign(Promise.resolve(profile), { populate: async () => profile });
      },
      async updateOne(...args) {
        calls.push(["update", ...args]);
        if (fail) throw Error("private database detail");
        return { matchedCount: missing ? 0 : 1 };
      },
    },
    Job: {
      find(query) { calls.push(["jobs", query]); return Object.assign(Promise.resolve(jobs), { limit() { return this; }, maxTimeMS() { return this; }, lean() { return this; } }); },
      async findById(key) { calls.push(["job", key]); return jobs[0] || null; },
    },
    async withOpenJob(key, fn) {
      calls.push(["open", key]);
      return jobs[0]?.isOpen ? fn(session) : null;
    },
  };
  for (const file of ["data/roadmap.js", "routes/roadmapRoutes.js"]) {
    const src = fs.readFileSync(path.join(__dirname, "../server", file), "utf8")
      .replace(/^import .*;\s*$/gm, "").replace(/export default router;?/, "").replace(/^export /gm, "");
    vm.runInNewContext(src, ctx);
  }
  const src = fs.readFileSync(path.join(__dirname, "../server/routes/profileRoutes.js"), "utf8")
    .replace(/^import .*;\s*$/gm, "").replace(/export default router;?/, "");
  vm.runInNewContext("(function(){" + src + "})()", ctx);
  async function run(route, { role = "student", key = id, body, query } = {}) {
    const req = { user: { id: "me" }, role, params: { jobId: key }, body, query };
    const res = { code: 200, status(n) { this.code = n; return this; }, json(data) { this.data = data; } };
    let allowed = false;
    const handlers = routes[route];
    handlers[1](req, res, () => { allowed = true; });
    if (allowed) await handlers.at(-1)(req, res);
    return res;
  }
  return { run, calls, session };
}

test("Skill matching ignores case, whitespace, duplicate and malformed requirements", async () => {
  const { run } = setup({ jobs: [{ skills: ["html", " HTML ", "React", " react ", null, 3, " "] }] });
  const { data } = await run("get/:jobId");
  assert.equal(data.matchPercent, 50);
  assert.deepEqual(plain(data.matched), ["html"]);
  assert.equal(data.missing.length, 1);
  assert.equal(data.missing[0].skill, "React");
  assert.equal(data.missing[0].resource.url, "https://react.dev/learn");
});
test("Roadmap counts each missing skill once per vacancy and avoids prototype keys", async () => {
  const { run, calls } = setup({ jobs: [
    { skills: ["React", "react", "constructor", "HTML"] },
    { skills: [" react ", "A  B", "a b"] }, { skills: null },
  ] });
  const { data } = await run("get/summary/all");
  assert.equal(data.totalJobs, 3);
  assert.equal(data.jobsWithSkills, 2);
  assert.deepEqual(plain(data.mySkills), ["HTML"]);
  assert.deepEqual(plain(data.missing.map(x => [x.skill, x.jobsRequiring])), [["React", 2], ["A B", 1], ["constructor", 1]]);
  assert.equal(data.missing[2].resource, null);
  assert.deepEqual(plain(calls[1][1]), { isOpen: true });
});
test("No required skills is not reported as 100% match", async () => {
  const { run } = setup({ jobs: [{ skills: null }] });
  assert.equal((await run("get/:jobId")).data.matchPercent, null);
});
test("No available jobs produces an explicit empty roadmap", async () => {
  const { data } = await setup().run("get/summary/all");
  assert.equal(data.totalJobs, 0);
  assert.equal(data.jobsWithSkills, 0);
});
for (const route of ["get/:jobId", "get/summary/all", "get/saved", "put/saved/:jobId"]) {
  test(route + " rejects employer accounts", async () => {
    const { run, calls } = setup();
    assert.equal((await run(route, { role: "employer" })).code, 403);
    assert.equal(calls.length, 0);
  });
}
test("Missing student profile yields 404 instead of empty roadmap", async () => {
  assert.equal((await setup({ missing: true }).run("get/summary/all")).code, 404);
});
test("Malformed job ID is rejected before database access", async () => {
  const { run, calls } = setup();
  assert.equal((await run("get/:jobId", { key: "bad" })).code, 400);
  assert.equal(calls.length, 0);
});
test("Database errors are retryable and do not expose internals", async () => {
  const res = await setup({ fail: true }).run("get/summary/all");
  assert.equal(res.code, 503);
  assert.doesNotMatch(res.data.message, /private/);
});
test("Saved list ignores dangling and duplicate entries but retains closed vacancies", async () => {
  const { run } = setup({ savedJobs: [null, { _id: id, isOpen: false }, { _id: id, isOpen: false }] });
  assert.deepEqual(plain((await run("get/saved")).data), [{ _id: id, isOpen: false }]);
});
test("Repeated explicit save uses the same idempotent add and job transaction", async () => {
  const { run, calls, session } = setup({ jobs: [{ isOpen: true }] });
  for (let i = 0; i < 2; i++) assert.equal((await run("put/saved/:jobId", { body: { saved: true } })).data.saved, true);
  const writes = calls.filter(c => c[0] === "update");
  assert.equal(writes.length, 2);
  for (const write of writes) {
    assert.deepEqual(plain(write[1]), { userId: "me", role: "student" });
    assert.deepEqual(plain(write[2]), { $addToSet: { savedJobs: id } });
    assert.equal(write[3].session, session);
  }
});
test("Repeated explicit removal never adds a job again", async () => {
  const { run, calls } = setup();
  for (let i = 0; i < 2; i++) assert.equal((await run("put/saved/:jobId", { body: { saved: false } })).data.saved, false);
  assert.equal(calls.length, 2);
  for (const write of calls) assert.deepEqual(plain(write[2]), { $pull: { savedJobs: id } });
});
test("A closed or missing vacancy cannot be newly saved", async () => {
  const { run, calls } = setup({ jobs: [{ isOpen: false }] });
  assert.equal((await run("put/saved/:jobId", { body: { saved: true } })).code, 404);
  assert.equal(calls.length, 1);
});
test("Explicit saved state must be boolean", async () => {
  const { run, calls } = setup();
  assert.equal((await run("put/saved/:jobId", { body: { saved: "false" } })).code, 400);
  assert.equal(calls.length, 0);
});


test("Recommendations rank all matching jobs before pagination", async () => {
  const jobs = Array.from({length: 25}, (_, i) => ({_id: String(i), skills: ["HTML", "CSS"]}));
  jobs.push({_id: "best", skills: [" html ", "HTML"]}, {_id: "unknown", skills: []});
  const {run} = setup({jobs});
  const first = await run("get/recommendations");
  assert.equal(first.data.jobs[0]._id, "best");
  assert.equal(first.data.jobs[0].matchPercent, 100);
  assert.equal(first.data.jobs.length, 24);
  assert.equal(first.data.hasMore, true);
  const second = await run("get/recommendations", {query: {page: "2"}});
  assert.equal(second.data.jobs.length, 2);
  assert.equal(second.data.hasMore, false);
});
test("Recommendations use profile identity, literal search and threshold", async () => {
  const {run,calls} = setup({jobs: [{skills:["HTML","CSS"]},{skills:["HTML"]}]});
  const {data} = await run("get/recommendations", {query:{minMatch:"75", search:"a.*", category:"Frontend"}});
  assert.equal(data.jobs.length, 1);
  assert.equal(calls[0][1].userId, "me");
  assert.equal(calls[1][1].title.$regex, "a\\.\\*");
  assert.equal(calls[1][1].isOpen, true);
  assert.equal(calls[1][1].category, "Frontend");
});
test("Recommendations reject non-students and malformed filters", async () => {
  const {run,calls} = setup();
  assert.equal((await run("get/recommendations", {role:"employer"})).code, 403);
  assert.equal((await run("get/recommendations", {query:{minMatch:{}}})).code, 400);
  assert.equal(calls.length, 0);
});
test("Career demand is scoped to selected category", async () => {
  const {run,calls} = setup({jobs:[{skills:["Docker"]}]});
  const {data} = await run("get/summary/all", {query:{category:"DevOps"}});
  assert.equal(data.missing[0].skill, "Docker");
  assert.deepEqual(plain(calls[1][1]), {isOpen:true, category:"DevOps"});
});

test("Market progress counts unique required profile skills, not unrelated skills", async () => {
  const {run}=setup({skills:["SQL","HTML"],jobs:[{skills:["sql","Apache Spark"]},{skills:["SQL","Snowflake"]}]});
  const {data}=await run("get/summary/all");
  assert.deepEqual(plain(data.matched),[{skill:"sql",jobsRequiring:2}]);
  assert.equal(data.missing.length,2);
  assert.equal(data.missing[0].resource.url,"https://spark.apache.org/docs/latest/");
});
