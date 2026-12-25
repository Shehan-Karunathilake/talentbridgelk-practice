const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const id = "0123456789abcdef01234567";
const valid = { title: " Intern ", company: " Test ", location: " Kandy ", type: "internship", skills: [" JS ", "JS"], stipend: 0 };
const source = fs.readFileSync(path.join(__dirname, "../server/routes/employerRoutes.js"), "utf8")
  .replace(/^import .*;\s*$/gm, "").replace("export default router;", "");

function setup({ owner = "me", open = true, state = "pending", conflict = false, mailFails = false } = {}) {
  const routes = {};
  const calls = [];
  let guard;
  const router = { use(auth, roles) { guard = roles; } };
  for (const verb of ["get", "post", "patch", "delete"]) {
    router[verb] = (url, ...handlers) => { routes[verb + url] = handlers.at(-1); };
  }
  const job = { _id: id, postedBy: owner, isOpen: open, title: "Test" };
  const app = { _id: id, job: id, status: state, studentEmail: "test@example.invalid" };
  const match = q => q._id === id && q.postedBy === owner;
  vm.runInNewContext(source, {
    Router: () => router, requireAuth() {}, requireRole: (...roles) => role => roles.includes(role),
    console: { warn() {} },
    sendEmail: async () => { calls.push("mail"); if (mailFails) throw Error("mail"); },
    Job: {
      create: async data => { calls.push("create"); return data; },
      findOne: async q => match(q) ? job : null,
      findOneAndUpdate: async (q, update) => {
        if (!match(q) || q.isOpen !== open) return null;
        calls.push("job");
        return { ...job, ...update.$set };
      },
    },
    Application: {
      findById: async () => ({ ...app }),
      findOneAndUpdate: async (q, update) => {
        if (conflict || q._id !== id || q.job !== id || q.status !== app.status) return null;
        calls.push("decision");
        return Object.assign(app, update.$set);
      },
    },
  });
  return async (route, body, key = id, role = "employer") => {
    const res = { code: 200, calls, status(n) { this.code = n; return this; }, json(data) { this.data = data; } };
    if (!guard(role)) return res.status(403);
    await routes[route]({ params: { id: key }, user: { id: "me" }, body }, res);
    await new Promise(setImmediate);
    return res;
  };
}
const create = "post/jobs";
const edit = "patch/jobs/:id";
const close = "patch/jobs/:id/close";
const decide = "patch/applications/:id/status";

test("Employer creates a normalized vacancy under their own ID", async () => {
  const r = await setup()(create, valid);
  assert.equal(r.code, 201);
  assert.equal(r.data.postedBy, "me");
  assert.equal(r.data.title, "Intern");
  assert.deepEqual([...r.data.skills], ["JS"]);
});
for (const [field, bad] of Object.entries({ title: " ", company: " ", location: "", type: "other", stipend: -1, skills: [2], postedBy: "foreign", isOpen: false })) {
  test("Reject invalid or protected field " + field, async () => {
    const r = await setup()(create, { ...valid, [field]: bad });
    assert.equal(r.code, 400);
    assert.deepEqual(r.calls, []);
  });
}
for (const [name, route, body, options, code] of [
  ["Owner edits", edit, { title: "New" }, {}, 200],
  ["Owner closes", close, {}, {}, 200],
  ["No ownership transfer", edit, { postedBy: "other" }, {}, 400],
  ["No reopening through edit", edit, { isOpen: true }, {}, 400],
  ["No empty edits", edit, {}, {}, 400],
  ["Closed vacancy edit blocked", edit, { title: "New" }, { open: false }, 404],
  ["Repeat close blocked", close, {}, { open: false }, 404],
  ["Foreign edit blocked", edit, { title: "New" }, { owner: "other" }, 404],
  ["Foreign close blocked", close, {}, { owner: "other" }, 404],
  ["Foreign decision blocked", decide, { status: "rejected" }, { owner: "other" }, 404],
  ["Unsupported status blocked", decide, { status: "pending" }, {}, 400],
  ["Stale decision blocked", decide, { status: "shortlisted" }, { conflict: true }, 409],
]) test(name, async () => {
  const r = await setup(options)(route, body);
  assert.equal(r.code, code);
  if (code !== 200) assert.deepEqual(r.calls, []);
  else if (route === close) assert.equal(r.data.isOpen, false);
  else assert.equal(r.data.title, "New");
});
for (const state of ["pending", "shortlisted", "accepted", "rejected"]) {
  for (const status of ["shortlisted", "rejected", "accepted"]) {
    test(state + " to " + status, async () => {
      const ok = ["pending-shortlisted", "pending-rejected", "shortlisted-accepted", "shortlisted-rejected"].includes(state + "-" + status);
      const r = await setup({ state })(decide, { status });
      assert.equal(r.code, ok ? 200 : 409);
      assert.deepEqual(r.calls, ok ? ["decision", "mail"] : []);
      if (ok) assert.equal(r.data.status, status);
    });
  }
}
test("Closed vacancy can still be reviewed when email delivery fails", async () => {
  const r = await setup({ open: false, mailFails: true })(decide, { status: "shortlisted" });
  assert.equal(r.code, 200);
  assert.deepEqual(r.calls, ["decision", "mail"]);
});
test("Repeat decision sends one email", async () => {
  const run = setup();
  await run(decide, { status: "shortlisted" });
  const r = await run(decide, { status: "shortlisted" });
  assert.equal(r.code, 409);
  assert.deepEqual(r.calls, ["decision", "mail"]);
});
test("Invalid ID rejected", async () => assert.equal((await setup()(close, {}, "bad")).code, 400));
test("Students cannot manage jobs", async () => assert.equal((await setup()(edit, valid, id, "student")).code, 403));

test("Employers can set and clear optional job filters", async () => {
  const r = await setup()(create, { ...valid, workMode:"Remote", category:"Data" });
  assert.equal(r.code, 201);
  assert.equal(r.data.workMode, "Remote");
  assert.equal(r.data.category, "Data");
  const updated = await setup()(edit, { workMode:"", category:"" });
  assert.equal(updated.code, 200);
  assert.equal(updated.data.workMode, "");
  assert.equal(updated.data.category, "");
});

test("Invalid job categories and work modes fail before saving", async () => {
  for (const fields of [{category:"Accounting"}, {workMode:["Remote"]}]) {
    const r = await setup()(create, { ...valid, ...fields });
    assert.equal(r.code, 400);
    assert.deepEqual(r.calls, []);
  }
});
