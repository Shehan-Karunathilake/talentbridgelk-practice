const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/^import .*;\s*$/gm, '').replace(/export default router;?/, '').replace(/export (const|async function|function) /g, '$1 ');
const student = '12345678-1234-1234-1234-123456789abc';
const other = '87654321-4321-4321-4321-cba987654321';
const id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const object = `${student}/${id}.pdf`;
const origin = 'https://demo.supabase.co';
const legacy = `${origin}/storage/v1/object/public/cvs/${student}/cv.pdf?t=123`;
const pdf = Buffer.from('%PDF-1.7\nexample');
function helper(options = {}) {
  const calls = [];
  const ctx = { Buffer, URL, process: { env: { SUPABASE_URL: origin, SUPABASE_SECRET_KEY: 'sb_secret_TEST_ONLY', CV_ALLOW_LEGACY: options.legacy ? 'true' : 'false' } }, randomUUID: () => id,
    createClient: () => ({ storage: {
      getBucket: async () => ({ data: { public: Boolean(options.publicBucket) } }),
      from: (name) => ({
        upload: async (...args) => { calls.push(['upload', name, ...args]); return options.fail ? { error: {} } : { data: {} }; },
        createSignedUrl: async (...args) => { calls.push(['sign', name, ...args]); return options.fail ? { error: {} } : { data: { signedUrl: 'https://demo.supabase.co/signed' } }; },
      }),
    } }),
  };
  vm.runInNewContext(read('server/utils/cvStorage.js'), ctx);
  return { ctx, calls };
}
test('Versioned object belongs to verified student namespace', () => assert.equal(helper().ctx.ownedCvPath(object, student), object));
test('Another student path is rejected', () => assert.equal(helper().ctx.ownedCvPath(object, other), null));
test('Arbitrary external CV URL is rejected', () => assert.equal(helper({legacy:true}).ctx.ownedCvPath('https://example.invalid/cv.pdf', student), null));
test('Legacy public links denied by default', () => assert.equal(helper().ctx.ownedCvPath(legacy, student), null));
test('Opt-in legacy migration recognizes only own canonical object', () => assert.equal(helper({legacy:true}).ctx.ownedCvPath(legacy, student), `${student}/cv.pdf`));
test('Other student legacy link is rejected', () => assert.equal(helper({legacy:true}).ctx.ownedCvPath(legacy, other), null));
test('Traversal and encoded path rejected', () => { const {ctx}=helper({legacy:true}); for(const p of [`${student}/../${other}/cv.pdf`, `${student}/%63v.pdf`,`${student}/nested/cv.pdf`]) assert.equal(ctx.ownedCvPath(p,student),null); });
test('PDF header and size validated', () => { const {ctx}=helper(); assert.equal(ctx.isPdfBuffer(pdf),true); assert.equal(ctx.isPdfBuffer(Buffer.from('not a pdf')),false); assert.equal(ctx.isPdfBuffer(Buffer.concat([pdf,Buffer.alloc(2*1024*1024)])),false); });
test('Upload creates non-overwriting object in own folder', async () => { const {ctx,calls}=helper(); assert.equal(await ctx.uploadCv(student,pdf),object); assert.equal(calls[0][1],'cvs'); assert.equal(calls[0][2],object); assert.equal(calls[0][4].upsert,false); });
test('Invalid PDF rejected before storage upload', async () => { const {ctx,calls}=helper(); await assert.rejects(ctx.uploadCv(student,Buffer.from('bad'))); assert.equal(calls.length,0); });
test('Public bucket blocks both upload and signing', async () => { const {ctx,calls}=helper({publicBucket:true}); await assert.rejects(ctx.uploadCv(student,pdf)); await assert.rejects(ctx.signCv(object,student)); assert.equal(calls.length,0); });
test('Foreign path never signed', async () => { const {ctx,calls}=helper(); await assert.rejects(ctx.signCv(object,other)); assert.equal(calls.length,0); });
test('Signed link uses 60-second expiry', async () => { const {ctx,calls}=helper(); await ctx.signCv(object,student); assert.deepEqual(calls[0],['sign','cvs',object,60]); });
test('Storage failure rejects signing and upload', async () => { const {ctx}=helper({fail:true}); await assert.rejects(ctx.signCv(object,student)); await assert.rejects(ctx.uploadCv(student,pdf)); });
function routerHarness(file, options={}) {
  const routes={}, writes=[], signatures=[]; let common=[];
  const router={use:(...f)=>{common=f;}};
  for(const method of ['post','get','put','delete','patch']) router[method]=(p,...f)=>{routes[method+p]=[...common,...f];};
  const {ctx}=helper();
  const scope={Router:()=>router, CV_LIMIT:2*1024*1024, isPdfBuffer:ctx.isPdfBuffer, ownedCvPath:ctx.ownedCvPath,
    requireIdentity:(req,res,next)=>next(), requireAuth:(req,res,next)=>req.role?next():res.status(401).json({}), requireRole:(...roles)=>(req,res,next)=>roles.includes(req.role)?next():res.status(403).json({}),
    raw:()=> (req,res,next)=>next(), sendEmail:async()=>{},
    Profile:{findOne:async()=>options.missing?null:{role:'student',cvUrl:options.ref??object},findOneAndUpdate:async(...args)=>{writes.push(args);return {_id:'profile'};}},
    Job:{findOne:async(q)=>q.postedBy==='owner'?{_id:'job'}:null},
    Application:{findById:async()=>options.missing?null:{job:'job',studentId:student,resumeLink:options.ref??object}},
    uploadCv:async()=>object, signCv:async(...args)=>{signatures.push(args); if(options.fail) throw Error('storage');return 'https://demo.supabase.co/signed';},
  };
  vm.runInNewContext(read(file),scope);
  async function run(endpoint,{role='student',userId=student,body=pdf}={}){
    const req={role,user:{id:userId,email:'demo@example.invalid'},body,params:{id:'0123456789abcdef01234567'},is:()=>true};
    const res={code:200,data:null,status(n){this.code=n;return this;},json(data){this.data=data;return this;},set(){return this;}};
    const chain=routes[endpoint];
    async function dispatch(i){if(i>=chain.length)return;let downstream;await chain[i](req,res,()=>{downstream=dispatch(i+1);});await downstream;}
    await dispatch(0);return {res,writes,signatures};
  }
  return run;
}
const ownRoute='server/routes/profileRoutes.js', employerRoute='server/routes/employerRoutes.js';
test('Student secure upload modifies only CV reference',async()=>{const r=await routerHarness(ownRoute)('post/me/cv');assert.equal(r.res.code,201);assert.equal(r.writes.length,1);assert.deepEqual(JSON.parse(JSON.stringify(r.writes[0][1])),{$set:{cvUrl:object}});});
test('Employer cannot upload student CV',async()=>{const r=await routerHarness(ownRoute)('post/me/cv',{role:'employer'});assert.equal(r.res.code,403);assert.equal(r.writes.length,0);});
test('Student views own CV',async()=>{const r=await routerHarness(ownRoute)('get/me/cv');assert.equal(r.res.code,200);assert.equal(r.signatures[0][1],student);});
test('Foreign profile reference cannot be signed',async()=>{const r=await routerHarness(ownRoute,{ref:`${other}/${id}.pdf`})('get/me/cv');assert.equal(r.res.code,404);assert.equal(r.signatures.length,0);});
test('Employer who owns vacancy can view submitted CV',async()=>{const r=await routerHarness(employerRoute)('get/applications/:id/cv',{role:'employer',userId:'owner'});assert.equal(r.res.code,200);assert.equal(r.signatures[0][0],object);});
test('Unrelated employer cannot view submitted CV',async()=>{const r=await routerHarness(employerRoute)('get/applications/:id/cv',{role:'employer',userId:'other-employer'});assert.equal(r.res.code,404);assert.equal(r.signatures.length,0);});
test('Admin cannot view submitted CV by role alone',async()=>{const r=await routerHarness(employerRoute)('get/applications/:id/cv',{role:'admin',userId:'owner'});assert.equal(r.res.code,403);assert.equal(r.signatures.length,0);});
test('Employer cannot sign a mismatched submitted reference',async()=>{const r=await routerHarness(employerRoute,{ref:`${other}/${id}.pdf`})('get/applications/:id/cv',{role:'employer',userId:'owner'});assert.equal(r.res.code,404);assert.equal(r.signatures.length,0);});
