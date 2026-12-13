const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../server/routes/profileRoutes.js'), 'utf8');
async function run(body, missing = false) {
  const handlers = {};
  const router = {};
  for (const method of ['get', 'post', 'put']) router[method] = (p, ...fns) => { handlers[method+p] = fns.at(-1); };
  let call;
  const Profile = { findOneAndUpdate: async (...args) => { call = JSON.parse(JSON.stringify(args)); return missing ? null : { _id:'demo', ...call[1].$set }; } };
  vm.runInNewContext(src.replace(/^import .*;\s*$/gm, '').replace(/export default router;?/, ''), { Router: () => router, Profile, requireIdentity: () => {}, requireAuth: () => {}, requireRole: () => () => {} });
  const res = { code: 200, data: null, status(n) { this.code=n; return this; }, json(data) { this.data=data; return this; } };
  await handlers['put/me']({body, user:{id:'demo-id', email:'student@example.invalid'}}, res);
  return {res, call};
}
test('CV-only update leaves unrelated fields absent', async () => {
  const {res,call}=await run({cvUrl:'https://example.invalid/cv.pdf'});
  assert.equal(res.code,200); assert.deepEqual(call[1].$set,{cvUrl:'https://example.invalid/cv.pdf',email:'student@example.invalid'});
});
test('Profile update preserves omitted CV and skills', async () => {
  const {res,call}=await run({name:' Demo '}); assert.equal(res.code,200); assert.deepEqual(call[1].$set,{name:'Demo',email:'student@example.invalid'});
});
test('Empty profile fields rejected without writes', async () => {
  const {res,call}=await run({name:' ',degree:'',university:'',skills:[]}); assert.equal(res.code,400); assert.equal(call,undefined);
});
test('Malformed skills rejected', async () => {
  const {res,call}=await run({skills:'React'}); assert.equal(res.code,400); assert.equal(call,undefined);
});
test('Skills normalized, exact duplicates removed', async () => {
  const {res,call}=await run({skills:[' React ','React','']}); assert.equal(res.code,200); assert.deepEqual(call[1].$set.skills,['React']);
});
test('Explicit empty skills array is allowed', async () => {
  const {res,call}=await run({skills:[]}); assert.equal(res.code,200); assert.deepEqual(call[1].$set.skills,[]);
});
test('Role and user ID are not editable', async () => {
  const {res,call}=await run({name:'Demo',role:'admin',userId:'other'}); assert.equal(res.code,200); assert.deepEqual(call[0],{userId:'demo-id',role:'student'}); assert.equal(call[1].$set.role,undefined); assert.equal(call[1].$set.userId,undefined);
});
test('Missing/non-student profile returns 404; no upsert', async () => {
  const {res,call}=await run({name:'Demo'},true); assert.equal(res.code,404); assert.equal(call[2].upsert,undefined);
});
test('Empty update rejected without writes', async () => {
  const {res,call}=await run({}); assert.equal(res.code,400); assert.equal(call,undefined);
});
