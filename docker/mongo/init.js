// mongosh, not Node. Credentials are only read from mounted files.
const fs = require("fs");
const dbName = "talentbridge_local";
const replica = "talentbridge-local";
const host = "mongo:27017";
const rootUser = "talentbridge_root";
const appUser = "talentbridge_app";
const deadline = Date.now() + 180000;
function password(file) {
  const value = fs.readFileSync("/run/secrets/" + file, "utf8").trim();
  if (!/^[a-f0-9]{64}$/.test(value)) throw new Error("Invalid secret");
  return value;
}
function connect(user, pw, database) {
  return new Mongo(`mongodb://${user}:${pw}@${host}/${database}?directConnection=true&authSource=${database}&serverSelectionTimeoutMS=3000&connectTimeoutMS=3000`);
}
function ensure(result) {
  if (!result || result.ok !== 1) throw new Error("Database command failed");
  return result;
}
function configMatches(config) {
  return config?._id === replica && config.members?.length === 1 &&
    config.members[0].host === host && config.members[0]._id === 0;
}
try {
  const rootPassword = password("mongo_root_password");
  const appPassword = password("mongo_app_password");
  let ready = false;
  while (Date.now() < deadline && !ready) {
    try {
      const admin = connect(rootUser, rootPassword, "admin").getDB("admin");
      let result;
      try {
        result = admin.runCommand({ replSetGetConfig: 1 });
      } catch (error) {
        if (error.code !== 94) throw error; // NotYetInitialized
        result = { ok: 0, code: 94 };
      }
      if (result.code === 94) {
        ensure(admin.runCommand({ replSetInitiate: { _id: replica, members: [{ _id: 0, host }] } }));
        sleep(1000);
        continue;
      }
      if (!configMatches(ensure(result).config)) {
        print("Unexpected existing replica configuration. No automatic reconfiguration performed.");
        quit(1);
      }
      if (admin.runCommand({ hello: 1 }).isWritablePrimary !== true) {
        sleep(1000);
        continue;
      }
      const local = admin.getSiblingDB(dbName);
      const users = ensure(local.runCommand({ usersInfo: appUser })).users;
      if (users.length === 0) {
        ensure(local.runCommand({ createUser: appUser, pwd: appPassword, roles: [{ role: "readWrite", db: dbName }] }));
      } else if (users.length !== 1 || users[0].roles.length !== 1 ||
                 users[0].roles[0].role !== "readWrite" || users[0].roles[0].db !== dbName) {
        print("Existing local application user has unexpected privileges. No user changes performed.");
        quit(1);
      }
      // Verify the actual application password and permission, never rotate silently.
      const app = connect(appUser, appPassword, dbName).getDB(dbName);
      ensure(app.runCommand({ find: "jobs", filter: {}, limit: 1, projection: { _id: 1 } }));
      ready = true;
    } catch {
      // Authentication, network and election failures are intentionally sanitized.
      sleep(1500);
    }
  }
  if (!ready) throw new Error("Initialization timed out");
  print("Local replica set PRIMARY; application database user verified.");
  quit(0);
} catch {
  print("Local MongoDB initialization failed. Check secret files, persistent data and MongoDB readiness.");
  quit(1);
}
