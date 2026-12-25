const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const read = filename => fs.readFileSync(path.join(__dirname, "..", filename), "utf8");
const plain = value => JSON.parse(JSON.stringify(value));
const id = "0123456789abcdef01234567";
const response = () => ({ code: 200, status(n) { this.code = n; return this; }, json(data) { this.data = data; return this; } });

function publicRoutes({ fail = false, rows = [], detail = null } = {}) {
  const handlers = {}, calls = [];
  const chain = result => ({
    sort(value) { calls.push(["sort", value]); return this; },
    skip(value) { calls.push(["skip", value]); return this; },
    limit(value) { calls.push(["limit", value]); return this; },
    maxTimeMS(value) { calls.push(["maxTimeMS", value]); return this; },
    async lean() { if (fail) throw Error("internal database connection detail"); return result; },
  });
  const source = read("server/server.js");
  for (const route of ["/api/jobs", "/api/jobs/:id"]) {
    const start = source.indexOf('app.get("' + route + '",');
    assert.ok(start >= 0);
    const indent = source.slice(source.lastIndexOf("\n", start) + 1, start);
    const closing = "\n" + indent + "});";
    const closingAt = source.indexOf(closing, start);
    assert.ok(closingAt > start);
    const end = closingAt + closing.length;
    vm.runInNewContext(source.slice(start, end), {
      app: { get(name, handler) { handlers[name] = handler; } },
      Job: {
        find(...args) { calls.push(["find", ...args]); return chain(rows); },
        findById(...args) { calls.push(["findById", ...args]); return chain(detail); },
      },
    });
  }
  return {
    calls,
    async run(route, req) {
      const res = response();
      await handlers[route](req, res);
      return res;
    },
  };
}
test("Search punctuation is literal, not a caller-controlled regex", async () => {
  const { run, calls } = publicRoutes();
  assert.equal((await run("/api/jobs", { query: { search: "C++ (React).*" } })).code, 200);
  const query = calls[0][1];
  assert.equal(query.isOpen, true);
  const regex = new RegExp(query.title.$regex, query.title.$options);
  assert.ok(regex.test("C++ (React).*"));
  assert.equal(regex.test("Cxxxx React anything"), false);
});
for (const [name, query] of [
  ["nested filter", { type: { $ne: "internship" } }],
  ["repeated search", { search: ["a", "b"] }],
  ["invalid type", { type: "other" }],
  ["oversized search", { search: "x".repeat(101) }],
  ["oversized location", { location: "x".repeat(101) }],
  ["invalid page", { page: "0" }],
  ["excessive offset", { page: "201" }],
]) test("Reject " + name + " before database query", async () => {
  const { run, calls } = publicRoutes();
  assert.equal((await run("/api/jobs", { query })).code, 400);
  assert.equal(calls.length, 0);
});
test("Paged list uses predictable order, bounded query and public field projection", async () => {
  const rows = Array.from({ length: 25 }, (_, i) => ({ _id: String(i) }));
  const { run, calls } = publicRoutes({ rows });
  const res = await run("/api/jobs", { query: { page: "2", type: "internship", location: " Colombo " } });
  assert.equal(res.code, 200);
  assert.equal(res.data.page, 2);
  assert.equal(res.data.jobs.length, 24);
  assert.equal(res.data.hasMore, true);
  assert.deepEqual(plain(calls[0][1]), { isOpen: true, type: "internship", location: "Colombo" });
  assert.doesNotMatch(calls[0][2], /postedBy/);
  assert.deepEqual(plain(calls.slice(1)), [["sort", { createdAt: -1, _id: -1 }], ["skip", 24], ["limit", 25], ["maxTimeMS", 5000]]);
});
test("Legacy array response is bounded", async () => {
  const { run, calls } = publicRoutes({ rows: [{ _id: id }] });
  const res = await run("/api/jobs", { query: {} });
  assert.ok(Array.isArray(res.data));
  assert.ok(calls.some(c => c[0] === "limit" && c[1] === 100));
});
test("Malformed job ID rejected without querying", async () => {
  const { run, calls } = publicRoutes();
  assert.equal((await run("/api/jobs/:id", { params: { id: "not-an-id" } })).code, 400);
  assert.equal(calls.length, 0);
});
test("Public job detail excludes owner reference and preserves closed job visibility", async () => {
  const { run, calls } = publicRoutes({ detail: { _id: id, isOpen: false } });
  assert.equal((await run("/api/jobs/:id", { params: { id } })).data.isOpen, false);
  assert.doesNotMatch(calls[0][2], /postedBy/);
});
test("Database failures do not leak internal error details", async () => {
  const { run } = publicRoutes({ fail: true });
  for (const [route, req] of [["/api/jobs", { query: {} }], ["/api/jobs/:id", { params: { id } }]]) {
    const res = await run(route, req);
    assert.equal(res.code, 503);
    assert.doesNotMatch(res.data.message, /internal|connection detail/);
  }
});
function routerHarness(filename, extra) {
  const handlers = {};
  const router = { use() {} };
  for (const method of ["get", "post", "patch", "delete", "put"]) router[method] = (url, ...fns) => { handlers[method + url] = fns.at(-1); };
  vm.runInNewContext(read(filename).replace(/^import .*;\s*$/gm, "").replace(/export default router;?/, ""), {
    Router: () => router, requireAuth() {}, requireRole() {}, ...extra,
  });
  return async (route, req) => {
    const res = response();
    await handlers[route](req, res);
    return res;
  };
}
test("Admin user list projects only ID, email and role", async () => {
  let projection;
  const run = routerHarness("server/routes/adminRoutes.js", {
    Profile: { find(query, fields) { projection = fields; return { sort: () => ({ lean: async () => [] }) }; } },
  });
  assert.equal((await run("get/users", {})).code, 200);
  assert.equal(projection, "_id email role");
});
test("Employer applicant list never returns private storage path or student ID", async () => {
  const app = { _id: id, studentEmail: "demo@example.invalid", studentId: "student", resumeLink: "private-object", status: "pending" };
  const run = routerHarness("server/routes/employerRoutes.js", {
    Job: { findOne: async () => ({ _id: id }) },
    Application: { find: () => ({ sort: () => ({ lean: async () => [app] }) }) },
    ownedCvPath: value => value === "private-object" ? value : null,
  });
  for (const role of ["employer", "admin"]) {
    const res = await run("get/jobs/:id/applications", { params: { id }, user: { id: "owner" }, role });
    assert.equal(res.data[0].hasCv, role === "employer");
    assert.equal(Object.hasOwn(res.data[0], "resumeLink"), false);
    assert.equal(Object.hasOwn(res.data[0], "studentId"), false);
  }
});
test("Added indexes match sorted listing, history and saved-job cleanup queries", () => {
  const jobs = read("server/models/Job.js"), apps = read("server/models/Application.js"), profiles = read("server/models/Profile.js");
  assert.match(jobs, /index\(\{ isOpen: 1, createdAt: -1, _id: -1 \}\)/);
  assert.match(jobs, /index\(\{ postedBy: 1, createdAt: -1 \}\)/);
  assert.match(apps, /index\(\{ studentId: 1, createdAt: -1 \}\)/);
  assert.match(apps, /index\(\{ job: 1, studentId: 1 \}, \{ unique: true \}\)/);
  assert.match(profiles, /index\(\{ savedJobs: 1 \}\)/);
});

test("Mode and category filters apply before paginating by pay", async () => {
  const { run, calls } = publicRoutes();
  const res = await run("/api/jobs", { query: { page:"2", workMode:"Hybrid", category:"Data", sort:"stipend" } });
  assert.equal(res.code, 200);
  assert.deepEqual(plain(calls[0][1]), { isOpen:true, workMode:"Hybrid", category:"Data" });
  assert.match(calls[0][2], /workMode category/);
  assert.deepEqual(plain(calls[1]), ["sort", { stipend:-1, _id:-1 }]);
  assert.deepEqual(plain(calls[2]), ["skip", 24]);
});

test("Reject unsupported or repeated listing filters", async () => {
  for (const query of [{workMode:["Remote"]},{category:"Invalid"},{sort:"company"}]) {
    const { run, calls } = publicRoutes();
    assert.equal((await run("/api/jobs", { query })).code, 400);
    assert.equal(calls.length, 0);
  }
});
