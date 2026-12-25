try {
  const password = require("fs").readFileSync("/run/secrets/mongo_app_password", "utf8").trim();
  if (!/^[a-f0-9]{64}$/.test(password)) quit(1);
  const db = new Mongo(`mongodb://talentbridge_app:${password}@mongo:27017/talentbridge_local?directConnection=true&authSource=talentbridge_local&serverSelectionTimeoutMS=3000&connectTimeoutMS=3000`).getDB("talentbridge_local");
  const hello = db.runCommand({ hello: 1 });
  if (hello.setName !== "talentbridge-local" || hello.me !== "mongo:27017" ||
      hello.isWritablePrimary !== true || hello.hosts?.length !== 1 || hello.hosts[0] !== "mongo:27017") quit(1);
  const result = db.runCommand({ find: "jobs", filter: {}, limit: 1, projection: { _id: 1 } });
  quit(result.ok === 1 ? 0 : 1);
} catch {
  quit(1);
}
