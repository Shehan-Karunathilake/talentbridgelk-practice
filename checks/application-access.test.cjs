const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/^import .*;\s*$/gm, '');
const jobId = '0123456789abcdef01234567';
const user = { id: '12345678-1234-1234-1234-123456789abc', email: 'student@example.invalid' };
const cvUrl = `${user.id}/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.pdf`;
async function run(options = {}) {
  const { role = 'student', token = 'valid', job = { isOpen: true, title: 'Demo', company: 'Demo Company', postedBy: 'employer-test' }, cv = cvUrl, body = { jobId }, endpoint = 'post/', duplicate = false, dbError = false, notificationError = false, profileGone = false, storageError = false, removedDuringCheck = false } = options;
  const handlers = {}, writes = [], notices = [], queries = [];
  const response = { code: 200, data: null, count: 0, status(n) { this.code = n; return this; }, json(data) { this.data = data; this.count++; return this; } };
  const router = { post: (p, ...f) => { handlers['post'+p] = f; }, get: (p, ...f) => { handlers['get'+p] = f; } };
  const context = {
    process: { env: {} }, console: { warn() {} },
    createClient: () => ({ auth: { getUser: async () => token === 'valid' ? { data: { user } } : { error: { status: 401 } } } }),
    Router: () => router,
    ownedCvPath: (value, id) => typeof value === 'string' && value.startsWith(id + '/') ? value : null,
    signCv: async () => { if (storageError) throw Error('storage'); return 'https://example.invalid/signed'; },
    Profile: { findOne: async (q) => { if (q.userId === 'employer-test') { if (notificationError) throw Error('lookup'); return { email: 'employer@example.invalid' }; } return role === null || (q.role && profileGone) ? null : { role, cvUrl: cv }; } },
    withOpenJob: async (id, write) => removedDuringCheck ? null : write("session"),
    Job: { findById: async (id) => { assert.equal(id, jobId); if (dbError) throw Error('database'); return job; } },
    Application: {
      create: async ([doc], options) => { assert.equal(options.session, "session"); if (duplicate) throw Object.assign(Error('duplicate'), { code: 11000 }); writes.push(doc); return [{ ...doc, status: 'pending' }]; },
      find: (query) => { queries.push(query); return { populate: () => ({ sort: async () => [{ status: 'pending' }] }) }; },
    },
    sendEmail: async (...args) => { notices.push(args); if (notificationError) throw Error('mail'); },
  };
  vm.runInNewContext(read('server/middleware/auth.js').replace(/export const /g, 'var '), context);
  vm.runInNewContext(read('server/routes/applicationRoutes.js').replace(/export default router;?/, ''), context);
  const req = { headers: { authorization: token ? `Bearer ${token}` : '' }, body };
  const chain = handlers[endpoint];
  async function dispatch(index) {
    if (index >= chain.length) return;
    let downstream;
    await chain[index](req, response, () => { downstream = dispatch(index + 1); });
    await downstream;
  }
  await dispatch(0);
  await new Promise(setImmediate);
  return { response, writes, notices, queries };
}
for (const [label, options, code] of [
  ['Visitor cannot apply', { token: '' }, 401],
  ['Invalid session cannot apply', { token: 'invalid' }, 401],
  ['Incomplete account cannot apply', { role: null }, 403],
  ['Employer cannot apply', { role: 'employer' }, 403],
  ['Admin cannot apply', { role: 'admin' }, 403],
  ['Student without CV cannot apply', { cv: '' }, 400],
  ['Missing student profile after auth cannot apply', { profileGone: true }, 403],
  ['Malformed job ID rejected', { body: { jobId: 'bad' } }, 400],
  ['Missing job ID rejected', { body: {} }, 400],
  ['Closed job rejected', { job: { isOpen: false } }, 404],
  ['Job deleted during CV check cannot receive applications', { removedDuringCheck: true }, 404],
  ['Missing job rejected', { job: null }, 404],
  ['Duplicate application returns conflict', { duplicate: true }, 409],
  ['Database error returns safe error', { dbError: true }, 500],
]) test(label, async () => { const r = await run(options); assert.equal(r.response.code, code); assert.equal(r.writes.length, 0); assert.equal(r.notices.length, 0); });
test('Student applies with verified identity and profile CV', async () => { const r = await run({ body: { jobId, studentId: 'ignored', studentEmail: 'ignored', resumeLink: 'ignored', status: 'accepted' } }); assert.equal(r.response.code, 201); assert.equal(r.writes.length, 1); assert.equal(r.writes[0].studentId, user.id); assert.equal(r.writes[0].studentEmail, user.email); assert.equal(r.writes[0].resumeLink, cvUrl); assert.equal(r.response.data.status, 'pending'); assert.equal(r.notices.length, 2); });
test('Notification failures do not turn successful apply into failure', async () => { const r = await run({ notificationError: true }); assert.equal(r.response.code, 201); assert.equal(r.response.count, 1); assert.equal(r.writes.length, 1); });
for (const role of ['employer', 'admin', null]) test(`Application history denied for ${role ?? 'incomplete account'}`, async () => { const r = await run({ role, endpoint: 'get/me' }); assert.equal(r.response.code, 403); assert.equal(r.queries.length, 0); });
test('Student history uses authenticated user ID only', async () => { const r = await run({ endpoint: 'get/me' }); assert.equal(r.response.code, 200); assert.equal(r.queries.length, 1); assert.equal(r.queries[0].studentId, user.id); });

test('Foreign CV reference rejected before application', async () => { const r = await run({ cv: 'other/file.pdf' }); assert.equal(r.response.code,400); assert.equal(r.writes.length,0); });
test('Unavailable private storage blocks application', async () => { const r = await run({ storageError:true }); assert.equal(r.response.code,503); assert.equal(r.writes.length,0); });
