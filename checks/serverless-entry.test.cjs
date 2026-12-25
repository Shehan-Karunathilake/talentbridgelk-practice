"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { createRequire } = require("node:module");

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

test("Server module exports an Express application for Vercel", async () => {
  const restore = setEnvironment({
    VERCEL: "1",
    VERCEL_ENV: "production",
    DB_MODE: "cloud",
    PREVIEW_MODE: "false",
    MONGO_URI: "mongodb+srv://test:dummy@cluster.example.mongodb.net/talentbridge",
    SUPABASE_URL: "https://demo.supabase.co",
    SUPABASE_ANON_KEY: "sb_publishable_TEST_ONLY",
    SUPABASE_SECRET_KEY: "sb_secret_TEST_ONLY",
    CV_ALLOW_LEGACY: "false",
    EMAIL_USER: "",
    EMAIL_PASS: "",
  });

  try {
    const { default: app } = await import("../server/server.js");
    assert.equal(typeof app, "function");
    assert.equal(typeof app.listen, "function");
  } finally {
    restore();
  }
});

test("Concurrent database initialization shares one connection attempt", async () => {
  const mongoose = serverRequire("mongoose");
  const { connectDB } = await import("../server/config/db.js");
  const originalConnect = mongoose.connect;
  const originalDisconnect = mongoose.disconnect;
  const restore = setEnvironment({
    DB_MODE: "cloud",
    MONGO_URI: "mongodb+srv://test:dummy@cluster.example.mongodb.net/talentbridge",
  });

  let connectCalls = 0;
  let finishConnect;
  mongoose.connect = () => {
    connectCalls += 1;
    return new Promise((resolve) => {
      finishConnect = resolve;
    });
  };

  try {
    const first = connectDB();
    const second = connectDB();
    assert.equal(connectCalls, 1);
    finishConnect();
    await Promise.all([first, second]);
  } finally {
    mongoose.connect = originalConnect;
    mongoose.disconnect = originalDisconnect;
    restore();
  }
});

test("Database connection failures reject without exiting and permit a retry", async () => {
  const mongoose = serverRequire("mongoose");
  const { connectDB } = await import("../server/config/db.js");
  const originalConnect = mongoose.connect;
  const originalDisconnect = mongoose.disconnect;
  const originalExit = process.exit;
  const restore = setEnvironment({
    DB_MODE: "cloud",
    MONGO_URI: "mongodb+srv://test:dummy@cluster.example.mongodb.net/talentbridge",
  });
  let connectCalls = 0;
  mongoose.connect = async () => {
    connectCalls += 1;
    if (connectCalls === 1) throw new Error("simulated connection failure");
  };
  mongoose.disconnect = async () => {};
  process.exit = () => {
    throw new Error("process.exit must not be called");
  };

  try {
    await assert.rejects(connectDB(), /simulated connection failure/);
    await connectDB();
    assert.equal(connectCalls, 2);
  } finally {
    mongoose.connect = originalConnect;
    mongoose.disconnect = originalDisconnect;
    process.exit = originalExit;
    restore();
  }
});
