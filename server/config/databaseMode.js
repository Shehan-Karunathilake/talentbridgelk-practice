// Only the Docker-local service, replica set, database and generated app user
// are accepted in local mode. No caller-controlled URI options are allowed.
export const LOCAL_DB = "talentbridge_local";
export const LOCAL_REPLICA = "talentbridge-local";
export const LOCAL_HOST = "mongo:27017";
export const LOCAL_USER = "talentbridge_app";

// Dedicated MongoDB Atlas preview database configuration.
export const PREVIEW_DB = "talentbridge_preview";
export const PREVIEW_USER = "talentbridge_preview_user";

const passwordPattern = /^[a-f0-9]{64}$/;

export function localUri(password) {
  if (!passwordPattern.test(password || "")) {
    throw new Error("Invalid local database password file.");
  }

  return `mongodb://${LOCAL_USER}:${password}@${LOCAL_HOST}/${LOCAL_DB}?authSource=${LOCAL_DB}&replicaSet=${LOCAL_REPLICA}`;
}

export function isLocalUri(uri) {
  if (typeof uri !== "string") return false;

  const match =
    /^mongodb:\/\/talentbridge_app:([a-f0-9]{64})@mongo:27017\/talentbridge_local\?authSource=talentbridge_local&replicaSet=talentbridge-local$/.exec(
      uri
    );

  return Boolean(match && uri === localUri(match[1]));
}

// Inspect parsed driver options (never log or return them).
// Atlas permits SRV DNS names or its standard explicit
// seed-list connection format.
export function isAtlasClient(client) {
  const options = client.options;

  const atlasHost = (host) =>
    typeof host === "string" &&
    /^[a-z0-9.-]+\.mongodb\.net$/i.test(host);

  if (
    options.dbName === LOCAL_DB ||
    options.authSource === LOCAL_DB ||
    options.credentials?.source === LOCAL_DB ||
    options.replicaSet === LOCAL_REPLICA
  ) {
    return false;
  }

  if (options.srvHost) {
    return atlasHost(options.srvHost);
  }

  return Boolean(
    options.hosts?.length &&
    options.hosts.every((host) => atlasHost(host.host))
  );
}

// Preview mode must use the dedicated Atlas database and user.
// Atlas SCRAM database users authenticate against the admin database.
export function isPreviewClient(client) {
  const options = client.options;

  return (
    isAtlasClient(client) &&
    options.dbName === PREVIEW_DB &&
    options.credentials?.username === PREVIEW_USER &&
    options.credentials?.source === "admin" &&
    typeof options.credentials?.password === "string" &&
    options.credentials.password.length > 0
  );
}

export function assertLocalTarget(mode, uri) {
  if (mode !== "local" || !isLocalUri(uri)) {
    throw new Error(
      "Local database command requires explicit local mode and the generated Docker-local URI."
    );
  }
}

export function assertLocalTopology(hello, databaseName) {
  if (
    databaseName !== LOCAL_DB ||
    hello?.setName !== LOCAL_REPLICA ||
    hello.isWritablePrimary !== true ||
    hello.me !== LOCAL_HOST ||
    !Array.isArray(hello.hosts) ||
    hello.hosts.length !== 1 ||
    hello.hosts[0] !== LOCAL_HOST ||
    hello.arbiters?.length ||
    hello.passives?.length
  ) {
    throw new Error(
      "Local MongoDB replica set identity or PRIMARY readiness could not be verified."
    );
  }
}