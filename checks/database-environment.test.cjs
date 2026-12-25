const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const root = path.resolve(__dirname, "..");
const mode = import("../server/config/databaseMode.js");
const validator = import("../server/config/env.js");
const seed = import("../server/data/localDemo.js");
const testPassword = "a".repeat(64);
const sample = {
  SUPABASE_URL: "https://demo.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_TEST_ONLY",
  SUPABASE_SECRET_KEY: "sb_secret_TEST_ONLY",
  CV_ALLOW_LEGACY: "false",
  EMAIL_USER: "",
  EMAIL_PASS: "",
};
const atlas = "mongodb+srv://" + ["demo", "dummy"].join(":") + "@cluster-demo.example.mongodb.net/talentbridge";
const previewAtlas = "mongodb+srv://talentbridge_preview_user:preview-only@cluster-demo.example.mongodb.net/talentbridge_preview?authSource=admin";
const primary = { setName: "talentbridge-local", isWritablePrimary: true, me: "mongo:27017", hosts: ["mongo:27017"] };
async function validate(overrides) {
  return (await validator).validateEnvironment({ ...sample, ...overrides });
}
test("Explicit cloud Atlas configuration accepts SRV and standard seed lists", async () => {
  for (const uri of [atlas, "mongodb://one.example.mongodb.net:27017,two.example.mongodb.net:27017/talentbridge?replicaSet=atlas-demo"]) {
    assert.deepEqual(await validate({ DB_MODE: "cloud", MONGO_URI: uri }), { port: 5000, previewMode: false });
  }
});
test("Preview accepts its dedicated read-only target without Supabase credentials", async () => {
  assert.deepEqual(await validate({
    DB_MODE: "cloud",
    PREVIEW_MODE: "true",
    MONGO_URI: previewAtlas,
    SUPABASE_URL: "",
    SUPABASE_ANON_KEY: "",
    SUPABASE_SECRET_KEY: "",
  }), { port: 5000, previewMode: true });
});
test("Preview rejects production database targets and non-dedicated users", async () => {
  const badTargets = [
    atlas,
    previewAtlas.replace("/talentbridge_preview?", "/talentbridge?"),
    previewAtlas.replace("talentbridge_preview_user:preview-only", "production_user:preview-only"),
    previewAtlas.replace("authSource=admin", "authSource=talentbridge_preview"),
    previewAtlas.replace("talentbridge_preview_user:preview-only@", "talentbridge_preview_user@"),
  ];
  for (const MONGO_URI of badTargets) {
    await assert.rejects(validate({
      DB_MODE: "cloud",
      PREVIEW_MODE: "true",
      MONGO_URI,
      SUPABASE_URL: "",
      SUPABASE_ANON_KEY: "",
      SUPABASE_SECRET_KEY: "",
    }), /MONGO_URI/);
  }
});
test("Vercel Preview requires restricted mode and Production rejects it", async () => {
  for (const PREVIEW_MODE of [undefined, "false"]) {
    await assert.rejects(validate({
      VERCEL: "1",
      VERCEL_ENV: "preview",
      PREVIEW_MODE,
      DB_MODE: "cloud",
      MONGO_URI: previewAtlas,
      SUPABASE_URL: "",
      SUPABASE_ANON_KEY: "",
      SUPABASE_SECRET_KEY: "",
    }), /PREVIEW_MODE/);
  }
  assert.deepEqual(await validate({
    VERCEL: "1",
    VERCEL_ENV: "preview",
    PREVIEW_MODE: "true",
    DB_MODE: "cloud",
    MONGO_URI: previewAtlas,
    SUPABASE_URL: "",
    SUPABASE_ANON_KEY: "",
    SUPABASE_SECRET_KEY: "",
  }), { port: 5000, previewMode: true });
  await assert.rejects(validate({
    VERCEL: "1",
    VERCEL_ENV: "production",
    PREVIEW_MODE: "true",
    DB_MODE: "cloud",
    MONGO_URI: previewAtlas,
    SUPABASE_URL: "",
    SUPABASE_ANON_KEY: "",
    SUPABASE_SECRET_KEY: "",
  }), /Vercel Production/);
});
test("Preview rejects invalid mode, local database mode and notification configuration", async () => {
  for (const overrides of [
    { PREVIEW_MODE: "yes" },
    { PREVIEW_MODE: "true", DB_MODE: "local" },
    { PREVIEW_MODE: "true", EMAIL_USER: "preview@example.invalid" },
  ]) {
    await assert.rejects(validate({
      DB_MODE: "cloud",
      PREVIEW_MODE: "true",
      MONGO_URI: previewAtlas,
      SUPABASE_URL: "",
      SUPABASE_ANON_KEY: "",
      SUPABASE_SECRET_KEY: "",
      ...overrides,
    }), /PREVIEW_MODE|DB_MODE|email notifications/);
  }
});
test("Local mode accepts only the generated authenticated local URI", async () => {
  assert.deepEqual(await validate({ DB_MODE: "local", MONGO_URI: (await mode).localUri(testPassword) }), { port: 5000, previewMode: false });
});
for (const [label, uri] of [
  ["missing URI", ""],
  ["Atlas SRV", atlas],
  ["remote host", "mongodb://other.example.invalid/talentbridge_local"],
  ["loopback", "mongodb://localhost:27017/talentbridge_local"],
  ["unexpected DB", "mongodb://mongo:27017/otherdb"],
]) test("Local mode rejects " + label, async () => {
  await assert.rejects(validate({ DB_MODE: "local", MONGO_URI: uri }), /MONGO_URI/);
});
test("Cloud mode refuses Docker local, loopback and mixed seed lists", async () => {
  for (const uri of [(await mode).localUri(testPassword), "mongodb://localhost:27017/talentbridge", "mongodb://one.example.mongodb.net:27017,mongo:27017/talentbridge"]) {
    await assert.rejects(validate({ DB_MODE: "cloud", MONGO_URI: uri }), /MONGO_URI/);
  }
});
test("Cloud mode rejects local database or local replica options on Atlas", async () => {
  for (const uri of [atlas.replace("/talentbridge", "/talentbridge_local"), atlas + "?replicaSet=talentbridge-local", atlas + "?authSource=talentbridge_local"]) {
    await assert.rejects(validate({ DB_MODE: "cloud", MONGO_URI: uri }), /MONGO_URI/);
  }
});
test("Cloud mode rejects lookalike Atlas domain", async () => {
  await assert.rejects(validate({ DB_MODE: "cloud", MONGO_URI: "mongodb+srv://cluster.mongodb.net.example.invalid/talentbridge" }), /MONGO_URI/);
});
test("Unknown database environment is not accepted", async () => {
  await assert.rejects(validate({ DB_MODE: "staging", MONGO_URI: atlas }), /DB_MODE/);
});
test("Local environment disables email and legacy CV references", async () => {
  const uri = (await mode).localUri(testPassword);
  await assert.rejects(validate({ DB_MODE: "local", MONGO_URI: uri, CV_ALLOW_LEGACY: "true" }), /legacy CV/);
  await assert.rejects(validate({ DB_MODE: "local", MONGO_URI: uri, EMAIL_USER: "test@example.invalid", EMAIL_PASS: "a".repeat(16) }), /email notifications/);
});
test("Validation errors never contain the provided secret", async () => {
  const uri = (await mode).localUri(testPassword).replace("@mongo:", "@unknown:");
  await assert.rejects(validate({ DB_MODE: "local", MONGO_URI: uri }), err => !err.message.includes(testPassword));
});
test("Seed target must be explicit local, with exact credentials, host, DB and replica", async () => {
  const { assertLocalTarget, localUri } = await mode;
  const uri = localUri(testPassword);
  assert.doesNotThrow(() => assertLocalTarget("local", uri));
  for (const selected of [undefined, "cloud", "unknown"]) assert.throws(() => assertLocalTarget(selected, uri));
  for (const bad of [atlas, uri.replace("mongo:", "localhost:"), uri.replace("mongo:", "remote.invalid:"), uri.replace("/talentbridge_local", "/wrong"), uri + "&tls=false", uri.replace("talentbridge-local", "other"), uri.replace(testPassword, "short")]) {
    assert.throws(() => assertLocalTarget("local", bad));
  }
});
test("Local topology check requires an authenticated-service target, exact single primary identity", async () => {
  const { assertLocalTopology } = await mode;
  assert.doesNotThrow(() => assertLocalTopology(primary, "talentbridge_local"));
  for (const hello of [{}, {...primary, isWritablePrimary: false}, {...primary, me: "remote:27017"}, {...primary, setName: "other"}, {...primary, hosts: ["mongo:27017", "remote:27017"]}]) {
    assert.throws(() => assertLocalTopology(hello, "talentbridge_local"));
  }
  assert.throws(() => assertLocalTopology(primary, "wrong"));
});
test("Real Job model validates all fictional demo records with unique stable IDs", async () => {
  const { demoJobs } = await seed;
  const { default: Job } = await import("../server/models/Job.js");
  const records = demoJobs();
  assert.equal(records.length, 8);
  assert.equal(new Set(records.map(j => j._id)).size, 8);
  assert.deepEqual(demoJobs(), records);
  for (const record of records) {
    await new Job(record).validate();
    assert.equal(record.postedBy, undefined);
  }
});
test("Seed uses insert-only upserts and preserves existing records on repeated execution", async () => {
  const { demoJobs, seedJobs } = await seed;
  const saved = new Map([[demoJobs()[0]._id, { title: "Existing local edit" }], ["user-job", { title: "User created" }]]);
  class FakeJob {
    async validate() {}
    static async updateOne(filter, update, options) {
      assert.deepEqual(Object.keys(update), ["$setOnInsert"]);
      assert.equal(options.timestamps, false);
      assert.equal(options.upsert, true);
      if (saved.has(filter._id)) return { upsertedCount: 0 };
      saved.set(filter._id, update.$setOnInsert);
      return { upsertedCount: 1 };
    }
  }
  assert.deepEqual(await seedJobs(FakeJob), { inserted: 7, existing: 1 });
  assert.deepEqual(await seedJobs(FakeJob), { inserted: 0, existing: 8 });
  assert.equal(saved.size, 9);
  assert.equal(saved.get(demoJobs()[0]._id).title, "Existing local edit");
  assert.equal(saved.get("user-job").title, "User created");
});
test("Seed concurrent duplicate key only tolerated if the same record now exists", async () => {
  const { seedJobs } = await seed;
  class RaceJob {
    async validate() {}
    static async updateOne() { throw Object.assign(new Error(), { code: 11000 }); }
    static async exists() { return true; }
  }
  assert.deepEqual(await seedJobs(RaceJob), { inserted: 0, existing: 8 });
  RaceJob.exists = async () => false;
  await assert.rejects(seedJobs(RaceJob));
});
test("Seed CLI without explicit local environment refuses before database access", () => {
  const r = spawnSync(process.execPath, ["server/data/localDemo.js", "--seed"], { cwd: root, env: { ...process.env, DB_MODE: "cloud" }, encoding: "utf8", timeout: 5000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Local database operation failed/);
});
test("Both Docker modes use explicit environment; local secrets stay mounted from ignored directory", () => {
  const cloud = fs.readFileSync(path.join(root, "compose.yaml"), "utf8");
  const local = fs.readFileSync(path.join(root, "compose.local.yaml"), "utf8");
  assert.match(cloud, /DB_MODE: cloud/);
  assert.match(cloud, /file: \.\/server\/\.env/);
  assert.match(local, /DB_MODE: local/);
  assert.match(local, /file: \.\/\.local-db\/backend\.env/);
  assert.match(local, /condition: service_completed_successfully/);
  assert.match(local, /condition: service_healthy/);
  assert.match(local, /internal: true/);
  assert.doesNotMatch(local, /^\s*ports:/m);
  assert.doesNotMatch(local, /^\s*MONGO_URI:/m);
  assert.match(local, /-m 0400/);
  assert.match(local, /mongo_data:\/data\/db/);
  for (const secret of [".local-db/backend.env", ".local-db/replica.key"]) {
    const git = spawnSync("git", ["check-ignore", "-q", "--no-index", secret], { cwd: root });
    assert.equal(git.status, 0);
  }
});
test("Local CV bucket is distinct; cloud CV bucket stays unchanged", () => {
  const source = fs.readFileSync(path.join(root, "server/utils/cvStorage.js"), "utf8");
  assert.match(source, /CV_BUCKET = process\.env\.DB_MODE === "local" \? "cvs-local" : "cvs"/);
});

// Test the actual mongosh scripts with a deterministic shell mock. This tests
// command order and failure paths, not MongoDB driver/container compatibility.
function shellScript(filename, scenario) {
  const source = fs.readFileSync(path.join(root, "docker/mongo", filename), "utf8");
  const harness = `
    const vm = require("node:vm");
    const scenario = ${JSON.stringify(scenario)};
    const calls = [];
    let initialized = scenario !== "fresh";
    let userExists = scenario !== "fresh";
    let clock = 0;
    function finish(code) { console.log(JSON.stringify({code, calls})); process.exit(code); }
    const primary = { setName:"talentbridge-local", isWritablePrimary:scenario!=="secondary", me:"mongo:27017", hosts:["mongo:27017"] };
    const db = {
      getSiblingDB() { return db; },
      runCommand(command) {
        const key = Object.keys(command)[0]; calls.push(key);
        if (scenario === "auth-failure") throw Error("simulated private error");
        if (key === "replSetGetConfig") {
          if (!initialized) return {ok:0,code:94};
          return {ok:1,config:{_id:scenario==="wrong-replica"?"wrong":"talentbridge-local",members:[{_id:0,host:"mongo:27017"}]}};
        }
        if (key === "replSetInitiate") { initialized = true; return {ok:1}; }
        if (key === "hello") return {...primary,setName:scenario==="wrong-replica"?"wrong":primary.setName};
        if (key === "usersInfo") return {ok:1,users:userExists?[{roles:[{role:scenario==="wrong-role"?"root":"readWrite",db:"talentbridge_local"}]}]:[]};
        if (key === "createUser") { userExists=true; return {ok:1}; }
        if (key === "find") return {ok:scenario==="read-failure"?0:1};
        throw Error("Unexpected command");
      },
    };
    const ctx = {require:() => ({readFileSync:()=>"a".repeat(64)}), Mongo:class { getDB(){return db;} },
      Date:{now:()=>clock}, sleep:ms=>{clock+=ms;}, print:()=>{}, quit:finish};
    vm.runInNewContext(${JSON.stringify(source)},ctx);
  `;
  const result = spawnSync(process.execPath, ["-e", harness], { encoding:"utf8", timeout:5000 });
  assert.ok(result.status === 0 || result.status === 1);
  return JSON.parse(result.stdout.trim());
}
test("Fresh Mongo initialization creates replica before creating the app user", () => {
  const r = shellScript("init.js", "fresh");
  assert.equal(r.code, 0);
  assert.ok(r.calls.indexOf("replSetInitiate") < r.calls.indexOf("createUser"));
  assert.ok(r.calls.indexOf("hello") < r.calls.indexOf("createUser"));
  assert.equal(r.calls.at(-1), "find");
});
test("Existing initialized Mongo keeps replica and user intact", () => {
  const r = shellScript("init.js", "existing");
  assert.equal(r.code, 0);
  assert.ok(!r.calls.includes("replSetInitiate") && !r.calls.includes("createUser"));
});
for (const scenario of ["wrong-replica", "wrong-role", "auth-failure", "secondary", "read-failure"]) {
  test("Mongo initialization fails safely for " + scenario, () => {
    const r = shellScript("init.js", scenario);
    assert.equal(r.code, 1);
    assert.ok(!r.calls.includes("replSetInitiate") && !r.calls.includes("createUser"));
  });
}
for (const scenario of ["existing", "wrong-replica", "secondary", "read-failure", "auth-failure"]) {
  test("Mongo readiness verifies primary and authenticated read: " + scenario, () => {
    const r = shellScript("ready.js", scenario);
    assert.equal(r.code, scenario === "existing" ? 0 : 1);
  });
}

const os = require("node:os");
function tempSetup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tb-local-test-"));
  t.after(() => fs.rmSync(dir, { recursive:true, force:true }));
  fs.mkdirSync(path.join(dir, "server"));
  fs.mkdirSync(path.join(dir, "client"));
  const backendSource = Object.entries({...sample, MONGO_URI: atlas, EMAIL_USER:"demo@example.invalid", EMAIL_PASS:"a".repeat(16)}).map(([k,v])=>k+"="+v).join("\n");
  fs.writeFileSync(path.join(dir, "server/.env"), backendSource);
  fs.writeFileSync(path.join(dir, "client/.env"), "VITE_SUPABASE_URL="+sample.SUPABASE_URL+"\nVITE_SUPABASE_ANON_KEY="+sample.SUPABASE_ANON_KEY);
  return { dir, backendSource, runDocker:()=>({status:0,stdout:""}) };
}
test("Setup generates distinct credentials, preserves Atlas source and is idempotent", async t => {
  const { setupLocal } = await import("../scripts/setup-local-db.mjs");
  const { dir, backendSource, runDocker } = tempSetup(t);
  setupLocal({root:dir,runDocker});
  const secret = name => fs.readFileSync(path.join(dir,".local-db",name),"utf8");
  const rootSecret = secret("root-password"), appSecret = secret("app-password");
  assert.equal(rootSecret.trim().length,64);
  assert.equal(appSecret.trim().length,64);
  assert.notEqual(rootSecret,appSecret);
  assert.equal(secret("replica.key").trim().length,64);
  const generated = secret("backend.env");
  assert.ok(!generated.includes(atlas));
  assert.match(generated,/^EMAIL_USER=$/m);
  assert.doesNotMatch(secret("client.env"),/SECRET_KEY|MONGO_URI/);
  assert.equal(fs.readFileSync(path.join(dir,"server/.env"),"utf8"),backendSource);
  assert.match(setupLocal({root:dir,runDocker:()=>{throw Error("Unexpected Docker call");}}),/no files changed/);
  assert.equal(secret("root-password"),rootSecret);
  assert.equal(secret("backend.env"),generated);
  if (process.platform !== "win32") assert.equal(fs.statSync(path.join(dir,".local-db/backend.env")).mode & 0o777,0o600);
});
test("Setup fails before creation if Docker is unavailable or a previous volume exists", async t => {
  const { setupLocal } = await import("../scripts/setup-local-db.mjs");
  const {dir} = tempSetup(t);
  for (const runDocker of [()=>({status:1,stdout:""}),()=>({status:0,stdout:"talentbridgelk-local_mongo_data\n"})]) {
    assert.throws(()=>setupLocal({root:dir,runDocker}));
    assert.equal(fs.existsSync(path.join(dir,".local-db")),false);
  }
});
test("Setup refuses incomplete previous credentials and mismatched Supabase configuration", async t => {
  const {setupLocal} = await import("../scripts/setup-local-db.mjs");
  const {dir,runDocker} = tempSetup(t);
  fs.writeFileSync(path.join(dir,"client/.env"),"VITE_SUPABASE_URL=https://other.supabase.co");
  assert.throws(()=>setupLocal({root:dir,runDocker}),/must match/);
  assert.equal(fs.existsSync(path.join(dir,".local-db")),false);
  fs.mkdirSync(path.join(dir,".local-db"));
  fs.writeFileSync(path.join(dir,".local-db/root-password"),"existing");
  assert.throws(()=>setupLocal({root:dir,runDocker}),/Incomplete/);
  assert.equal(fs.readFileSync(path.join(dir,".local-db/root-password"),"utf8"),"existing");
});
test("Transaction verifier aborts and never commits its write", async () => {
  const {verifyTransaction} = await seed;
  let saved, active=false, aborted=false, ended=false;
  const session={startTransaction(){active=true;},inTransaction(){return active;},
    async abortTransaction(){active=false;aborted=true;saved=null;},async endSession(){ended=true;}};
  const connection={startSession:async()=>session,db:{collection:()=>({
    async insertOne(doc,options){assert.equal(options.session,session);saved=doc;},
    async findOne(query,options){if(options)assert.equal(options.session,session);return saved||null;},
  })}};
  await verifyTransaction(connection);
  assert.equal(aborted,true);assert.equal(ended,true);assert.equal(saved,null);
});
