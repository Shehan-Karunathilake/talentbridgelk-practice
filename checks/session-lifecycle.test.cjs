const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "../client/src/lib/sessionLifecycle.js"), "utf8");
const helpers = {};
vm.runInNewContext(source.replace(/^export function /gm, "function ") +
  "\nObject.assign(helpers, {sessionKey, isExpired, nextSession, isRejectedSession, landingForRole, destinationForRole});", { helpers });
const { sessionKey, isExpired, nextSession, isRejectedSession, landingForRole, destinationForRole } = helpers;
const blank = { session: null, ready: false, generation: 0, error: "" };
const session = (id, token, expires_at = 2000) => ({ user: { id }, access_token: token, expires_at });

test("Initial sign-in invalidates the anonymous verification generation", () => {
  const next = nextSession(blank, session("student", "a"));
  assert.equal(next.ready, true);
  assert.equal(next.generation, 1);
});
test("Identical auth events do not invalidate verified role", () => {
  const initial = nextSession(blank, session("student", "a"));
  assert.equal(nextSession(initial, session("student", "a")).generation, 1);
});
test("Same user's refreshed token requires a new verification generation", () => {
  const initial = nextSession(blank, session("student", "a"));
  assert.equal(nextSession(initial, session("student", "b")).generation, 2);
});
test("Account switch invalidates previous user's verification", () => {
  const initial = nextSession(blank, session("student", "a"));
  assert.equal(nextSession(initial, session("employer", "b")).generation, 2);
  assert.notEqual(sessionKey(session("student", "a")), sessionKey(session("employer", "a")));
});
test("Signing out invalidates the authenticated verification generation", () => {
  const initial = nextSession(blank, session("student", "a"));
  const next = nextSession(initial, null);
  assert.equal(next.generation, 2);
  assert.equal(next.session, null);
});
test("Missing token is never treated as an authenticated session", () => {
  const next = nextSession(blank, { user: { id: "student" } });
  assert.equal(next.session, null);
  assert.match(next.error, /Invalid/);
});
test("Session check failure can retain account identity without granting verification", () => {
  const active = session("student", "a");
  const initial = nextSession(blank, active);
  const failed = nextSession(initial, active, "Unavailable");
  assert.equal(failed.error, "Unavailable");
  assert.equal(failed.session, active);
  assert.equal(failed.generation, initial.generation + 1);
  assert.equal(nextSession(failed, active).generation, failed.generation + 1);
});
test("Expiration uses milliseconds correctly and includes the boundary", () => {
  const active = session("student", "a", 2000);
  assert.equal(isExpired(active, 1999999), false);
  assert.equal(isExpired(active, 2000000), true);
  assert.equal(isExpired(null, 2000000), false);
});
test("401 and the legacy API messages identify rejected sessions", () => {
  assert.equal(isRejectedSession({ status: 401 }), true);
  assert.equal(isRejectedSession({ statusCode: 401 }), true);
  assert.equal(isRejectedSession({ message: "Invalid or expired session" }), true);
  assert.equal(isRejectedSession({ message: "Please sign in first" }), true);
});
test("Temporary service errors or forbidden roles are not expired sessions", () => {
  for (const error of [{ status: 503 }, { status: 403 }, Error("Failed to fetch")]) {
    assert.equal(isRejectedSession(error), false);
  }
});
for (const [role, destination] of [["student", "/jobs"], ["employer", "/employer"], ["admin", "/admin"], [null, "/"]]) {
  test(`Default landing for ${role}`, () => assert.equal(landingForRole(role), destination));
}
test("Student resumes authorized protected routes after reauthentication", () => {
  for (const route of ["/dashboard", "/profile", "/roadmap", "/saved"]) {
    assert.equal(destinationForRole("student", route), route);
  }
});
test("Role-incompatible and external return paths are rejected", () => {
  for (const route of ["/admin", "/employer", "//example.invalid", "https://example.invalid", "/login", undefined]) {
    assert.equal(destinationForRole("student", route), "/jobs");
  }
  assert.equal(destinationForRole("employer", "/admin"), "/employer");
  assert.equal(destinationForRole("admin", "/profile"), "/admin");
  assert.equal(destinationForRole("admin", "/employer"), "/employer");
});
