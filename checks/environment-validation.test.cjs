const { test } = require("node:test");
const assert = require("node:assert/strict");

const modulePromise = import("../server/config/env.js");

// Dummy credentials for offline testing only.
const valid = {
  MONGO_URI:
    "mongodb+srv://test:dummy@cluster.example.invalid/talentbridge",

  SUPABASE_URL: "https://demo.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_TEST_ONLY",
  SUPABASE_SECRET_KEY: "sb_secret_TEST_ONLY",

  PORT: "5000",
  CV_ALLOW_LEGACY: "false",

  EMAIL_USER: "test@example.invalid",
  EMAIL_PASS: "abcdefghijklmnop",
};

async function check(overrides = {}) {
  const { validateEnvironment } = await modulePromise;

  return validateEnvironment({
    ...valid,
    ...overrides,
  });
}

function legacyKey(role) {
  return [
    "e30",
    Buffer.from(
      JSON.stringify({ role })
    ).toString("base64url"),
    "dGVzdA",
  ].join(".");
}

// Test 01
test("Valid normal configuration returns the port and disables preview", async () => {
  assert.deepEqual(await check(), {
    port: 5000,
    previewMode: false,
  });
});

// Tests 02-05
for (const key of [
  "MONGO_URI",
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "SUPABASE_SECRET_KEY",
]) {
  test(`Rejects missing ${key}`, async () => {
    await assert.rejects(
      check({ [key]: "" }),
      new RegExp(key)
    );
  });
}

// Test 06
test("Rejects invalid MongoDB URI", async () => {
  await assert.rejects(
    check({
      MONGO_URI: "mongodb://",
    }),
    /MONGO_URI/
  );
});

// Test 07
test("Accepts local MongoDB URI for development", async () => {
  const result = await check({
    MONGO_URI: "mongodb://localhost:27017/talentbridge",
  });

  assert.equal(result.port, 5000);
  assert.equal(result.previewMode, false);
});

// Test 08
test("Rejects insecure Supabase URL", async () => {
  await assert.rejects(
    check({
      SUPABASE_URL: "http://demo.supabase.co",
    }),
    /SUPABASE_URL/
  );
});

// Test 09
test("Rejects Supabase URL with embedded credentials", async () => {
  await assert.rejects(
    check({
      SUPABASE_URL:
        "https://user:password@demo.supabase.co",
    }),
    /SUPABASE_URL/
  );
});

// Test 10
test("Rejects secret key in the public key field", async () => {
  await assert.rejects(
    check({
      SUPABASE_ANON_KEY: "sb_secret_TEST_ONLY",
    }),
    /SUPABASE_ANON_KEY/
  );
});

// Test 11
test("Accepts legacy anon key format", async () => {
  const result = await check({
    SUPABASE_ANON_KEY: legacyKey("anon"),
  });

  assert.equal(result.port, 5000);
  assert.equal(result.previewMode, false);
});

// Test 12
test("Rejects legacy service role key in public key field", async () => {
  await assert.rejects(
    check({
      SUPABASE_ANON_KEY: legacyKey("service_role"),
    }),
    /SUPABASE_ANON_KEY/
  );
});

// Test 13
test("Rejects public key in secret key field", async () => {
  await assert.rejects(
    check({
      SUPABASE_SECRET_KEY: "sb_publishable_TEST_ONLY",
    }),
    /SUPABASE_SECRET_KEY/
  );
});

// Test 14
test("Defaults to port 5000 when PORT is missing", async () => {
  const result = await check({
    PORT: undefined,
  });

  assert.equal(result.port, 5000);
  assert.equal(result.previewMode, false);
});

// Test 15
test("Accepts valid custom port", async () => {
  const result = await check({
    PORT: "8080",
  });

  assert.equal(result.port, 8080);
});

// Test 16
test("Rejects invalid port", async () => {
  for (const PORT of [
    "abc",
    "0",
    "65536",
    "1.5",
    "5e3",
  ]) {
    await assert.rejects(
      check({ PORT }),
      /PORT/
    );
  }
});

// Test 17
test("Rejects invalid legacy CV flag", async () => {
  await assert.rejects(
    check({
      CV_ALLOW_LEGACY: "yes",
    }),
    /CV_ALLOW_LEGACY/
  );
});

// Test 18
test("Allows explicit legacy migration flag", async () => {
  const result = await check({
    CV_ALLOW_LEGACY: "true",
  });

  assert.equal(result.port, 5000);
  assert.equal(result.previewMode, false);
});

// Test 19
test("Allows optional email notifications to be disabled", async () => {
  const result = await check({
    EMAIL_USER: "",
    EMAIL_PASS: "",
  });

  assert.equal(result.port, 5000);
});

// Test 20
test("Rejects incomplete email configuration", async () => {
  await assert.rejects(
    check({
      EMAIL_PASS: "",
    }),
    /EMAIL_USER and EMAIL_PASS/
  );

  await assert.rejects(
    check({
      EMAIL_USER: "",
    }),
    /EMAIL_USER and EMAIL_PASS/
  );
});

// Test 21
test("Rejects invalid Gmail address or App Password format", async () => {
  await assert.rejects(
    check({
      EMAIL_USER: "invalid",
    }),
    /EMAIL_USER/
  );

  await assert.rejects(
    check({
      EMAIL_PASS: "short",
    }),
    /EMAIL_PASS/
  );
});

// Test 22
test("Never echoes invalid credential values in error messages", async () => {
  const marker = "DO_NOT_EXPOSE_TEST_SECRET";

  await assert.rejects(
    check({
      SUPABASE_SECRET_KEY: marker,
      MONGO_URI: marker,
      EMAIL_PASS: marker,
    }),

    (error) => {
      assert.match(
        error.message,
        /SUPABASE_SECRET_KEY/
      );

      assert.match(
        error.message,
        /MONGO_URI/
      );

      assert.match(
        error.message,
        /EMAIL_PASS/
      );

      assert.equal(
        error.message.includes(marker),
        false
      );

      return true;
    }
  );
});