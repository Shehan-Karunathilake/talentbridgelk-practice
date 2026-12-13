const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/^import .*;\s*$/gm, '');
const response = () => ({ code: 200, data: null, status(n) { this.code = n; return this; }, json(data) { this.data = data; return this; } });
const identity = { id: 'demo-id', email: 'demo@example.invalid' };
function middleware({ profile = null, authError = null, dbError = false } = {}) {
  const context = { process: { env: {} }, createClient: () => ({ auth: { getUser: async () => ({ data: { user: authError ? null : identity }, error: authError }) } }), Profile: { findOne: async () => { if (dbError) throw Error('database'); return profile; } } };
  vm.runInNewContext(read('server/middleware/auth.js').replace(/export const /g, 'var '), context);
  return context;
}
async function checkMiddleware(options, kind = 'requireAuth', token = 'demo') {
  const m = middleware(options), res = response(), req = { headers: { authorization: token ? `Bearer ${token}` : '' } };
  let next = false;
  await m[kind](req, res, () => { next = true; });
  return { req, res, next };
}
test('Missing token rejected', async () => { const r = await checkMiddleware({}, 'requireAuth', ''); assert.equal(r.res.code, 401); assert.equal(r.next, false); });
test('Invalid session rejected', async () => { const r = await checkMiddleware({ authError: { status: 401 } }); assert.equal(r.res.code, 401); assert.equal(r.next, false); });
test('Auth service error does not grant access', async () => { const r = await checkMiddleware({ authError: { status: 503 } }); assert.equal(r.res.code, 503); assert.equal(r.next, false); });
test('Missing profile blocked from normal APIs', async () => { const r = await checkMiddleware({}); assert.equal(r.res.code, 403); assert.equal(r.res.data.code, 'PROFILE_REQUIRED'); assert.equal(r.next, false); assert.equal(r.req.role, undefined); });
test('Identity-only setup available before profile creation', async () => { const r = await checkMiddleware({}, 'requireIdentity'); assert.equal(r.next, true); assert.equal(r.req.user.id, identity.id); });
test('Database failure does not fall back to student', async () => { const r = await checkMiddleware({ dbError: true }); assert.equal(r.res.code, 503); assert.equal(r.next, false); });
for (const role of ['student', 'employer', 'admin']) {
  test(`Existing ${role} role preserved`, async () => { const r = await checkMiddleware({ profile: { role } }); assert.equal(r.next, true); assert.equal(r.req.role, role); });
}
test('Invalid stored role blocked', async () => { const r = await checkMiddleware({ profile: { role: 'unknown' } }); assert.equal(r.res.code, 403); assert.equal(r.next, false); });
test('Student cannot access admin middleware', () => { const m = middleware(); const res = response(); let next = false; m.requireRole('admin')({ role: 'student' }, res, () => { next = true; }); assert.equal(res.code, 403); assert.equal(next, false); });
function routes(Profile) {
  const handlers = {}, router = {};
  for (const method of ['get','post','put']) router[method] = (p, ...fns) => { handlers[method+p] = fns.at(-1); };
  vm.runInNewContext(read('server/routes/profileRoutes.js').replace(/export default router;?/, ''), { Router: () => router, Profile, requireIdentity: () => {}, requireAuth: () => {}, requireRole: () => () => {} });
  return handlers;
}
async function call(Profile, endpoint, body = {}) {
  const res = response(); await routes(Profile)[endpoint]({ user: identity, body }, res); return res;
}
test('Missing profile is explicit, not a default role', async () => { const r = await call({ findOne: async () => null }, 'get/me'); assert.equal(r.code, 200); assert.equal(r.data.role, null); assert.equal(r.data.profileRequired, true); });
test('Profile lookup service failure is retryable', async () => { const r = await call({ findOne: async () => { throw Error('db'); } }, 'get/me'); assert.equal(r.code, 503); });
test('Existing admin cannot be downgraded by setup', async () => { const r = await call({ findOne: async () => ({ role: 'admin' }), create: async () => assert.fail('unexpected write') }, 'post/', { role: 'student' }); assert.equal(r.data.role, 'admin'); });
test('New profile cannot request admin role', async () => { const r = await call({ findOne: async () => null, create: async () => assert.fail('unexpected write') }, 'post/', { role: 'admin' }); assert.equal(r.code, 400); });
test('Employer setup requires company name', async () => { const r = await call({ findOne: async () => null, create: async () => assert.fail('unexpected write') }, 'post/', { role: 'employer', companyName: ' ' }); assert.equal(r.code, 400); });
test('New student setup uses verified identity', async () => { const r = await call({ findOne: async () => null, create: async (data) => data }, 'post/', { role: 'student', userId: 'other', email: 'other@example.invalid' }); assert.equal(r.code, 201); assert.equal(r.data.userId, identity.id); assert.equal(r.data.email, identity.email); assert.equal(r.data.role, 'student'); });
test('Employer company name trimmed', async () => { const r = await call({ findOne: async () => null, create: async (data) => data }, 'post/', { role: 'employer', companyName: ' Demo Company ' }); assert.equal(r.code, 201); assert.equal(r.data.companyName, 'Demo Company'); });
test('Concurrent duplicate setup returns existing profile', async () => { let n = 0; const r = await call({ findOne: async () => ++n === 1 ? null : { role: 'student' }, create: async () => { const e = Error('duplicate'); e.code = 11000; throw e; } }, 'post/', { role: 'employer', companyName: 'Demo' }); assert.equal(r.code, 200); assert.equal(r.data.role, 'student'); });
test('Setup database failure is not a success response', async () => { const r = await call({ findOne: async () => null, create: async () => { throw Error('db'); } }, 'post/', { role: 'student' }); assert.equal(r.code, 503); });
