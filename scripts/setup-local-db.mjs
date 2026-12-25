// Run from the repository: node scripts/setup-local-db.mjs
// Optional arguments: backend source env path, frontend source env path.
// No database or Supabase network calls are made.
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { localUri } from "../server/config/databaseMode.js";
import { validateEnvironment } from "../server/config/env.js";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const files = ["root-password", "app-password", "replica.key", "backend.env", "client.env"];
const randomPassword = () => randomBytes(32).toString("hex");
const read = p => readFileSync(p, "utf8");
class SetupError extends Error {}
function requireRegular(p) {
  if (!lstatSync(p).isFile()) throw new SetupError("Expected a regular local secret file.");
}
function validateLocal(config) {
  try { validateEnvironment(config); }
  catch { throw new SetupError("Local backend configuration is invalid. Check Supabase URL and keys."); }
}

export function setupLocal({ root = projectRoot, args = [], runDocker = spawnSync } = {}) {
  if (args.length > 2) throw new SetupError("Usage: node scripts/setup-local-db.mjs [server env] [client env]");
  const secretDir = join(root, ".local-db");
  const filename = name => join(secretDir, name);
  if (existsSync(secretDir)) {
    if (!lstatSync(secretDir).isDirectory() || files.some(name => !existsSync(filename(name)))) {
      throw new SetupError("Incomplete local secret directory. Restore original files; do not regenerate credentials for existing volumes.");
    }
    for (const name of files) requireRegular(filename(name));
    const backend = parseEnv(read(filename("backend.env")));
    const frontend = parseEnv(read(filename("client.env")));
    validateLocal(backend);
    if (backend.DB_MODE !== "local" || backend.MONGO_URI !== localUri(read(filename("app-password")).trim()) ||
        !/^[a-f0-9]{64}$/.test(read(filename("root-password")).trim()) ||
        !/^[A-Za-z0-9+/]{64}$/.test(read(filename("replica.key")).trim()) ||
        backend.SUPABASE_URL !== frontend.VITE_SUPABASE_URL ||
        backend.SUPABASE_ANON_KEY !== frontend.VITE_SUPABASE_ANON_KEY) {
      throw new SetupError("Local secret files do not match. Restore the original files.");
    }
    if (args.length) throw new SetupError("Local configuration already exists. It will not be overwritten.");
    return "Existing local configuration verified; no files changed.";
  }

  // Refuse to silently replace lost credentials for an initialized volume.
  const volumes = runDocker("docker", ["volume", "ls", "--format", "{{.Name}}"], {
    encoding: "utf8", timeout: 15000, windowsHide: true,
  });
  if (volumes.status !== 0 || volumes.error) {
    throw new SetupError("Start Docker Desktop before local setup so existing volumes can be checked.");
  }
  if (volumes.stdout.split(/\r?\n/).some(name =>
    ["talentbridgelk-local_mongo_data", "talentbridgelk-local_mongo_config"].includes(name.trim()))) {
    throw new SetupError("Existing local database volume detected. Restore the original secret directory.");
  }

  const backendSource = parseEnv(read(resolve(root, args[0] || "server/.env")));
  const frontendSource = parseEnv(read(resolve(root, args[1] || "client/.env")));
  const rootPassword = randomPassword();
  const appPassword = randomPassword();
  const local = {
    DB_MODE: "local",
    PORT: "5000",
    MONGO_URI: localUri(appPassword),
    SUPABASE_URL: backendSource.SUPABASE_URL,
    SUPABASE_ANON_KEY: backendSource.SUPABASE_ANON_KEY,
    SUPABASE_SECRET_KEY: backendSource.SUPABASE_SECRET_KEY,
    CV_ALLOW_LEGACY: "false",
    EMAIL_USER: "",
    EMAIL_PASS: "",
  };
  validateLocal(local);
  if (local.SUPABASE_URL !== frontendSource.VITE_SUPABASE_URL ||
      local.SUPABASE_ANON_KEY !== frontendSource.VITE_SUPABASE_ANON_KEY) {
    throw new SetupError("Selected frontend and backend Supabase public configuration must match.");
  }
  const lines = entries => Object.entries(entries).map(([key, value]) => `${key}=${value}`).join("\n") + "\n";
  const values = {
    "root-password": rootPassword + "\n",
    "app-password": appPassword + "\n",
    "replica.key": randomBytes(48).toString("base64") + "\n",
    "backend.env": lines(local),
    "client.env": lines({ VITE_SUPABASE_URL: local.SUPABASE_URL, VITE_SUPABASE_ANON_KEY: local.SUPABASE_ANON_KEY }),
  };
  // Exclusive creation: never overwrite an existing password, key or config.
  mkdirSync(secretDir, { mode: 0o700 });
  for (const name of files) writeFileSync(filename(name), values[name], { flag: "wx", mode: 0o600 });
  return "Local database credentials generated. Existing Atlas and Supabase configuration unchanged.";
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    console.log(setupLocal({ args: process.argv.slice(2) }));
  } catch (error) {
    // Never print untrusted filesystem errors, source values or stack traces.
    console.error(error instanceof SetupError ? error.message : "Local setup failed. Check environment file access and restore any missing local secret files.");
    process.exitCode = 1;
  }
}
