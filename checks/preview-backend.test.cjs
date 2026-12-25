"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { createRequire } = require("node:module");
const { once } = require("node:events");

const serverRequire = createRequire(path.join(__dirname, "..", "server", "package.json"));

function setEnvironment(values) {
  const previous = new Map();
  for (const [key, value] of Object.entries(values)) {
    previous.set(key, process.env[key]);
    process.env[key] = value;
  }

  return () => {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
}

test("Preview server blocks protected routes and writes before database access", async () => {
  const restore = setEnvironment({
    VERCEL: "1",
    VERCEL_ENV: "preview",
    PREVIEW_MODE: "true",
    DB_MODE: "cloud",
    MONGO_URI: "mongodb+srv://talentbridge_preview:preview-only@cluster-demo.example.mongodb.net/talentbridge_preview?authSource=talentbridge_preview",
    SUPABASE_URL: "",
    SUPABASE_ANON_KEY: "",
    SUPABASE_SECRET_KEY: "",
    CV_ALLOW_LEGACY: "false",
    EMAIL_USER: "",
    EMAIL_PASS: "",
  });
  const mongoose = serverRequire("mongoose");
  const originalConnect = mongoose.connect;
  let connections = 0;
  let connectionOptions;
  mongoose.connect = async (_uri, options) => {
    connections += 1;
    connectionOptions = options;
    return mongoose;
  };

  let server;
  let originalFind;
  try {
    const [{ default: app }, { default: Job }] = await Promise.all([
      import("../server/server.js"),
      import("../server/models/Job.js"),
    ]);
    originalFind = Job.find;
    Job.find = () => ({
      sort() { return this; },
      skip() { return this; },
      limit() { return this; },
      maxTimeMS() { return this; },
      async lean() { return []; },
    });

    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const base = `http://127.0.0.1:${server.address().port}`;

    for (const [method, route] of [
      ["GET", "/api/profile/me"],
      ["GET", "/api/applications/me"],
      ["GET", "/api/admin/users"],
      ["POST", "/api/jobs"],
      ["PATCH", "/api/employer/jobs"],
      ["OPTIONS", "/api/profile/me"],
    ]) {
      const response = await fetch(base + route, { method });
      assert.equal(response.status, 403, `${method} ${route} must be restricted`);
    }
    assert.equal(connections, 0, "Blocked requests must not connect to MongoDB");

    const preflight = await fetch(base + "/api/jobs", { method: "OPTIONS" });
    assert.equal(preflight.status, 204);
    assert.equal(connections, 0, "CORS preflight must not connect to MongoDB");

    const response = await fetch(base + "/api/jobs?page=1");
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { jobs: [], page: 1, hasMore: false });
    assert.equal(connections, 1);
    assert.equal(connectionOptions.autoIndex, false);
    assert.equal(connectionOptions.autoCreate, false);
  } finally {
    if (server) {
      server.close();
      await once(server, "close");
    }
    if (originalFind) {
      const { default: Job } = await import("../server/models/Job.js");
      Job.find = originalFind;
    }
    mongoose.connect = originalConnect;
    restore();
  }
});
